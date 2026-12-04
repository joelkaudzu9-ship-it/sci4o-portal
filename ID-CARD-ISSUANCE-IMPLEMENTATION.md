# SCI4O Connect — ID photo and card issuance change

## New lifecycle

1. A member submits an application and payment without uploading a photograph.
2. Admin payment approval activates the membership and assigns the permanent member number. It does **not** create a membership card.
3. An active member visits `/dashboard/id-photo`, chooses and previews a JPG, PNG or WEBP photo (up to 5 MB), then confirms it.
4. The browser uploads the image to the member's own folder in the private `member-card-snapshots` bucket.
5. `issue_sci4o_membership_card` verifies ownership, active membership, object path, MIME metadata and size, then creates the immutable card snapshot and audit entry.
6. The dashboard links to the ID-photo step until a photo-backed card exists. The card page redirects legacy active cards with a NULL photo to that step.

## Files changed

- `app/admin/payments/actions.ts` — payment review no longer downloads/copies a profile photo or asks for a photo snapshot.
- `app/dashboard/profile/page.tsx` — removes profile-photo display/upload from ordinary profile settings.
- `app/dashboard/profile/profile-photo-upload.tsx` — removed; it is no longer used.
- `app/dashboard/id-photo/page.tsx` — dedicated ID photo preview, upload and issuance flow.
- `app/dashboard/page.tsx` — prompts active members without a photo-backed card to complete ID-photo setup.
- `app/dashboard/card/page.tsx` — routes missing/legacy NULL-photo card records to the ID-photo step.
- `supabase/migrations/202612040001_separate_membership_card_issuance.sql` — SQL changes for payment approval, identity lock, storage insert policy and card issuance RPC.

## Storage design

This implementation reuses `member-card-snapshots` rather than the profile-photo bucket. A member may INSERT only under `<auth.uid>/<active-membership-id>/...`. Existing member SELECT access remains. No member UPDATE or DELETE policy is added, so a successfully uploaded card-photo object is immutable through the member client. The card row stores that exact object path as `avatar_snapshot_path`.

The migration does not make the bucket public and does not change existing bucket visibility or size/MIME configuration. Before applying it, inspect the bucket settings with:

```sql
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id IN ('member-card-snapshots', 'member-photos');
```

The `member-card-snapshots` bucket must be private, allow JPG/PNG/WEBP, and accept at least 5 MB per file for the UI's stated limit. If its settings differ, stop and review the exact bucket change before proceeding; do not make it public.

## Production rollout

This project is already deployed. Do not treat this as a fresh deployment or reset.

1. Review the migration SQL and run the read-only bucket-settings query above.
2. Back up/export the current definitions and policies before applying the migration.
3. Schedule a short rollout window. Apply the migration in Supabase SQL Editor, then immediately deploy this updated source to Render. The migration changes payment approval to stop issuing cards; an older application build may temporarily leave unused snapshot objects if it is still running during the transition, but it will not create photo-less cards after the migration.
4. Test with a non-admin test member: submit payment, approve it as admin, verify membership is active and no new card row exists, upload an ID photo, issue the card, reload dashboard/card, and verify the QR continues to use `members.qr_token`.
5. Test rejection and confirm it still records the review note and does not activate membership.

## Existing records

- Existing active memberships with no card can issue a card through the new flow.
- Existing active memberships with an unrevoked card whose `avatar_snapshot_path` is NULL are treated as awaiting ID photo. On successful issuance, the RPC revokes that old empty-photo card and creates the next `card_version` with the photo.
- Existing photo-backed cards are left unchanged.
- Existing `profiles.avatar_path` values and `member-photos` objects are not deleted. They become legacy profile-photo data and are no longer used to issue new cards.
- Permanent `members.member_number` and `members.qr_token` are preserved.

## Important implementation notes

- No service-role key is introduced or exposed to the browser.
- The new RPC is `SECURITY DEFINER`, checks `auth.uid()` ownership and active membership, locks the membership row to serialize issuance, and is executable by authenticated users only.
- The RPC is idempotent for a membership that already has an unrevoked photo-backed card.
- This migration preserves the existing `review_sci4o_payment` signature and the current payment-review caller contract.
- The SQL migration has not been applied to production. Review and approve it before running.

## Verification status

Source-level review was performed. A complete Next.js build/typecheck could not be run in this environment because the uploaded archive did not include installed dependencies and package installation timed out. Run `npm ci`, then `npm run build` in the project environment before deployment.
