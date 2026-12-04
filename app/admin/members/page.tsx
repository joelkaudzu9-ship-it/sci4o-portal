
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CreditCard,
  GraduationCap,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
  IdCard,
  FileText,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import MemberQrCode from "./member-qr-code";

export const metadata = {
  title: "Member Record | SCI4O Connect",
};

type MembershipCardRecord = {
  id: string;
  membership_id: string;
  issued_at: string;
  revoked_at: string | null;
};

type PaymentRecord = {
  id: string;
  amount: number;
  currency: string;
  payment_method: string;
  transaction_reference: string | null;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatAmount(amount: number, currency = "MWK") {
  return `${currency} ${Number(amount).toLocaleString("en-US")}`;
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-green-50 text-green-700",
    approved: "bg-green-50 text-green-700",
    confirmed: "bg-blue-50 text-blue-700",
    pending: "bg-amber-50 text-amber-700",
    expired: "bg-slate-100 text-slate-600",
    rejected: "bg-red-50 text-red-700",
    suspended: "bg-red-50 text-red-700",
  };

  const labels: Record<string, string> = {
    active: "Active",
    approved: "Approved",
    confirmed: "Confirmed for term",
    pending: "Pending",
    expired: "Expired",
    rejected: "Rejected",
    suspended: "Suspended",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[status] ?? "bg-slate-100 text-slate-600"
      }`}
    >
      {labels[status] ?? status}
    </span>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5">
        <h2 className="font-semibold text-[#10265C]">{title}</h2>
        {description && (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function Info({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | null | undefined;
  icon?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {icon}
        {label}
      </p>
      <p className="mt-1.5 break-words text-sm font-medium text-slate-700">
        {value || "Not provided"}
      </p>
    </div>
  );
}

export default async function MemberRecordPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();

  const { id } = await params;
  const supabase = await createClient();

  const { data: member, error: memberError } = await supabase
    .from("members")
    .select("id, user_id, member_number, qr_token, created_at")
    .eq("id", id)
    .maybeSingle();

  if (memberError) {
    console.error("Member record lookup failed:", memberError);
    throw new Error("Unable to load this member record.");
  }

  if (!member) notFound();

  const [
    { data: profile, error: profileError },
    { data: memberships, error: membershipsError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, student_number, programme, academic_year, phone, created_at"
      )
      .eq("id", member.user_id)
      .maybeSingle(),
    supabase
      .from("memberships")
      .select("id, status, term_id, created_at")
      .eq("member_id", member.id)
      .order("created_at", { ascending: false }),
  ]);

  if (profileError) {
    console.error("Member profile lookup failed:", profileError);
  }

  if (membershipsError) {
    console.error("Member membership history lookup failed:", membershipsError);
  }

  const membershipRows = memberships ?? [];
  const membershipIds = membershipRows.map((item) => item.id);
  const termIds = [
    ...new Set(
      membershipRows
        .map((item) => item.term_id)
        .filter((value): value is string => Boolean(value))
    ),
  ];

  const [
    { data: terms, error: termsError },
    { data: payments, error: paymentsError },
    { data: cards, error: cardsError },
  ] = await Promise.all([
    termIds.length
      ? supabase
          .from("membership_terms")
          .select("id, name, academic_year, starts_on, ends_on, membership_fee")
          .in("id", termIds)
      : Promise.resolve({ data: [], error: null }),
    membershipIds.length
      ? supabase
          .from("payments")
          .select(
            "id, membership_id, amount, currency, payment_method, transaction_reference, status, created_at, reviewed_at, review_note"
          )
          .in("membership_id", membershipIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    membershipIds.length
      ? supabase
          .from("membership_cards")
          .select("id, membership_id, issued_at, revoked_at")
          .in("membership_id", membershipIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (termsError) console.error("Member terms lookup failed:", termsError);
  if (paymentsError) console.error("Member payments lookup failed:", paymentsError);
  if (cardsError) console.error("Member cards lookup failed:", cardsError);

  const termById = new Map((terms ?? []).map((term) => [term.id, term]));

  const paymentsByMembership = new Map<string, PaymentRecord[]>();

  for (const payment of payments ?? []) {
    const list = paymentsByMembership.get(payment.membership_id) ?? [];
    list.push(payment as PaymentRecord);
    paymentsByMembership.set(payment.membership_id, list);
  }

  // Give the selected card fields an explicit local type. This avoids
  // TypeScript inferring `never` when the empty-query fallback is used.
  const cardRows = (cards ?? []) as MembershipCardRecord[];
  const cardsByMembership = new Map<string, MembershipCardRecord[]>();

  for (const card of cardRows) {
    const list = cardsByMembership.get(card.membership_id) ?? [];
    list.push(card);
    cardsByMembership.set(card.membership_id, list);
  }

  const today = new Date().toISOString().slice(0, 10);

  const history = membershipRows.map((membership) => {
    const term = membership.term_id
      ? termById.get(membership.term_id)
      : null;

    let displayStatus = membership.status;

    if (
      membership.status === "active" &&
      term?.starts_on &&
      term.starts_on > today
    ) {
      displayStatus = "confirmed";
    } else if (
      membership.status === "active" &&
      term?.ends_on &&
      term.ends_on < today
    ) {
      displayStatus = "expired";
    }

    const membershipCards = cardsByMembership.get(membership.id) ?? [];
    const currentCard = membershipCards.find((card) => !card.revoked_at);

    return {
      ...membership,
      term,
      displayStatus,
      payments: paymentsByMembership.get(membership.id) ?? [],
      card: currentCard ?? null,
    };
  });

  const fullName = profile?.full_name || "Unnamed member";

  return (
    <main className="admin-member-record min-h-screen p-4 text-[#17243B] sm:p-8">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/admin/members"
          className="mb-6 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#526176] transition hover:text-[#1769E8]"
        >
          <ArrowLeft size={17} />
          Back to member directory
        </Link>

        <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#10265C] text-xl font-bold text-white">
              {fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#1769E8]">
                Permanent member record
              </p>
              <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight text-[#10265C] sm:text-3xl">
                {fullName}
              </h1>
              <p className="mt-2 font-mono text-sm text-slate-500">
                {member.member_number || "Member ID not yet issued"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500">
            <ShieldCheck size={15} className="text-green-600" />
            Protected administration
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <div className="space-y-5">
            <Section
              title="Personal and academic information"
              description="Profile details associated with this permanent member identity."
            >
              <p className="mb-5 rounded-xl border border-[#F2E4BE] bg-[#FFF8E8] p-3 text-xs leading-5 text-[#6B4A00]">
                <strong>Note for administrators:</strong> members cannot change
                their name, student number, programme, academic year or photo
                while a membership term is active. A correction made here or in
                the database updates the profile only. A membership card that
                has already been issued keeps the identity snapshot taken at
                approval and is not rewritten automatically.
              </p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <Info
                  label="Full name"
                  value={profile?.full_name}
                  icon={<UserRound size={13} />}
                />
                <Info
                  label="Student number"
                  value={profile?.student_number}
                />
                <Info
                  label="Programme"
                  value={profile?.programme}
                  icon={<GraduationCap size={13} />}
                />
                <Info
                  label="Academic year"
                  value={profile?.academic_year}
                  icon={<CalendarDays size={13} />}
                />
                <Info
                  label="Phone number"
                  value={profile?.phone}
                  icon={<Phone size={13} />}
                />
                <Info
                  label="Profile created"
                  value={formatDate(profile?.created_at)}
                />
              </div>
            </Section>

            <Section
              title="Annual membership history"
              description="Each annual term is recorded separately. The permanent member ID does not change."
            >
              {history.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  No annual membership records are associated with this member.
                </p>
              ) : (
                <div className="space-y-4">
                  {history.map((membership) => (
                    <div
                      key={membership.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-[#10265C]">
                            {membership.term?.name || "Membership term"}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {membership.term
                              ? `${formatDate(membership.term.starts_on)} – ${formatDate(membership.term.ends_on)}`
                              : "Term dates unavailable"}
                          </p>
                          {membership.term?.membership_fee != null && (
                            <p className="mt-2 text-xs text-slate-500">
                              Term fee:{" "}
                              <strong className="text-slate-700">
                                {formatAmount(
                                  membership.term.membership_fee
                                )}
                              </strong>
                            </p>
                          )}
                        </div>
                        <StatusBadge status={membership.displayStatus} />
                      </div>

                      <div className="mt-4 border-t border-slate-100 pt-4">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Payments
                          </h4>
                          <span className="text-xs text-slate-400">
                            {membership.payments.length} record(s)
                          </span>
                        </div>

                        {membership.payments.length === 0 ? (
                          <p className="text-sm text-slate-400">
                            No payment records for this term.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {membership.payments.map((payment) => (
                              <div
                                key={payment.id}
                                className="rounded-lg bg-slate-50 p-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="text-sm font-semibold text-slate-700">
                                      {formatAmount(
                                        payment.amount,
                                        payment.currency
                                      )}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-500">
                                      {payment.payment_method} ·{" "}
                                      {formatDate(payment.created_at)}
                                    </p>
                                  </div>
                                  <StatusBadge status={payment.status} />
                                </div>

                                {payment.transaction_reference && (
                                  <p className="mt-2 break-all text-xs text-slate-500">
                                    Reference: {payment.transaction_reference}
                                  </p>
                                )}

                                {payment.reviewed_at && (
                                  <p className="mt-1 text-xs text-slate-400">
                                    Reviewed {formatDate(payment.reviewed_at)}
                                  </p>
                                )}

                                {payment.review_note && (
                                  <p className="mt-2 text-xs text-slate-500">
                                    Admin note: {payment.review_note}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <IdCard size={15} />
                          Digital membership card
                        </div>
                        {membership.card ? (
                          <span className="text-xs font-semibold text-green-700">
                            Issued {formatDate(membership.card.issued_at)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">
                            No active card record
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Section>

            <Section
              title="Administrative record"
              description="System identity and record timestamps."
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Info label="Member database ID" value={member.id} />
                <Info
                  label="Member record created"
                  value={formatDate(member.created_at)}
                />
                <Info label="Linked profile ID" value={member.user_id} />
              </div>
            </Section>
          </div>

          <aside className="space-y-5">
            <Section
              title="Permanent member QR"
              description="This QR identity is reused for membership verification and authorised event attendance."
            >
              <div className="flex flex-col items-center">
                {member.qr_token ? (
                  <>
                    <MemberQrCode token={member.qr_token} />
                    <p className="mt-3 break-all text-center font-mono text-[10px] text-slate-400">
                      {member.qr_token}
                    </p>
                    <p className="mt-3 text-center text-xs leading-5 text-slate-500">
                      The QR contains an opaque verification token, not the
                      member&apos;s personal details.
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-amber-700">
                    No permanent QR token is available for this member.
                  </p>
                )}
              </div>
            </Section>

            <div className="rounded-2xl bg-[#10265C] p-5 text-white">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                <ShieldCheck size={20} />
              </div>
              <h3 className="font-semibold">Permanent identity</h3>
              <p className="mt-2 text-sm leading-6 text-white/70">
                A member keeps the same SCI4O identity even when an annual
                membership expires. Membership status and payment history are
                tracked independently.
              </p>
            </div>

            <Link
              href="/admin/payments"
              className="flex min-h-12 items-center justify-between rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#10265C] transition hover:border-blue-200 hover:bg-blue-50"
            >
              Payment verification
              <CreditCard size={17} />
            </Link>

            <Link
              href="/admin/members"
              className="flex min-h-12 items-center justify-between rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#10265C] transition hover:border-blue-200 hover:bg-blue-50"
            >
              Return to directory
              <FileText size={17} />
            </Link>
          </aside>
        </div>

        <footer className="mt-10 border-t border-slate-200 pt-5 text-xs text-slate-400">
          SCI4O Connect · KUHeS Science for All
        </footer>
      </div>
    </main>
  );
}
