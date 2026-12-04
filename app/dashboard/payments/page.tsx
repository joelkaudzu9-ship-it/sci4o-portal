
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileCheck2,
  FileImage,
  Landmark,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Smartphone,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";
import BackButton from "@/components/back-button";
import Sci4OLoader from "@/components/sci4o-loader";

type MembershipTerm = {
  id: string;
  name: string;
  academic_year: string;
  starts_on: string;
  ends_on: string;
  membership_fee: number;
  payment_instructions: string | null;
  registration_open: boolean;
};

type PaymentMethod = {
  id: string;
  provider: "TNM Mpamba" | "Airtel Money" | "National Bank";
  account_name: string;
  account_number: string;
  instructions: string | null;
  enabled: boolean;
  sort_order: number;
};

type Membership = {
  id: string;
  status: "pending" | "active" | "expired" | "suspended";
  term_id: string | null;
  created_at: string;
};

type Payment = {
  id: string;
  membership_id: string;
  amount: number;
  currency: string;
  payment_method: string;
  transaction_reference: string | null;
  status: "pending" | "approved" | "rejected";
  review_note: string | null;
  created_at: string;
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-MW", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-MW", {
    maximumFractionDigits: 2,
  }).format(value);
}

function paymentStatus(status: Payment["status"]) {
  if (status === "approved") {
    return {
      label: "Approved",
      icon: CheckCircle2,
      className: "bg-green-50 text-green-700",
    };
  }

  if (status === "rejected") {
    return {
      label: "Rejected",
      icon: XCircle,
      className: "bg-red-50 text-red-700",
    };
  }

  return {
    label: "Under review",
    icon: Clock3,
    className: "bg-amber-50 text-amber-700",
  };
}

function methodIcon(provider: string) {
  return provider === "National Bank" ? Landmark : Smartphone;
}

