
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Users,
  UserCheck,
  Clock3,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Filter,
  RefreshCw,
  CreditCard,
  Phone,
  GraduationCap,
  CalendarDays,
  ShieldCheck,
  X,
  ArrowUpRight,
} from "lucide-react";

type PaymentRecord = {
  id: string;
  status: string;
  amount: number;
  payment_method: string;
  created_at: string;
};

type MembershipRecord = {
  id: string;
  status: string;
  term: {
    id: string;
    name: string;
    starts_on: string;
    ends_on: string;
  } | null;
  payments: PaymentRecord[];
};

export type DirectoryMember = {
  id: string;
  memberNumber: string | null;
  createdAt: string;
  fullName: string;
  studentNumber: string;
  programme: string;
  academicYear: string;
  phone: string;
  history: MembershipRecord[];
};

type StatusFilter =
  | "all"
  | "active"
  | "confirmed"
  | "pending"
  | "expired"
  | "not_registered";

function getMemberStatus(member: DirectoryMember) {
  if (!member.history.length) return "not_registered";

  const latest = member.history[0];
  const today = new Date().toISOString().slice(0, 10);

  if (latest.status === "suspended") return "suspended";
  if (latest.status === "pending") return "pending";
  if (latest.status === "expired") return "expired";

  if (latest.status === "active") {
    if (latest.term?.starts_on && latest.term.starts_on > today) {
      return "confirmed";
    }

    if (latest.term?.ends_on && latest.term.ends_on < today) {
      return "expired";
    }

    return "active";
  }

  return "not_registered";
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-green-50 text-green-700 ring-green-600/20",
    confirmed: "bg-blue-50 text-blue-700 ring-blue-600/20",
    pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
    expired: "bg-slate-100 text-slate-600 ring-slate-500/20",
    suspended: "bg-red-50 text-red-700 ring-red-600/20",
    not_registered: "bg-slate-100 text-slate-600 ring-slate-500/20",
    approved: "bg-green-50 text-green-700 ring-green-600/20",
    rejected: "bg-red-50 text-red-700 ring-red-600/20",
  };

  const labels: Record<string, string> = {
    active: "Active",
    confirmed: "Confirmed",
    pending: "Pending",
    expired: "Expired",
    suspended: "Suspended",
    not_registered: "Not registered",
    approved: "Approved",
    rejected: "Rejected",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        styles[status] ?? styles.not_registered
      }`}
    >
      {labels[status] ?? status}
    </span>
  );
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatAmount(value: number) {
  return `MK ${Number(value).toLocaleString("en-US")}`;
}

export default function MemberDirectoryClient({
  members,
}: {
  members: DirectoryMember[];
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [programmeFilter, setProgrammeFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const programmes = useMemo(
    () =>
      [...new Set(members.map((member) => member.programme).filter(Boolean))]
        .sort(),
    [members]
  );

  const enrichedMembers = useMemo(
    () =>
      members.map((member) => ({
        ...member,
        currentStatus: getMemberStatus(member),
      })),
    [members]
  );

  const stats = useMemo(() => {
    const pendingPayments = members.reduce(
      (total, member) =>
        total +
        member.history.reduce(
          (count, membership) =>
            count +
            membership.payments.filter(
              (payment) => payment.status === "pending"
            ).length,
          0
        ),
      0
    );

    return {
      total: members.length,
      active: enrichedMembers.filter(
        (member) => member.currentStatus === "active"
      ).length,
      pending: pendingPayments,
      expired: enrichedMembers.filter(
        (member) => member.currentStatus === "expired"
      ).length,
    };
  }, [members, enrichedMembers]);

  const filteredMembers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return enrichedMembers.filter((member) => {
      const matchesSearch =
        !term ||
        [
          member.fullName,
          member.memberNumber,
          member.studentNumber,
          member.programme,
          member.phone,
        ].some((value) => value?.toLowerCase().includes(term));

      const matchesStatus =
        statusFilter === "all" ||
        member.currentStatus === statusFilter;

      const matchesProgramme =
        programmeFilter === "all" ||
        member.programme === programmeFilter;

      return matchesSearch && matchesStatus && matchesProgramme;
    });
  }, [enrichedMembers, search, statusFilter, programmeFilter]);

  function clearFilters() {
    setSearch("");
    setStatusFilter("all");
    setProgrammeFilter("all");
  }

  return (
    <div className="admin-members-page min-h-screen p-5 sm:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="admin-page-heading mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#1769E8]">
              SCI4O Connect
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-[#10265C]">
              Member management
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              View and manage the permanent membership records of KUHeS
              Science for All.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500 sm:self-auto">
            <ShieldCheck size={15} className="text-green-600" />
            Secure administration
          </div>
        </div>

        <div className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total members"
            value={stats.total}
            icon={<Users size={19} />}
            description="Permanent member records"
          />
          <StatCard
            label="Active memberships"
            value={stats.active}
            icon={<UserCheck size={19} />}
            description="Currently within their term"
          />
          <StatCard
            label="Pending payments"
            value={stats.pending}
            icon={<Clock3 size={19} />}
            description="Awaiting administrator review"
          />
          <StatCard
            label="Expired memberships"
            value={stats.expired}
            icon={<CalendarClock size={19} />}
            description="Membership term has ended"
          />
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <div className="flex flex-col gap-3 xl:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name, member ID, student number or phone..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative">
                  <Filter
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <select
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(event.target.value as StatusFilter)
                    }
                    className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-sm text-slate-600 outline-none focus:border-blue-400 sm:w-44"
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="confirmed">Confirmed for term</option>
                    <option value="pending">Pending</option>
                    <option value="expired">Expired</option>
                    <option value="not_registered">Not registered</option>
                  </select>
                </div>

                <select
                  value={programmeFilter}
                  onChange={(event) => setProgrammeFilter(event.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600 outline-none focus:border-blue-400 sm:w-48"
                >
                  <option value="all">All programmes</option>
                  {programmes.map((programme) => (
                    <option key={programme} value={programme}>
                      {programme}
                    </option>
                  ))}
                </select>

                {(search ||
                  statusFilter !== "all" ||
                  programmeFilter !== "all") && (
                  <button
                    onClick={clearFilters}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-500 transition hover:bg-slate-50"
                  >
                    <X size={15} />
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Showing{" "}
                <strong className="text-slate-700">
                  {filteredMembers.length}
                </strong>{" "}
                of {members.length} members
              </span>
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw size={12} />
                Live database records on page load
              </span>
            </div>
          </div>

          {filteredMembers.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Users size={22} />
              </div>
              <h3 className="mt-4 font-semibold text-[#10265C]">
                No members found
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {members.length === 0
                  ? "Member records will appear here as applications are approved."
                  : "Try adjusting your search or filters."}
              </p>
              {members.length > 0 && (
                <button
                  onClick={clearFilters}
                  className="mt-4 text-sm font-semibold text-[#1769E8] hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-5 py-4">Member</th>
                      <th className="px-5 py-4">Programme</th>
                      <th className="px-5 py-4">Member ID</th>
                      <th className="px-5 py-4">Membership</th>
                      <th className="px-5 py-4">Joined</th>
                      <th className="px-5 py-4 text-right">Record</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMembers.map((member) => {
                      const expanded = expandedId === member.id;

                      return (
                        <MemberTableRow
                          key={member.id}
                          member={member}
                          expanded={expanded}
                          onToggle={() =>
                            setExpandedId(expanded ? null : member.id)
                          }
                        />
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-slate-100 md:hidden">
                {filteredMembers.map((member) => {
                  const expanded = expandedId === member.id;

                  return (
                    <div key={member.id} className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-[#1769E8]">
                          {member.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#10265C]">
                            {member.fullName}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {member.memberNumber ?? "ID not yet issued"}
                          </p>
                        </div>
                        <StatusBadge status={member.currentStatus} />
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <Link
                          href={`/admin/members/${member.id}`}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#10265C] px-3 text-xs font-semibold text-white transition hover:bg-[#183A7B]"
                        >
                          Open record <ArrowUpRight size={14} />
                        </Link>
                        <button
                          onClick={() =>
                            setExpandedId(expanded ? null : member.id)
                          }
                          className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 text-xs font-semibold text-[#1769E8] hover:bg-blue-50"
                        >
                          {expanded ? "Hide history" : "Quick view"}
                          {expanded ? (
                            <ChevronUp size={14} />
                          ) : (
                            <ChevronDown size={14} />
                          )}
                        </button>
                      </div>

                      {expanded && <MemberDetails member={member} />}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4">
          <ShieldCheck
            size={18}
            className="mt-0.5 shrink-0 text-[#1769E8]"
          />
          <div>
            <p className="text-sm font-semibold text-[#10265C]">
              Permanent identity, annual membership
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              A member&apos;s SCI4O ID remains the same permanently. Annual
              membership terms and payment records are maintained separately,
              so a lapsed membership does not erase a person&apos;s membership
              history.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  description,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1769E8]">
          {icon}
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-[#10265C]">
        {value.toLocaleString()}
      </p>
      <p className="mt-1 text-xs text-slate-400">{description}</p>
    </div>
  );
}

function MemberTableRow({
  member,
  expanded,
  onToggle,
}: {
  member: DirectoryMember & { currentStatus: string };
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr className="transition hover:bg-slate-50/70">
        <td className="px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-[#1769E8]">
              {member.fullName.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#10265C]">
                {member.fullName}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {member.studentNumber || "Student number unavailable"}
              </p>
            </div>
          </div>
        </td>
        <td className="px-5 py-4">
          <p className="text-sm text-slate-600">
            {member.programme || "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {member.academicYear || ""}
          </p>
        </td>
        <td className="px-5 py-4">
          <span className="font-mono text-xs font-semibold text-[#10265C]">
            {member.memberNumber ?? "Not issued"}
          </span>
        </td>
        <td className="px-5 py-4">
          <StatusBadge status={member.currentStatus} />
        </td>
        <td className="px-5 py-4 text-xs text-slate-500">
          {formatDate(member.createdAt)}
        </td>
        <td className="px-5 py-4 text-right">
          <div className="inline-flex items-center gap-1">
            <Link
              href={`/admin/members/${member.id}`}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-[#1769E8] transition hover:bg-blue-50"
            >
              View <ArrowUpRight size={14} />
            </Link>
            <button
              onClick={onToggle}
              aria-label={expanded ? "Hide quick view" : "Show quick view"}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-[#10265C]"
            >
              {expanded ? (
                <ChevronUp size={16} />
              ) : (
                <ChevronDown size={16} />
              )}
            </button>
          </div>
        </td>
      </tr>

      {expanded && (
        <tr className="bg-slate-50/70">
          <td colSpan={6} className="px-5 py-5">
            <MemberDetails member={member} />
          </td>
        </tr>
      )}
    </>
  );
}

function MemberDetails({ member }: { member: DirectoryMember }) {
  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <DetailItem
          icon={<GraduationCap size={15} />}
          label="Programme"
          value={member.programme || "Not provided"}
        />
        <DetailItem
          icon={<CalendarDays size={15} />}
          label="Academic year"
          value={member.academicYear || "Not provided"}
        />
        <DetailItem
          icon={<Phone size={15} />}
          label="Phone number"
          value={member.phone || "Not provided"}
        />
        <DetailItem
          icon={<Users size={15} />}
          label="Student number"
          value={member.studentNumber || "Not provided"}
        />
        <DetailItem
          icon={<CreditCard size={15} />}
          label="Permanent member ID"
          value={member.memberNumber || "Not issued"}
        />
        <DetailItem
          icon={<CalendarDays size={15} />}
          label="Member record created"
          value={formatDate(member.createdAt)}
        />
      </div>

      <div className="mt-6 border-t border-slate-200 pt-5">
        <h4 className="text-sm font-semibold text-[#10265C]">
          Membership history
        </h4>

        {member.history.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No annual membership records yet.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {member.history.map((membership) => (
              <div
                key={membership.id}
                className="rounded-lg border border-slate-200 bg-white p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#10265C]">
                      {membership.term?.name ?? "Membership term"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {membership.term
                        ? `${formatDate(membership.term.starts_on)} – ${formatDate(membership.term.ends_on)}`
                        : "Term dates unavailable"}
                    </p>
                  </div>
                  <StatusBadge status={membership.status} />
                </div>

                {membership.payments.length > 0 && (
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Payment records
                    </p>
                    <div className="space-y-2">
                      {membership.payments.map((payment) => (
                        <div
                          key={payment.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-medium text-slate-700">
                              {payment.payment_method}
                            </span>
                            <span className="ml-2 text-slate-400">
                              {formatDate(payment.created_at)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-700">
                              {formatAmount(payment.amount)}
                            </span>
                            <StatusBadge status={payment.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DetailItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <p className="mt-1 break-words text-sm font-medium text-slate-700">
          {value}
        </p>
      </div>
    </div>
  );
}
