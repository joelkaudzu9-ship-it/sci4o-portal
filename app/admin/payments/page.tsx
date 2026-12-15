
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  Check,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileImage,
  FileText,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";
import { useConfirm } from "@/components/confirm-dialog";
import Sci4OLoader from "@/components/sci4o-loader";
import { reviewPaymentWithSnapshot } from "./actions";

type PaymentStatus = "pending" | "approved" | "rejected";

type PaymentRow = {
  id: string;
  membership_id: string;
  submitted_by: string;
  amount: number;
  currency: string;
  payment_method: string;
  transaction_reference: string | null;
  proof_path: string;
  status: PaymentStatus;
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
};

type MembershipRow = {
  id: string;
  member_id: string;
  term_id: string | null;
  status: string;
};

type MemberRow = {
  id: string;
  user_id: string;
  member_number: string | null;
};

type ProfileRow = {
  id: string;
  full_name: string;
  student_number: string;
  programme: string;
  academic_year: string;
  phone: string | null;
};

type TermRow = {
  id: string;
  name: string;
  academic_year: string;
  membership_fee: number;
};

type ReviewItem = {
  payment: PaymentRow;
  membership: MembershipRow | null;
  member: MemberRow | null;
  profile: ProfileRow | null;
  term: TermRow | null;
};

type Filter = "pending" | "approved" | "rejected" | "all";

