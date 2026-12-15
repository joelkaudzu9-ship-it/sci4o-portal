
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CircleUserRound,
  CreditCard,
  FileText,
  IdCard,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import SignOutButton from "./sign-out-button";
import Sci4OLoader from "@/components/sci4o-loader";

export const metadata = {
  title: "Member dashboard",
  description: "Manage your KUHeS SCI4O membership.",
};

const dashboardLinks = [
  {
    title: "My Profile",
    description: "Personal and academic details",
    href: "/dashboard/profile",
    icon: CircleUserRound,
  },
  {
    title: "Membership Card",
    description: "Your digital SCI4O ID",
    href: "/dashboard/card",
    icon: IdCard,
  },
  {
    title: "Payments",
    description: "Submit and track payments",
    href: "/dashboard/payments",
    icon: CreditCard,
  },
  {
    title: "History",
    description: "Past membership periods",
    href: "/dashboard/history",
    icon: FileText,
  },
];

type Tone = "success" | "warning" | "danger" | "neutral";

const toneStyles: Record<Tone, string> = {
  success: "bg-[#E8F5EC] text-[#1F7A3E]",
  warning: "bg-[#FFF4DB] text-[#8A5A00]",
  danger: "bg-[#FDE8E8] text-[#B42318]",
  neutral: "bg-[#EEF1F5] text-[#526176]",
};

type NextStep = {
  title: string;
  text: string;
  href?: string;
  cta?: string;
  className: string;
};

/** What the member should do next, derived from their current membership state. */
function getNextStep(status: string, cardIssued: boolean): NextStep | null {
  const info = "border-[#cfdcf2] bg-[#f1f6fe] text-[#10265C]";
  const success = "border-[#cce8dc] bg-[#f1fbf6] text-[#135a3f]";
  const warning = "border-[#f1dcae] bg-[#fff8e8] text-[#6f4700]";
  const danger = "border-[#f2caca] bg-[#fff5f5] text-[#8f1d28]";

  switch (status) {
    case "Not registered":
      return {
        title: "Apply for your annual membership",
        text: "Choose the current term and submit your payment proof to start your membership.",
        href: "/dashboard/payments",
        cta: "Start application",
        className: info,
      };
    case "Pending verification":
      return {
        title: "Your membership is awaiting verification",
        text: "An administrator reviews each payment. Check your submission, or upload proof if you have not yet.",
        href: "/dashboard/payments",
        cta: "View payments",
        className: warning,
      };
    case "Active":
      return cardIssued
        ? {
            title: "Your membership card is ready",
            text: "Show your digital card and QR code at SCI4O events.",
            href: "/dashboard/card",
            cta: "View card",
            className: success,
          }
        : {
            title: "Upload your ID photo to get your card",
            text: "Your membership is active. Add a clear ID photo and your digital card will be issued.",
            href: "/dashboard/id-photo",
            cta: "Upload ID photo",
            className: info,
          };
    case "Expired":
      return {
        title: "Your membership has expired",
        text: "Renew for the current term to get your card back.",
        href: "/dashboard/payments",
        cta: "Renew membership",
        className: danger,
      };
    case "Suspended":
      return {
        title: "Your membership is suspended",
        text: "Please contact the SCI4O administration team to resolve this.",
        className: danger,
      };
    default:
      return null;
  }
}

