-- SCI4O Connect: separate payment approval from membership-card issuance.
-- Review and inspect this migration before applying it to production.

-- 1) Profile photographs are no longer part of the locked identity fields.
--    The avatar_path column remains for legacy data but is not used for ID cards.
CREATE OR REPLACE FUNCTION public.prevent_member_identity_changes_during_active_term()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF public.is_sci4o_admin() THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.members AS mem
    JOIN public.memberships AS ms ON ms.member_id = mem.id
    JOIN public.membership_terms AS mt ON mt.id = ms.term_id
    WHERE mem.user_id = OLD.id
      AND ms.status = 'active'
      AND mt.ends_on >= CURRENT_DATE
  ) THEN
    IF NEW.full_name IS DISTINCT FROM OLD.full_name
      OR NEW.student_number IS DISTINCT FROM OLD.student_number
      OR NEW.programme IS DISTINCT FROM OLD.programme
      OR NEW.academic_year IS DISTINCT FROM OLD.academic_year
    THEN
      RAISE EXCEPTION
        'Your membership identity details are locked for the current term. Contact SCI4O administration if a correction is needed.';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- 2) Payment review now activates the membership and assigns the permanent
--    member number, but does not create a membership_cards row or photo copy.
CREATE OR REPLACE FUNCTION public.review_sci4o_payment(
  p_payment_id uuid,
  p_decision text,
  p_review_note text,
  p_identity_snapshot jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_payment public.payments%rowtype;
  v_membership public.memberships%rowtype;
  v_member public.members%rowtype;
  v_profile public.profiles%rowtype;
  v_member_number text;
BEGIN
  IF NOT public.is_sci4o_admin() THEN
    RAISE EXCEPTION 'You are not authorised to review payments.';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected.';
  END IF;

  SELECT * INTO v_payment
  FROM public.payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found.';
  END IF;

  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'This payment has already been reviewed.';
  END IF;

  SELECT * INTO v_membership
  FROM public.memberships
  WHERE id = v_payment.membership_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Membership record not found.';
  END IF;

  SELECT * INTO v_member
  FROM public.members
  WHERE id = v_membership.member_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member record not found.';
  END IF;

  IF p_decision = 'approved' THEN
    SELECT * INTO v_profile
    FROM public.profiles
    WHERE id = v_member.user_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Member profile not found.';
    END IF;

    IF p_identity_snapshot IS NULL
      OR p_identity_snapshot->>'full_name' IS DISTINCT FROM v_profile.full_name
      OR p_identity_snapshot->>'student_number' IS DISTINCT FROM v_profile.student_number
      OR p_identity_snapshot->>'programme' IS DISTINCT FROM v_profile.programme
      OR p_identity_snapshot->>'academic_year' IS DISTINCT FROM v_profile.academic_year
    THEN
      RAISE EXCEPTION 'The identity snapshot does not match the current member profile. Please retry approval.';
    END IF;

    -- Assign the permanent member number once, independently of card issuance.
    IF v_member.member_number IS NULL THEN
      v_member_number :=
        'KUHeS-SCI4O-' ||
        lpad(nextval('public.sci4o_member_number_seq'::regclass)::text, 3, '0');

      UPDATE public.members
      SET member_number = v_member_number
      WHERE id = v_member.id;
    ELSE
      v_member_number := v_member.member_number;
    END IF;

    UPDATE public.memberships
    SET status = 'active', updated_at = now()
    WHERE id = v_membership.id;
  END IF;

  UPDATE public.payments
  SET status = p_decision,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = nullif(trim(p_review_note), '')
  WHERE id = p_payment_id;

  INSERT INTO public.audit_logs (
    actor_id, action, entity_type, entity_id, details
  ) VALUES (
    auth.uid(),
    'payment_' || p_decision,
    'payment',
    p_payment_id,
    jsonb_build_object(
      'membership_id', v_membership.id,
      'member_id', v_member.id,
      'member_number', CASE
        WHEN p_decision = 'approved' THEN v_member_number
        ELSE v_member.member_number
      END,
      'review_note', nullif(trim(p_review_note), ''),
      'membership_activated', p_decision = 'approved',
      'membership_card_issued', false
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'decision', p_decision,
    'payment_id', p_payment_id,
    'membership_id', v_membership.id,
    'member_number', CASE
      WHEN p_decision = 'approved' THEN v_member_number
      ELSE v_member.member_number
    END,
    'card_issued', false
  );
END;
$function$;

-- 3) Permit an authenticated member to upload a one-time photo object only
--    inside their own active membership folder. There are deliberately no
--    member UPDATE or DELETE policies on this bucket.
DROP POLICY IF EXISTS "Members upload own ID card photos" ON storage.objects;
CREATE POLICY "Members upload own ID card photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'member-card-snapshots'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND EXISTS (
    SELECT 1
    FROM public.members AS mem
    JOIN public.memberships AS ms ON ms.member_id = mem.id
    WHERE mem.user_id = (SELECT auth.uid())
      AND ms.id::text = (storage.foldername(name))[2]
      AND ms.status = 'active'
  )
);