export default function PaymentsPage() {
  const { toast } = useToast();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [startingApplication, setStartingApplication] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [userId, setUserId] = useState("");
  const [terms, setTerms] = useState<MembershipTerm[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [selectedTermId, setSelectedTermId] = useState("");
  const [selectedMembershipId, setSelectedMembershipId] = useState("");
  const [selectedMethod, setSelectedMethod] = useState("");
  const [transactionReference, setTransactionReference] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);

  const activeTerm = terms.find((term) => term.id === selectedTermId);

  const currentMembership = memberships.find(
    (membership) => membership.id === selectedMembershipId
  );

  const membershipPayments = payments.filter(
    (payment) => payment.membership_id === selectedMembershipId
  );

  const pendingPayment = membershipPayments.find(
    (payment) => payment.status === "pending"
  );

  const approvedPayment = membershipPayments.find(
    (payment) => payment.status === "approved"
  );

  const canSubmitPayment =
    Boolean(currentMembership) &&
    !pendingPayment &&
    !approvedPayment &&
    Boolean(activeTerm) &&
    Boolean(selectedMethod) &&
    Boolean(transactionReference.trim()) &&
    Boolean(proofFile);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        window.location.href = "/login";
        return;
      }

      setUserId(user.id);

      const [
        termsResult,
        methodsResult,
        memberResult,
      ] = await Promise.all([
        supabase
          .from("membership_terms")
          .select(
            "id, name, academic_year, starts_on, ends_on, membership_fee, payment_instructions, registration_open"
          )
          .eq("registration_open", true)
          .order("starts_on", { ascending: false }),

        supabase
          .from("payment_methods")
          .select(
            "id, provider, account_name, account_number, instructions, enabled, sort_order"
          )
          .eq("enabled", true)
          .order("sort_order", { ascending: true }),

        supabase
          .from("members")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);

      if (termsResult.error) throw termsResult.error;
      if (methodsResult.error) throw methodsResult.error;
      if (memberResult.error) throw memberResult.error;

      const openTerms = (termsResult.data ?? []) as MembershipTerm[];
      const availableMethods = (methodsResult.data ?? []) as PaymentMethod[];

      setTerms(openTerms);
      setMethods(availableMethods);

      if (!selectedTermId && openTerms.length > 0) {
        setSelectedTermId(openTerms[0].id);
      }

      if (memberResult.data) {
        const membershipResult = await supabase
          .from("memberships")
          .select("id, status, term_id, created_at")
          .eq("member_id", memberResult.data.id)
          .not("term_id", "is", null)
          .order("created_at", { ascending: false });

        if (membershipResult.error) throw membershipResult.error;

        const memberRecords = (membershipResult.data ?? []) as Membership[];
        setMemberships(memberRecords);

        const paymentResult = await supabase
          .from("payments")
          .select(
            "id, membership_id, amount, currency, payment_method, transaction_reference, status, review_note, created_at"
          )
          .order("created_at", { ascending: false });

        if (paymentResult.error) throw paymentResult.error;

        setPayments((paymentResult.data ?? []) as Payment[]);

        const existingMembership = memberRecords.find(
          (membership) =>
            membership.term_id === (selectedTermId || openTerms[0]?.id)
        );

        if (existingMembership) {
          setSelectedMembershipId(existingMembership.id);
        }
      }
    } catch (err) {
      console.error("Payment page loading error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "We could not load your membership information."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase, selectedTermId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load / reset on term change
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const existing = memberships.find(
      (membership) => membership.term_id === selectedTermId
    );

    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load / reset on term change
    setSelectedMembershipId(existing?.id ?? "");
    setSelectedMethod("");
    setTransactionReference("");
    setProofFile(null);
    setError("");
    setSuccess("");
  }, [selectedTermId, memberships]);

  async function startApplication() {
    if (!selectedTermId) return;

    setStartingApplication(true);
    setError("");
    setSuccess("");

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "start_membership_application",
        { p_term_id: selectedTermId }
      );

      if (rpcError) throw rpcError;

      if (!data) {
        throw new Error("The membership application could not be created.");
      }

      setSelectedMembershipId(data as string);
      setSuccess("Your annual membership application has been started.");
      toast({ kind: "success", title: "Application started", description: "You can now submit your membership payment." });

      await loadData();
      setSelectedMembershipId(data as string);
    } catch (err) {
      console.error("Application creation error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "We could not start your membership application."
      );
    } finally {
      setStartingApplication(false);
    }
  }

  function handleFileChange(file: File | null) {
    setError("");
    setProofFile(null);

    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Please upload a JPG, PNG or PDF file.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Your file must be 5 MB or smaller.");
      return;
    }

    setProofFile(file);
  }

  async function submitPayment() {
    if (!canSubmitPayment || !activeTerm || !proofFile || !userId) {
      setError("Complete all payment fields before submitting.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    let uploadedPath: string | null = null;

    try {
      const extension = proofFile.name.split(".").pop()?.toLowerCase();

      const safeExtension =
        extension && /^[a-z0-9]+$/.test(extension)
          ? extension
          : proofFile.type === "application/pdf"
            ? "pdf"
            : proofFile.type === "image/png"
              ? "png"
              : "jpg";

      const filePath =
        `${userId}/${selectedMembershipId}/${crypto.randomUUID()}.${safeExtension}`;

      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(filePath, proofFile, {
          contentType: proofFile.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      uploadedPath = filePath;

      const { error: insertError } = await supabase
        .from("payments")
        .insert({
          membership_id: selectedMembershipId,
          submitted_by: userId,
          amount: activeTerm.membership_fee,
          currency: "MWK",
          payment_method: selectedMethod,
          transaction_reference: transactionReference.trim(),
          proof_path: filePath,
          status: "pending",
        });

      if (insertError) throw insertError;

      setSuccess(
        "Your payment has been submitted successfully. It is now awaiting verification."
      );
      toast({ kind: "success", title: "Payment submitted", description: "Your payment is now awaiting verification." });

      setTransactionReference("");
      setProofFile(null);
      setSelectedMethod("");

      await loadData();
    } catch (err) {
      console.error("Payment submission error:", err);

      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from("payment-proofs")
          .remove([uploadedPath]);

        if (cleanupError) {
          console.error("Could not remove unused proof:", cleanupError);
        }
      }

      const message = err instanceof Error
        ? err.message
        : "We could not submit your payment. Please try again.";
      setError(message);
      toast({ kind: "error", title: "Payment not submitted", description: message });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="page-loading flex min-h-[70vh] items-center justify-center bg-slate-50 px-5">
        <Sci4OLoader label="Loading your membership payments…" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl px-5 py-9 sm:px-8 lg:py-12">
        <BackButton fallback="/dashboard" label="Back to dashboard" className="mb-8" />

        <div className="mb-9">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#1769E8]">
            Membership services
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#10265C] sm:text-4xl">
            Annual membership payment
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            Submit your annual membership payment and proof for verification
            by the SCI4O administration.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-6 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{success}</p>
          </div>
        )}

        {terms.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Clock3 className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-semibold text-[#10265C]">
              Registration is currently closed
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
              There is no annual membership term currently accepting
              applications. Please check back when SCI4O opens registration.
            </p>
          </section>
        ) : (
          <div className="grid gap-7 lg:grid-cols-[1fr_340px]">
            <div className="space-y-7">
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="mb-6 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#10265C]">
                      Membership term
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Select the annual term you want to join.
                    </p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    Annual
                  </span>
                </div>

                <div className="space-y-3">
                  {terms.map((term) => (
                    <button
                      type="button"
                      key={term.id}
                      onClick={() => setSelectedTermId(term.id)}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        selectedTermId === term.id
                          ? "border-[#1769E8] bg-blue-50/60 ring-1 ring-[#1769E8]"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#10265C]">
                            {term.name}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {term.academic_year}
                          </p>
                        </div>
                        <div
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            selectedTermId === term.id
                              ? "border-[#1769E8] bg-[#1769E8] text-white"
                              : "border-slate-300"
                          }`}
                        >
                          {selectedTermId === term.id && (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                        </div>
                      </div>
                      <p className="mt-3 text-xs text-slate-500">
                        {formatDate(term.starts_on)} – {formatDate(term.ends_on)}
                      </p>
                    </button>
                  ))}
                </div>

                {activeTerm && (
                  <div className="mt-6 border-t border-slate-100 pt-5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-500">
                        Annual membership fee
                      </span>
                      <span className="text-xl font-bold text-[#10265C]">
                        MK {formatMoney(activeTerm.membership_fee)}
                      </span>
                    </div>
                    {activeTerm.payment_instructions && (
                      <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-500">
                        {activeTerm.payment_instructions}
                      </p>
                    )}
                  </div>
                )}

                {!selectedMembershipId ? (
                  <button
                    type="button"
                    onClick={startApplication}
                    disabled={startingApplication || !selectedTermId}
                    className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#10265C] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#183b83] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {startingApplication ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowRight className="h-4 w-4" />
                    )}
                    Start annual membership application
                  </button>
                ) : (
                  <div className="mt-6 flex items-center gap-2 rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    Your annual membership application has been started.
                  </div>
                )}
              </section>

              {selectedMembershipId && activeTerm && (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                  <div className="mb-6">
                    <h2 className="text-lg font-semibold text-[#10265C]">
                      Submit payment
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-slate-500">
                      Pay using one of the available SCI4O accounts, then
                      submit your transaction reference and proof.
                    </p>
                  </div>

                  {approvedPayment ? (
                    <div className="rounded-xl border border-green-200 bg-green-50 p-5">
                      <CheckCircle2 className="mb-3 h-7 w-7 text-green-600" />
                      <h3 className="font-semibold text-green-900">
                        Payment approved
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-green-800">
                        Your payment for this annual term has been approved.
                        Your membership status will be reflected in your
                        dashboard.
                      </p>
                    </div>
                  ) : pendingPayment ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                      <Clock3 className="mb-3 h-7 w-7 text-amber-600" />
                      <h3 className="font-semibold text-amber-900">
                        Payment under review
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-amber-800">
                        Your payment has been submitted. Please wait for the
                        SCI4O administration to verify it.
                      </p>
                      <p className="mt-3 text-xs text-amber-800">
                        Submitted {formatDate(pendingPayment.created_at)}
                      </p>
                    </div>
                  ) : (
                    <>
                      {methods.length === 0 ? (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm leading-6 text-slate-600">
                          Payment accounts have not yet been configured.
                          Please check back later.
                        </div>
                      ) : (
                        <>
                          <div className="mb-6 space-y-3">
                            <p className="text-sm font-semibold text-slate-700">
                              1. Choose a payment method
                            </p>

                            {methods.map((method) => {
                              const Icon = methodIcon(method.provider);

                              return (
                                <button
                                  key={method.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedMethod(method.provider)
                                  }
                                  className={`w-full rounded-xl border p-4 text-left transition ${
                                    selectedMethod === method.provider
                                      ? "border-[#1769E8] bg-blue-50/60 ring-1 ring-[#1769E8]"
                                      : "border-slate-200 hover:border-slate-300"
                                  }`}
                                >
                                  <div className="flex items-start gap-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#10265C]">
                                      <Icon className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <p className="font-semibold text-[#10265C]">
                                          {method.provider}
                                        </p>
                                        <div
                                          className={`h-4 w-4 rounded-full border ${
                                            selectedMethod === method.provider
                                              ? "border-[#1769E8] bg-[#1769E8] ring-2 ring-blue-100"
                                              : "border-slate-300"
                                          }`}
                                        />
                                      </div>
                                      <p className="mt-1 text-sm text-slate-600">
                                        {method.account_name}
                                      </p>
                                      <p className="mt-1 font-mono text-sm text-slate-800">
                                        {method.account_number}
                                      </p>
                                      {method.instructions && (
                                        <p className="mt-2 whitespace-pre-line text-xs leading-5 text-slate-500">
                                          {method.instructions}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          <div className="mb-6">
                            <label
                              htmlFor="transaction-reference"
                              className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                              2. Transaction reference
                            </label>
                            <input
                              id="transaction-reference"
                              value={transactionReference}
                              onChange={(event) =>
                                setTransactionReference(event.target.value)
                              }
                              placeholder="Enter your transaction ID or reference"
                              maxLength={120}
                              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#1769E8] focus:ring-2 focus:ring-blue-100"
                            />
                          </div>

                          <div className="mb-7">
                            <label
                              htmlFor="payment-proof"
                              className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                              3. Proof of payment
                            </label>
                            <label
                              htmlFor="payment-proof"
                              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center transition hover:border-[#1769E8] hover:bg-blue-50/40"
                            >
                              {proofFile ? (
                                <>
                                  <FileCheck2 className="mb-3 h-8 w-8 text-green-600" />
                                  <span className="max-w-full break-all text-sm font-semibold text-slate-800">
                                    {proofFile.name}
                                  </span>
                                  <span className="mt-1 text-xs text-slate-500">
                                    {(proofFile.size / 1024 / 1024).toFixed(2)}{" "}
                                    MB
                                  </span>
                                </>
                              ) : (
                                <>
                                  <UploadCloud className="mb-3 h-8 w-8 text-slate-400" />
                                  <span className="text-sm font-semibold text-slate-700">
                                    Upload payment receipt
                                  </span>
                                  <span className="mt-1 text-xs text-slate-500">
                                    JPG, PNG or PDF · Maximum 5 MB
                                  </span>
                                </>
                              )}
                            </label>
                            <input
                              id="payment-proof"
                              type="file"
                              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                              className="sr-only"
                              onChange={(event) =>
                                handleFileChange(
                                  event.target.files?.[0] ?? null
                                )
                              }
                            />
                            {proofFile && (
                              <button
                                type="button"
                                onClick={() => setProofFile(null)}
                                className="mt-2 text-xs font-medium text-red-600 hover:text-red-700"
                              >
                                Remove selected file
                              </button>
                            )}
                          </div>

                          <div className="mb-6 flex items-center justify-between rounded-xl bg-slate-50 p-4">
                            <span className="text-sm text-slate-600">
                              Amount to submit
                            </span>
                            <span className="text-lg font-bold text-[#10265C]">
                              MK {formatMoney(activeTerm.membership_fee)}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={submitPayment}
                            disabled={!canSubmitPayment || submitting}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#10265C] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#183b83] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {submitting ? (
                              <LoaderCircle className="h-4 w-4 animate-spin" />
                            ) : (
                              <ArrowRight className="h-4 w-4" />
                            )}
                            Submit payment for verification
                          </button>
                        </>
                      )}
                    </>
                  )}
                </section>
              )}
            </div>

            <aside className="space-y-5">
              <section className="rounded-2xl bg-[#10265C] p-6 text-white shadow-sm">
                <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                  <LockKeyhole className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-semibold">
                  Secure payment verification
                </h2>
                <p className="mt-2 text-sm leading-6 text-blue-100/80">
                  Your payment receipt is stored privately and can only be
                  accessed by authorised SCI4O administrators and your own
                  account.
                </p>
                <div className="mt-5 border-t border-white/15 pt-4">
                  <div className="flex items-center gap-2 text-sm text-blue-100">
                    <FileImage className="h-4 w-4" />
                    Private proof storage
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-sm text-blue-100">
                    <CheckCircle2 className="h-4 w-4" />
                    Manual payment approval
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-semibold text-[#10265C]">
                    Payment history
                  </h2>
                  <button
                    type="button"
                    onClick={() => void loadData()}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-[#10265C]"
                    aria-label="Refresh payment history"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                </div>

                {payments.length === 0 ? (
                  <div className="py-5 text-center">
                    <Clock3 className="mx-auto mb-3 h-7 w-7 text-slate-300" />
                    <p className="text-sm font-medium text-slate-600">
                      No payments yet
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Your submitted payments will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {payments.map((payment) => {
                      const status = paymentStatus(payment.status);
                      const StatusIcon = status.icon;

                      return (
                        <div
                          key={payment.id}
                          className="border-b border-slate-100 pb-4 last:border-0 last:pb-0"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-[#10265C]">
                                {payment.payment_method}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                {formatDate(payment.created_at)}
                              </p>
                            </div>
                            <span className="whitespace-nowrap text-sm font-semibold text-slate-800">
                              MK {formatMoney(payment.amount)}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${status.className}`}
                            >
                              <StatusIcon className="h-3.5 w-3.5" />
                              {status.label}
                            </span>
                            {payment.transaction_reference && (
                              <span className="max-w-[130px] truncate font-mono text-xs text-slate-400">
                                {payment.transaction_reference}
                              </span>
                            )}
                          </div>

                          {payment.review_note && (
                            <p className="mt-2 rounded-lg bg-slate-50 p-2 text-xs leading-5 text-slate-600">
                              Admin note: {payment.review_note}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <p className="px-2 text-xs leading-5 text-slate-400">
                Payment approval is handled manually. Submitting a receipt
                does not automatically activate your membership.
              </p>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