function formatDate(value: string | null | undefined) {
  if (!value) return "";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  await connection();

  const supabase = await createClient();

  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();

  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    redirect("/login");
  }

  // Check whether this user has an administrative role.
  const { data: adminRole, error: adminRoleError } = await supabase
    .from("admin_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();

  if (adminRoleError) {
    console.error("Dashboard admin role lookup failed:", adminRoleError);
  }

  const isAdmin = Boolean(adminRole);

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "id, full_name, student_number, programme, academic_year, phone, created_at"
    )
    .eq("id", userId)
    .maybeSingle();

  if (profileError || !profile) {
    return (
      <main className="dashboard-page min-h-screen bg-[#F5F7FA] text-[#17243B]">
        <DashboardHeader />
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
          <section className="rounded-2xl border border-[#F0D8D8] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 shrink-0 text-[#D92735]" size={22} />
              <div>
                <h2 className="font-semibold text-[#10265C]">
                  Your member profile is not available yet
                </h2>
                <p className="mt-1 text-sm leading-6 text-[#64748B]">
                  We could not retrieve your profile information. Please sign
                  out and sign in again. If the issue continues, contact the
                  SCI4O administration team.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  // Retrieve the member's permanent SCI4O identity.
  const { data: member, error: memberError } = await supabase
    .from("members")
    .select("id, member_number")
    .eq("user_id", userId)
    .maybeSingle();

  let membershipStatus = "Not registered";
  let membershipTone: Tone = "neutral";
  let membershipDetail = "No annual membership record";
  const memberNumber = member?.member_number || null;
  let cardIssued = false;
  let cardDetail = "Available after membership approval and ID photo upload";

  if (memberError) {
    console.error("Dashboard member lookup failed:", memberError);
    membershipStatus = "Unavailable";
    membershipTone = "warning";
    membershipDetail = "Could not retrieve membership information";
  }

  if (member?.id) {
    const { data: memberships, error: membershipsError } = await supabase
      .from("memberships")
      .select("id, status, term_id, created_at")
      .eq("member_id", member.id)
      .order("created_at", { ascending: false });

    if (membershipsError) {
      console.error("Dashboard membership lookup failed:", membershipsError);
      membershipStatus = "Unavailable";
      membershipTone = "warning";
      membershipDetail = "Could not retrieve annual membership";
    } else if (memberships && memberships.length > 0) {
      const termIds = [
        ...new Set(
          memberships
            .map((membership) => membership.term_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      const membershipIds = memberships.map((item) => item.id);

      const [
        { data: terms, error: termsError },
        { data: cards, error: cardsError },
      ] = await Promise.all([
        termIds.length
          ? supabase
              .from("membership_terms")
              .select("id, name, academic_year, starts_on, ends_on")
              .in("id", termIds)
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from("membership_cards")
          .select("id, membership_id, issued_at, revoked_at, avatar_snapshot_path")
          .in("membership_id", membershipIds),
      ]);

      if (termsError) {
        console.error("Dashboard term lookup failed:", termsError);
      }

      if (cardsError) {
        console.error("Dashboard card lookup failed:", cardsError);
      }

      const termById = new Map((terms || []).map((term) => [term.id, term]));

      const sortedMemberships = [...memberships].sort((a, b) => {
        const termA = termById.get(a.term_id);
        const termB = termById.get(b.term_id);

        return (
          (termB?.starts_on || "").localeCompare(termA?.starts_on || "") ||
          b.created_at.localeCompare(a.created_at)
        );
      });

      const selectedMembership = sortedMemberships[0];
      const selectedTerm = selectedMembership.term_id
        ? termById.get(selectedMembership.term_id)
        : null;

      const selectedCard = (cards || []).find(
        (card) =>
          card.membership_id === selectedMembership.id &&
          !card.revoked_at &&
          Boolean(card.avatar_snapshot_path)
      );

      const yearLabel =
        selectedTerm?.academic_year ||
        selectedTerm?.name ||
        "Annual membership";

      membershipDetail = selectedTerm
        ? `${yearLabel} · ${formatDate(selectedTerm.starts_on)} – ${formatDate(
            selectedTerm.ends_on
          )}`
        : "Annual membership";

      switch (selectedMembership.status) {
        case "active":
          membershipStatus = "Active";
          membershipTone = "success";
          break;
        case "pending":
          membershipStatus = "Pending verification";
          membershipTone = "warning";
          break;
        case "expired":
          membershipStatus = "Expired";
          membershipTone = "danger";
          break;
        case "suspended":
          membershipStatus = "Suspended";
          membershipTone = "danger";
          break;
        default:
          membershipStatus = "Not registered";
      }

      if (selectedCard) {
        cardIssued = true;
        cardDetail = `Issued ${new Date(
          selectedCard.issued_at
        ).toLocaleDateString("en-GB")}`;
      } else if (selectedMembership.status === "active") {
        cardDetail = "Upload your ID photo to receive your card";
      }
    }
  }

  const firstName = profile.full_name?.trim().split(/\s+/)[0] || "Member";
  const nextStep = getNextStep(membershipStatus, cardIssued);

  const visibleDashboardLinks = [
    ...dashboardLinks,
    ...(isAdmin
      ? [
          {
            title: "Admin Portal",
            description: "Manage members and SCI4O operations",
            href: "/admin",
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  return (
    <main className="dashboard-page min-h-screen overflow-x-clip bg-[radial-gradient(ellipse_at_top_right,rgba(215,226,245,0.72),transparent_34%),linear-gradient(180deg,#f8faff_0%,#f1f4f9_100%)] text-[#17243B]">
      <DashboardHeader />

      <div className="mx-auto max-w-6xl px-4 pb-10 pt-5 sm:px-8 sm:pb-14 sm:pt-9">
        {/* GREETING */}
        <section className="relative mb-6 overflow-hidden rounded-[28px] border border-white/90 bg-white/90 p-5 shadow-[0_16px_45px_rgba(16,38,92,0.06)] backdrop-blur sm:mb-8 sm:p-8 md:flex md:items-end md:justify-between">
          <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full border-[18px] border-[#edf2fa]" />
          <div className="pointer-events-none absolute -right-2 -top-10 h-32 w-32 rounded-full border-[10px] border-[#d92735]/10" />
          <div>
            <div className="relative mb-3 inline-flex items-center gap-2 rounded-full bg-[#edf5ef] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#327a43] sm:text-[11px]">
              <span className="h-2 w-2 rounded-full bg-[#419B54] shadow-[0_0_0_4px_rgba(65,155,84,0.12)]" />
              Member portal
            </div>
            <h1 className="relative text-[30px] font-extrabold tracking-[-0.045em] text-[#10265C] sm:text-4xl">
              Welcome, {firstName}.
            </h1>
            <p className="relative mt-2 max-w-2xl text-sm leading-6 text-[#64748B] sm:mt-3 sm:text-base">
              Your SCI4O membership, information and records in one place.
            </p>
          </div>

          <div className="relative mt-5 hidden w-fit items-center gap-2 rounded-full border border-[#dce9df] bg-[#f0f7f1] px-4 py-2.5 text-xs font-bold text-[#327a43] md:inline-flex">
            <CheckCircle2 size={15} />
            Profile registered
          </div>
        </section>

        {nextStep && (
          <section
            aria-label="Your next step"
            className={`mb-6 flex flex-col gap-4 rounded-2xl border p-5 sm:mb-8 sm:flex-row sm:items-center sm:justify-between sm:p-6 ${nextStep.className}`}
          >
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] opacity-70">
                Next step
              </p>
              <h2 className="mt-1 text-lg font-extrabold tracking-tight">{nextStep.title}</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 opacity-85">{nextStep.text}</p>
            </div>
            {nextStep.href && (
              <Link
                href={nextStep.href}
                className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#10265C] px-5 text-sm font-bold !text-white shadow-[0_10px_24px_rgba(16,38,92,0.2)] transition hover:bg-[#1a3a80] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769E8]"
              >
                {nextStep.cta}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </section>
        )}

        {/* OVERVIEW: member ID hero + status tiles */}
        <section
          aria-label="Membership overview"
          className="mb-6 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-4 lg:grid-cols-4"
        >
          <div className="relative col-span-2 min-h-[220px] overflow-hidden rounded-[28px] bg-[linear-gradient(125deg,#183875_0%,#10265c_58%,#0b1b43_100%)] p-5 text-white shadow-[0_22px_48px_rgba(16,38,92,0.22)] sm:min-h-[240px] sm:p-7">
            <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border-[18px] border-white/[0.07]" />
            <div className="pointer-events-none absolute -right-3 -top-9 h-40 w-40 rounded-full border-[11px] border-[#d92735]/35" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-[#4b75bd]/15 blur-3xl" />

            <div className="relative">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-white/70">
                  Permanent member ID
                </span>
                <CircleUserRound className="text-white/70" size={20} />
              </div>

              <p className="mt-5 break-all text-[27px] font-extrabold tracking-[-0.025em] sm:text-3xl">
                {memberNumber || "Not yet issued"}
              </p>
              <p className="mt-2 text-xs font-medium text-white/70">
                Your lifelong SCI4O identity
              </p>

              {(cardIssued || membershipStatus === "Active") && (
                <Link
                  href={cardIssued ? "/dashboard/card" : "/dashboard/id-photo"}
                  className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/80 bg-white px-5 text-sm font-extrabold shadow-[0_8px_24px_rgba(4,15,43,0.18)] transition hover:-translate-y-0.5 hover:bg-[#f2f6ff] active:scale-[0.98]"
                  style={{ color: "#10265C", backgroundColor: "#FFFFFF" }}
                >
                  <span className="block leading-none" style={{ color: "#10265C" }}>{cardIssued ? "View membership card" : "Upload ID photo to get card"}</span> <ArrowRight size={17} color="#10265C" />
                </Link>
              )}
            </div>
          </div>

          <StatTile
            label="Membership"
            value={membershipStatus}
            detail={membershipDetail}
            icon={CalendarDays}
            tone={membershipTone}
          />

          <StatTile
            label="Digital card"
            value={cardIssued ? "Issued" : "Not issued"}
            detail={cardDetail}
            icon={IdCard}
            tone={cardIssued ? "success" : "neutral"}
            href={cardIssued ? "/dashboard/card" : membershipStatus === "Active" ? "/dashboard/id-photo" : undefined}
          />
        </section>

        {/* QUICK ACTIONS */}
        <section className="mb-6 sm:mb-8">
          <div className="mb-3 sm:mb-4">
            <h2 className="text-base font-bold text-[#10265C] sm:text-lg">
              Your account
            </h2>
            <p className="mt-0.5 text-xs text-[#8491A5] sm:text-sm">
              Access your membership tools and records.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {visibleDashboardLinks.map((item) => {
              const Icon = item.icon;
              const isAdminTile = item.href === "/admin";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex min-h-[132px] flex-col rounded-2xl border p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] sm:p-5 ${
                    isAdminTile
                      ? "border-[#D7E1F1] bg-[#F0F4FA] hover:border-[#9DB5D8]"
                      : "border-[#E5EAF0] bg-white hover:border-[#B8C9E3]"
                  }`}
                >
                  <div className="mb-4 flex items-start justify-between">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl transition sm:h-11 sm:w-11 ${
                        isAdminTile
                          ? "bg-[#10265C] text-white"
                          : "bg-[#EDF2FA] text-[#10265C] group-hover:bg-[#10265C] group-hover:text-white"
                      }`}
                    >
                      <Icon size={21} strokeWidth={1.8} />
                    </div>
                    <ArrowRight
                      size={17}
                      className="text-[#A0ACBD] transition group-hover:translate-x-1 group-hover:text-[#10265C]"
                    />
                  </div>

                  <h3 className="mt-auto text-sm font-semibold text-[#10265C] sm:text-base">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-[#718096]">
                    {item.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* PROFILE + ABOUT */}
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="rounded-2xl border border-[#E5EAF0] bg-white p-5 shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EDF2FA] text-[#10265C]">
                  <UserRound size={23} />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#10265C]">
                    {profile.full_name}
                  </p>
                  <p className="text-xs text-[#8491A5]">KUHeS SCI4O member</p>
                </div>
              </div>

              <Link
                href="/dashboard/profile"
                className="inline-flex min-h-[40px] shrink-0 items-center rounded-lg px-3 text-xs font-semibold text-[#2458A6] transition hover:bg-[#EDF2FA]"
              >
                Edit
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-[#EEF1F5] pt-5 lg:grid-cols-4">
              <ProfileField label="Programme" value={profile.programme} />
              <ProfileField
                label="Academic year"
                value={profile.academic_year}
              />
              <ProfileField label="Phone number" value={profile.phone} />
              <ProfileField
                label="Student number"
                value={profile.student_number}
              />
            </div>
          </section>

          <aside className="rounded-2xl bg-[#10265C] p-5 text-white">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-white/10">
              <BookOpen size={20} />
            </div>
            <h3 className="font-semibold">KUHeS Science for All</h3>
            <p className="mt-2 text-sm leading-6 text-white/70">
              Connecting students through science, innovation, collaboration
              and shared opportunities.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-white transition hover:text-white/75"
            >
              About SCI4O <ArrowRight size={15} />
            </Link>
          </aside>
        </div>

        <footer className="mt-10 border-t border-[#E5EAF0] pt-6 sm:mt-12">
          <div className="flex flex-col justify-between gap-2 text-xs text-[#8491A5] sm:flex-row">
            <p>© SCI4O · KUHeS Science for All</p>
            <p>SCI4O Connect · Member Portal</p>
          </div>
        </footer>
      </div>
    </main>
  );
}

function DashboardHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/80 bg-white/90 pt-[env(safe-area-inset-top)] shadow-[0_8px_30px_rgba(16,38,92,0.055)] backdrop-blur-xl">
      <div className="mx-auto flex h-[64px] max-w-6xl items-center justify-between gap-2 px-3 min-[400px]:px-4 sm:h-[82px] sm:gap-4 sm:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <Image
            src="/sci4o-logo.png"
            alt="SCI4O logo"
            width={42}
            height={42}
            priority
            className="h-10 w-10 shrink-0 rounded-xl border border-[#e7edf6] bg-white p-1 object-contain shadow-[0_4px_14px_rgba(16,38,92,0.08)] sm:h-12 sm:w-12 sm:rounded-2xl sm:p-1.5"
          />
          <div className="min-w-0 leading-tight">
            <p className="truncate whitespace-nowrap text-[14px] font-bold tracking-tight text-[#10265C] sm:text-[15px]">
              SCI4O <span className="font-normal text-[#64748B]">Connect</span>
            </p>
            <p className="truncate whitespace-nowrap text-[9px] font-medium uppercase tracking-[0.14em] text-[#8491A5] sm:text-[10px] sm:tracking-[0.16em]">
              Member Portal
            </p>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <Link
            href="/dashboard/profile"
            aria-label="My Profile"
            className="inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-lg px-2.5 text-sm font-medium text-[#526176] transition hover:bg-[#F5F7FA] hover:text-[#10265C] active:scale-95"
          >
            <UserRound size={18} />
            <span className="hidden whitespace-nowrap sm:inline">My Profile</span>
          </Link>
          <div className="h-6 w-px bg-[#E6EAF0]" />
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}

function DashboardLoading() {
  return (
    <main className="page-loading" aria-label="Loading member dashboard">
      <Sci4OLoader label="Loading your member workspace…" />
    </main>
  );
}

function StatTile({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof CircleUserRound;
  tone: Tone;
  href?: string;
}) {
  const body = (
    <>
      <div className="mb-5 flex items-center justify-between">
        <span className="text-xs font-medium text-[#64748B] sm:text-sm">
          {label}
        </span>
        <Icon className="shrink-0 text-[#5273A5]" size={19} />
      </div>

      <span
        className={`inline-flex max-w-full rounded-full px-2.5 py-1 text-xs font-bold ${toneStyles[tone]}`}
      >
        {value}
      </span>

      <p className="mt-2 break-words text-[11px] leading-4 text-[#8491A5] sm:text-xs sm:leading-5">
        {detail}
      </p>

      {href && (
        <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2458A6]">
          View card <ArrowRight size={14} />
        </span>
      )}
    </>
  );

  const className =
    "flex min-h-[172px] flex-col rounded-[22px] border border-white bg-white/95 p-4 shadow-[0_12px_30px_rgba(16,38,92,0.055)] transition sm:min-h-[184px] sm:p-5";

  if (href) {
    return (
      <Link
        href={href}
        className={`${className} transition hover:border-[#B8C9E3] hover:shadow-md active:scale-[0.98]`}
      >
        {body}
      </Link>
    );
  }

  return <div className={className}>{body}</div>;
}

function ProfileField({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium uppercase tracking-wider text-[#8491A5]">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-medium text-[#34445C]">
        {value || "Not provided"}
      </p>
    </div>
  );
}