-- 4) The member confirms the uploaded path. This function validates ownership,
--    active membership, object existence/type/size, then creates the immutable
--    identity + photo snapshot. A legacy active card with a NULL photo is
--    revoked and superseded by a new card version.
CREATE OR REPLACE FUNCTION public.issue_sci4o_membership_card(
  p_membership_id uuid,
  p_photo_path text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_membership public.memberships%rowtype;
  v_member public.members%rowtype;
  v_profile public.profiles%rowtype;
  v_existing_card public.membership_cards%rowtype;
  v_card_version integer;
  v_card_id uuid;
  v_photo_metadata jsonb;
  v_photo_mime text;
  v_photo_size bigint;
  v_member_number text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in before issuing your membership card.';
  END IF;

  IF p_membership_id IS NULL OR nullif(trim(p_photo_path), '') IS NULL THEN
    RAISE EXCEPTION 'A membership and ID photograph are required.';
  END IF;

  SELECT ms.* INTO v_membership
  FROM public.memberships AS ms
  JOIN public.members AS mem ON mem.id = ms.member_id
  WHERE ms.id = p_membership_id
    AND mem.user_id = v_user_id
  FOR UPDATE OF ms;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The membership does not belong to your account.';
  END IF;

  IF v_membership.status <> 'active' THEN
    RAISE EXCEPTION 'Your membership must be active before an ID can be issued.';
  END IF;

  SELECT * INTO v_member
  FROM public.members
  WHERE id = v_membership.member_id
  FOR UPDATE;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_member.user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Your member profile could not be found.';
  END IF;

  IF nullif(trim(v_profile.full_name), '') IS NULL
    OR nullif(trim(v_profile.student_number), '') IS NULL
    OR nullif(trim(v_profile.programme), '') IS NULL
    OR nullif(trim(v_profile.academic_year), '') IS NULL
  THEN
    RAISE EXCEPTION 'Complete your personal and academic details before issuing your ID.';
  END IF;

  IF left(p_photo_path, length(v_user_id::text || '/' || p_membership_id::text || '/'))
      <> v_user_id::text || '/' || p_membership_id::text || '/'
    OR position('..' IN p_photo_path) > 0
  THEN
    RAISE EXCEPTION 'The ID photograph path is invalid.';
  END IF;

  SELECT metadata INTO v_photo_metadata
  FROM storage.objects
  WHERE bucket_id = 'member-card-snapshots'
    AND name = p_photo_path;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Upload your ID photograph before confirming card issuance.';
  END IF;

  v_photo_mime := coalesce(v_photo_metadata->>'mimetype', '');
  IF v_photo_mime NOT IN ('image/jpeg', 'image/png', 'image/webp') THEN
    RAISE EXCEPTION 'The ID photograph must be a JPG, PNG or WEBP image.';
  END IF;

  IF coalesce(v_photo_metadata->>'size', '') !~ '^[0-9]+$' THEN
    RAISE EXCEPTION 'The uploaded photograph metadata could not be validated. Please upload it again.';
  END IF;
  v_photo_size := (v_photo_metadata->>'size')::bigint;
  IF v_photo_size > 5242880 THEN
    RAISE EXCEPTION 'The ID photograph must be 5 MB or smaller.';
  END IF;

  -- Idempotency: a valid photo-backed card already issued for this membership
  -- is returned unchanged. Its photo snapshot is never replaced by this flow.
  SELECT * INTO v_existing_card
  FROM public.membership_cards
  WHERE membership_id = v_membership.id
    AND revoked_at IS NULL
  ORDER BY card_version DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND AND nullif(v_existing_card.avatar_snapshot_path, '') IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_issued', true,
      'card_id', v_existing_card.id
    );
  END IF;

  -- Supersede legacy card rows that were created without an ID photograph.
  IF FOUND THEN
    UPDATE public.membership_cards
    SET revoked_at = now()
    WHERE id = v_existing_card.id;
  END IF;

  v_member_number := v_member.member_number;
  IF v_member_number IS NULL THEN
    v_member_number :=
      'KUHeS-SCI4O-' ||
      lpad(nextval('public.sci4o_member_number_seq'::regclass)::text, 3, '0');
    UPDATE public.members
    SET member_number = v_member_number
    WHERE id = v_member.id;
  END IF;

  SELECT coalesce(max(card_version), 0) + 1
  INTO v_card_version
  FROM public.membership_cards
  WHERE membership_id = v_membership.id;

  INSERT INTO public.membership_cards (
    membership_id,
    card_version,
    verification_token,
    issued_at,
    full_name_snapshot,
    student_number_snapshot,
    programme_snapshot,
    academic_year_snapshot,
    member_number_snapshot,
    avatar_snapshot_path
  ) VALUES (
    v_membership.id,
    v_card_version,
    gen_random_uuid(),
    now(),
    v_profile.full_name,
    v_profile.student_number,
    v_profile.programme,
    v_profile.academic_year,
    v_member_number,
    p_photo_path
  )
  RETURNING id INTO v_card_id;

  INSERT INTO public.audit_logs (
    actor_id, action, entity_type, entity_id, details
  ) VALUES (
    v_user_id,
    'membership_card_issued',
    'membership_card',
    v_card_id,
    jsonb_build_object(
      'membership_id', v_membership.id,
      'member_id', v_member.id,
      'card_version', v_card_version,
      'photo_snapshot_path', p_photo_path
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'already_issued', false,
    'card_id', v_card_id,
    'card_version', v_card_version,
    'member_number', v_member_number
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.issue_sci4o_membership_card(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.issue_sci4o_membership_card(uuid, text) TO authenticated;

COMMENT ON FUNCTION public.issue_sci4o_membership_card(uuid, text) IS
  'Issues a photo-backed membership card for the authenticated owner of an active membership.';