const money = (amount: number, currency = "MWK") =>
  new Intl.NumberFormat("en-MW", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("en-MW", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

const statusStyles: Record<PaymentStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  rejected: "border-red-200 bg-red-50 text-red-700",
};

export default function AdminPaymentsPage() {
  const { toast } = useToast();
  const { confirm, dialog } = useConfirm();
  const supabase = useMemo(() => createClient(), []);

  const [items, setItems] = useState<ReviewItem[]>([]);
  const [filter, setFilter] = useState<Filter>("pending");
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [proofBusyId, setProofBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [, setError] = useState("");
  const [, setNotice] = useState("");

  const loadPayments = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const { data: paymentData, error: paymentError } = await supabase
        .from("payments")
        .select(
          "id, membership_id, submitted_by, amount, currency, payment_method, transaction_reference, proof_path, status, created_at, reviewed_at, review_note"
        )
        .order("created_at", { ascending: false })
        .limit(200);

      if (paymentError) throw paymentError;

      const payments = (paymentData ?? []) as PaymentRow[];

      if (payments.length === 0) {
        setItems([]);
        return;
      }

      const membershipIds = [
        ...new Set(payments.map((payment) => payment.membership_id)),
      ];

      const { data: membershipData, error: membershipError } = await supabase
        .from("memberships")
        .select("id, member_id, term_id, status")
        .in("id", membershipIds);

      if (membershipError) throw membershipError;

      const memberships = (membershipData ?? []) as MembershipRow[];
      const memberIds = [...new Set(memberships.map((row) => row.member_id))];
      const termIds = [
        ...new Set(
          memberships
            .map((row) => row.term_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      const memberQuery = memberIds.length
        ? supabase
            .from("members")
            .select("id, user_id, member_number")
            .in("id", memberIds)
        : Promise.resolve({ data: [], error: null });

      const termQuery = termIds.length
        ? supabase
            .from("membership_terms")
            .select("id, name, academic_year, membership_fee")
            .in("id", termIds)
        : Promise.resolve({ data: [], error: null });

      const [memberResult, termResult] = await Promise.all([
        memberQuery,
        termQuery,
      ]);

      if (memberResult.error) throw memberResult.error;
      if (termResult.error) throw termResult.error;

      const members = (memberResult.data ?? []) as MemberRow[];
      const terms = (termResult.data ?? []) as TermRow[];

      const profileIds = [
        ...new Set([
          ...payments.map((payment) => payment.submitted_by),
          ...members.map((member) => member.user_id),
        ]),
      ];

      const { data: profileData, error: profileError } = profileIds.length
        ? await supabase
            .from("profiles")
            .select(
              "id, full_name, student_number, programme, academic_year, phone"
            )
            .in("id", profileIds)
        : { data: [], error: null };

      if (profileError) throw profileError;

      const profiles = (profileData ?? []) as ProfileRow[];

      const membershipMap = new Map(
        memberships.map((row) => [row.id, row])
      );
      const memberMap = new Map(members.map((row) => [row.id, row]));
      const termMap = new Map(terms.map((row) => [row.id, row]));
      const profileMap = new Map(profiles.map((row) => [row.id, row]));

      setItems(
        payments.map((payment) => {
          const membership = membershipMap.get(payment.membership_id) ?? null;
          const member = membership
            ? memberMap.get(membership.member_id) ?? null
            : null;

          return {
            payment,
            membership,
            member,
            profile: member
              ? profileMap.get(member.user_id) ??
                profileMap.get(payment.submitted_by) ??
                null
              : profileMap.get(payment.submitted_by) ?? null,
            term: membership?.term_id
              ? termMap.get(membership.term_id) ?? null
              : null,
          };
        })
      );
    } catch (err) {
      console.error("Unable to load payment submissions:", err);
      const message = err instanceof Error ? err.message : "We couldn't load payment submissions.";
      setError(message);
      toast({ kind: "error", title: "Could not load payments", description: message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [supabase, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load on mount
    void loadPayments();
  }, [loadPayments]);

  const counts = useMemo(
    () => ({
      pending: items.filter((item) => item.payment.status === "pending").length,
      approved: items.filter((item) => item.payment.status === "approved").length,
      rejected: items.filter((item) => item.payment.status === "rejected").length,
      all: items.length,
    }),
    [items]
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter(({ payment, profile, member, term }) => {
      if (filter !== "all" && payment.status !== filter) return false;
      if (!query) return true;

      return [
        profile?.full_name,
        profile?.student_number,
        profile?.programme,
        member?.member_number,
        payment.transaction_reference,
        payment.payment_method,
        term?.name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [items, filter, search]);

  async function openProof(payment: PaymentRow) {
    const existingUrl = proofUrls[payment.id];

    if (existingUrl) return;

    setProofBusyId(payment.id);
    setError("");

    try {
      const { data, error: storageError } = await supabase.storage
        .from("payment-proofs")
        .createSignedUrl(payment.proof_path, 300);

      if (storageError) throw storageError;
      if (!data?.signedUrl) {
        throw new Error("A receipt link could not be created.");
      }

      setProofUrls((current) => ({
        ...current,
        [payment.id]: data.signedUrl,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to open this payment proof.";
      setError(message);
      toast({ kind: "error", title: "Receipt could not be opened", description: message });
    } finally {
      setProofBusyId(null);
    }
  }

  async function reviewPayment(
    payment: PaymentRow,
    decision: "approved" | "rejected"
  ) {
    if (decision === "rejected" && !notes[payment.id]?.trim()) {
      setError("Please provide a reason before rejecting a payment.");
      toast({ kind: "error", title: "Rejection reason required", description: "Add a short reason before rejecting this payment." });
      return;
    }

    const approved = decision === "approved";
    const confirmed = await confirm({
      title: approved ? "Approve this payment?" : "Reject this payment?",
      description: approved
        ? "This activates the member's annual membership."
        : "The member will see your reason and can submit new proof.",
      confirmLabel: approved ? "Approve payment" : "Reject payment",
      tone: approved ? "default" : "danger",
    });

    if (!confirmed) return;

    setBusyId(payment.id);
    setError("");
    setNotice("");

    try {
      const { data, error: reviewError } = await reviewPaymentWithSnapshot(
        payment.id,
        decision,
        notes[payment.id]?.trim() || null
      );

      if (reviewError) {
        throw new Error(reviewError);
      }

      if (!data?.success) {
        throw new Error("The payment review did not complete successfully.");
      }

      setNotice(
        decision === "approved"
          ? `Payment approved. ${
              data.member_number
                ? `Member ID: ${data.member_number}`
                : "Membership activated."
            }`
          : "Payment rejected. The review has been recorded."
      );

      toast({
        kind: "success",
        title:
          decision === "approved" ? "Payment approved" : "Payment rejected",
        description:
          decision === "approved"
            ? "The membership has been activated and its identity snapshot has been recorded."
            : "The review decision has been recorded.",
      });

      await loadPayments(true);
    } catch (err: unknown) {
      const reviewMessage =
        err instanceof Error
          ? err.message
          : "Payment review failed.";

      console.error("Payment review failed:", err);

      setError(reviewMessage);
      toast({
        kind: "error",
        title: "Payment review failed",
        description: reviewMessage,
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-8">
      {dialog}
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              <ShieldCheck size={15} />
              Administration
              <span className="text-slate-300">/</span>
              Payments
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-[#10265C] sm:text-3xl">
              Payment verification
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Review submitted payment details and proof before activating
              annual memberships.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadPayments(true)}
            disabled={refreshing || loading}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw
              size={15}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {(
            [
              ["pending", "Awaiting review", Clock3, "text-amber-700"],
              ["approved", "Approved", CheckCircle2, "text-emerald-700"],
              ["rejected", "Rejected", XCircle, "text-red-700"],
              ["all", "All submissions", FileText, "text-[#10265C]"],
            ] as const
          ).map(([key, label, Icon, color]) => (
            <button
              type="button"
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-xl border bg-white p-4 text-left shadow-sm transition ${
                filter === key
                  ? "border-[#10265C] ring-1 ring-[#10265C]/10"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">
                  {label}
                </span>
                <Icon size={17} className={color} />
              </div>

              <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
                {counts[key]}
              </p>
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, student number, transaction reference..."
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#1769E8] focus:ring-2 focus:ring-[#1769E8]/10"
            />
          </div>

          <div className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-500">
            <ArrowDownUp size={15} />
            Newest submissions first
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
              <Sci4OLoader compact label="Loading payment submissions…" />

              <div className="space-y-3 opacity-60" aria-hidden="true">
                <div className="skeleton h-28 rounded-2xl" />
                <div className="skeleton h-28 rounded-2xl" />
                <div className="skeleton h-28 rounded-2xl" />
              </div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <FileText size={28} className="mx-auto text-slate-300" />

              <h2 className="mt-4 text-base font-semibold text-slate-800">
                {items.length === 0
                  ? "No payment submissions yet"
                  : "No matching submissions"}
              </h2>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                {items.length === 0
                  ? "When members submit payment details, their applications will appear here for verification."
                  : "Try another search term or select a different payment status."}
              </p>
            </div>
          ) : (
            filteredItems.map(
              ({ payment, membership, member, profile, term }) => {
                const isBusy = busyId === payment.id;
                const proofReady = Boolean(proofUrls[payment.id]);

                return (
                  <article
                    key={payment.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[payment.status]}`}
                          >
                            {payment.status}
                          </span>

                          <span className="text-xs text-slate-400">
                            Submitted {dateTime(payment.created_at)}
                          </span>
                        </div>

                        <h2 className="mt-3 text-lg font-semibold text-[#10265C]">
                          {profile?.full_name || "Member details unavailable"}
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                          {profile?.student_number || "No student number"}
                          {profile?.programme
                            ? ` · ${profile.programme}`
                            : ""}
                          {profile?.academic_year
                            ? ` · ${profile.academic_year}`
                            : ""}
                        </p>

                        <div className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
                          <Detail
                            label="Amount submitted"
                            value={money(payment.amount, payment.currency)}
                          />

                          <Detail
                            label="Payment method"
                            value={payment.payment_method}
                          />

                          <Detail
                            label="Transaction reference"
                            value={
                              payment.transaction_reference || "Not provided"
                            }
                          />

                          <Detail
                            label="Membership term"
                            value={term?.name || "Term unavailable"}
                          />

                          <Detail
                            label="Membership status"
                            value={membership?.status || "Unavailable"}
                          />

                          <Detail
                            label="Permanent member ID"
                            value={member?.member_number || "Not yet issued"}
                          />
                        </div>

                        {payment.status !== "pending" && (
                          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                            {payment.reviewed_at
                              ? `Reviewed ${dateTime(payment.reviewed_at)}`
                              : "Review date unavailable"}
                            {payment.review_note
                              ? ` · ${payment.review_note}`
                              : ""}
                          </div>
                        )}
                      </div>

                      <div className="w-full shrink-0 lg:w-64">
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                            {payment.proof_path
                              .toLowerCase()
                              .endsWith(".pdf") ? (
                              <FileText size={17} />
                            ) : (
                              <FileImage size={17} />
                            )}
                            Payment proof
                          </div>

                          {proofReady ? (
                            <a
                              href={proofUrls[payment.id]}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#1769E8] hover:underline"
                            >
                              Open receipt
                              <ExternalLink size={14} />
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void openProof(payment)}
                              disabled={proofBusyId === payment.id}
                              className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#1769E8] hover:underline disabled:opacity-50"
                            >
                              {proofBusyId === payment.id ? (
                                <LoaderCircle
                                  size={15}
                                  className="animate-spin"
                                />
                              ) : (
                                <ExternalLink size={15} />
                              )}
                              View submitted proof
                            </button>
                          )}

                          <p className="mt-2 text-xs leading-5 text-slate-400">
                            Secure link expires after five minutes.
                          </p>
                        </div>

                        {payment.status === "pending" && (
                          <div className="mt-3 space-y-3">
                            <textarea
                              value={notes[payment.id] || ""}
                              onChange={(event) =>
                                setNotes((current) => ({
                                  ...current,
                                  [payment.id]: event.target.value,
                                }))
                              }
                              rows={2}
                              placeholder="Review note (required if rejecting)"
                              className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-[#1769E8] focus:ring-2 focus:ring-[#1769E8]/10"
                            />

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void reviewPayment(payment, "approved")
                                }
                                disabled={isBusy || busyId !== null}
                                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <LoaderCircle
                                    size={15}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <Check size={15} />
                                )}
                                Approve
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void reviewPayment(payment, "rejected")
                                }
                                disabled={isBusy || busyId !== null}
                                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <X size={15} />
                                Reject
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              }
            )
          )}
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          SCI4O Connect · Payment decisions are recorded in the audit log.
        </p>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-700">
        {value}
      </p>
    </div>
  );
}
