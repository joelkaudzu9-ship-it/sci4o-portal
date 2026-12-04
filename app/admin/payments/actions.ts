"use server";

import { createClient } from "@/lib/supabase/server";

type PaymentDecision = "approved" | "rejected";

type ReviewResult = {
  success?: boolean;
  member_number?: string | null;
  message?: string;
};

/**
 * Reviews a payment only. Approval activates the annual membership and
 * assigns the permanent member number; the member's ID card is issued later,
 * after they submit a dedicated ID photograph.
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

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { data: null, error: "Your session has expired. Please sign in again." };
    }

    const { data: adminRole, error: roleError } = await supabase
      .from("admin_roles")
      .select("role")
      .eq("user_id", user.id)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();

    if (roleError || !adminRole) {
      return { data: null, error: "You do not have permission to review payments." };
    }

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
        .select("id, full_name, student_number, programme, academic_year")
        .eq("id", member.user_id)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) throw new Error("Member profile not found.");

      identitySnapshot = {
        full_name: profile.full_name,
        student_number: profile.student_number,
        programme: profile.programme,
        academic_year: profile.academic_year,
      };
    }

    const { data, error: rpcError } = await supabase.rpc("review_sci4o_payment", {
      p_payment_id: paymentId,
      p_decision: decision,
      p_review_note: reviewNote?.trim() || null,
      p_identity_snapshot: identitySnapshot,
    });
    if (rpcError) throw rpcError;

    const result = data as ReviewResult | null;
    if (!result || result.success !== true) {
      throw new Error(result?.message || "The payment review did not complete successfully.");
    }

    return { data: result, error: null };
  } catch (err: unknown) {
    const message =
      err && typeof err === "object" && "message" in err && typeof err.message === "string"
        ? err.message
        : err instanceof Error
          ? err.message
          : "Payment review failed.";
    console.error("Payment review failed:", err);
    return { data: null, error: message };
  }
}
