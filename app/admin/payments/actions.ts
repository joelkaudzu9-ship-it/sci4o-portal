"use server";

import { createClient } from "@/lib/supabase/server";

type PaymentDecision = "approved" | "rejected";

type ReviewResult = {
  success?: boolean;
  member_number?: string | null;
  message?: string;
};

type PaymentRecord = {
  id: string;
  membership_id: string;
  status: string;
};

type MembershipRecord = {
  id: string;
  member_id: string;
};

type MemberRecord = {
  id: string;
  user_id: string;
};

type ProfileRecord = {
  id: string;
  full_name: string;
  student_number: string;
  programme: string;
  academic_year: string;
  avatar_path: string | null;
};

function extensionFromPath(path: string): string {
  const extension = path.split(".").pop()?.toLowerCase();
  return extension && ["jpg", "jpeg", "png", "webp"].includes(extension)
    ? extension
    : "jpg";
}

function contentTypeFor(extension: string, blobType: string): string {
  if (blobType && ["image/jpeg", "image/png", "image/webp"].includes(blobType)) {
    return blobType;
  }

  switch (extension) {
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    default:
      return "image/jpeg";
  }
}

/**
 * Reviews a payment and, on approval, freezes the member's current identity
 * and photo into the private member-card-snapshots bucket before asking the
 * database RPC to activate the membership and issue its card.
 */
export async function reviewPaymentWithSnapshot(
  paymentId: string,
  decision: PaymentDecision,
  reviewNote: string | null
): Promise<{ data: ReviewResult | null; error: string | null }> {
  if (!paymentId || !["approved", "rejected"].includes(decision)) {
    return { data: null, error: "Invalid payment review request." };
  }

  if (decision === "rejected" && !reviewNote?.trim()) {
    return {
      data: null,
      error: "A reason is required when rejecting a payment.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      data: null,
      error: "Your session has expired. Please sign in again.",
    };
  }

  const { data: adminRole, error: roleError } = await supabase
    .from("admin_roles")
    .select("role")
    .eq("user_id", user.id)
    .in("role", ["admin", "super_admin"])
    .maybeSingle();

  if (roleError || !adminRole) {
    return {
      data: null,
      error: "You do not have permission to review payments.",
    };
  }

  let uploadedSnapshotPath: string | null = null;

  try {
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("id, membership_id, status")
      .eq("id", paymentId)
      .maybeSingle();

    if (paymentError) throw paymentError;
    if (!payment) throw new Error("Payment not found.");
    if (payment.status !== "pending") {
      throw new Error("This payment has already been reviewed.");
    }

    let identitySnapshot: {
      full_name: string;
      student_number: string;
      programme: string;
      academic_year: string;
      avatar_snapshot_path: string | null;
    } | null = null;

    if (decision === "approved") {
      const { data: membership, error: membershipError } = await supabase
        .from("memberships")
        .select("id, member_id")
        .eq("id", payment.membership_id)
        .maybeSingle();

      if (membershipError) throw membershipError;
      if (!membership) throw new Error("Membership record not found.");

      const { data: member, error: memberError } = await supabase
        .from("members")
        .select("id, user_id")
        .eq("id", membership.member_id)
        .maybeSingle();

      if (memberError) throw memberError;
      if (!member) throw new Error("Member record not found.");

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select(
          "id, full_name, student_number, programme, academic_year, avatar_path"
        )
        .eq("id", member.user_id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile) throw new Error("Member profile not found.");

      let avatarSnapshotPath: string | null = null;

      if (profile.avatar_path) {
        // Member photos are stored beneath a folder named after their auth UID.
        if (!profile.avatar_path.startsWith(`${member.user_id}/`)) {
          throw new Error(
            "The profile photo path is invalid. Please ask SCI4O administration to check the member's photo."
          );
        }

        // If a non-revoked card already exists, the RPC will not issue another
        // card. Avoid uploading a photo that would never be attached to a card.
        const { data: existingCard, error: cardError } = await supabase
          .from("membership_cards")
          .select("id")
          .eq("membership_id", membership.id)
          .is("revoked_at", null)
          .limit(1)
          .maybeSingle();

        if (cardError) throw cardError;

        if (!existingCard) {
          const { data: photoBlob, error: downloadError } = await supabase.storage
            .from("member-photos")
            .download(profile.avatar_path);

          if (downloadError) throw downloadError;
          if (!photoBlob) throw new Error("The member's profile photo could not be downloaded.");
          if (photoBlob.size > 5 * 1024 * 1024) {
            throw new Error("The member's profile photo exceeds the 5 MB card-photo limit.");
          }

          const extension = extensionFromPath(profile.avatar_path);
          const snapshotPath = `${member.user_id}/${membership.id}/${crypto.randomUUID()}.${extension}`;
          const contentType = contentTypeFor(extension, photoBlob.type);

          const { error: uploadError } = await supabase.storage
            .from("member-card-snapshots")
            .upload(snapshotPath, photoBlob, {
              cacheControl: "31536000",
              contentType,
              upsert: false,
            });

          if (uploadError) throw uploadError;

          uploadedSnapshotPath = snapshotPath;
          avatarSnapshotPath = snapshotPath;
        }
      }

      identitySnapshot = {
        full_name: profile.full_name,
        student_number: profile.student_number,
        programme: profile.programme,
        academic_year: profile.academic_year,
        avatar_snapshot_path: avatarSnapshotPath,
      };
    }

    const { data, error: rpcError } = await supabase.rpc(
      "review_sci4o_payment",
      {
        p_payment_id: paymentId,
        p_decision: decision,
        p_review_note: reviewNote?.trim() || null,
        p_identity_snapshot: identitySnapshot,
      }
    );

    if (rpcError) throw rpcError;

    const result = data as ReviewResult | null;
    if (!result || result.success !== true) {
      throw new Error(
        result?.message || "The payment review did not complete successfully."
      );
    }

    // The database function completed successfully; the snapshot is now linked
    // to the issued card and must be retained.
    uploadedSnapshotPath = null;

    return { data: result, error: null };
  } catch (err: unknown) {
    // Snapshot storage intentionally has no DELETE policy so issued card
    // images remain immutable. If the upload succeeded but the RPC failed,
    // an unreferenced private file may remain for an administrator to clean
    // up manually; never weaken snapshot immutability to auto-delete it.
    if (uploadedSnapshotPath) {
      console.error("Unlinked card snapshot remains in private storage:", uploadedSnapshotPath);
    }

    const message =
      err && typeof err === "object" && "message" in err &&
      typeof err.message === "string"
        ? err.message
        : err instanceof Error
          ? err.message
          : "Payment review failed.";

    console.error("Payment review failed:", err);
    return { data: null, error: message };
  }
}
