
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GraduationCap,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";

type VerificationRecord = {
  member_number: string;
  full_name: string;
  programme: string;
  academic_year: string;
  term_name: string | null;
  starts_on: string | null;
  ends_on: string | null;
  membership_status: string;
  is_confirmed: boolean;
  is_current: boolean;
  is_upcoming: boolean;
};

export const metadata = {
  title: "Verify membership",
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ token: string }>;
};

function formatDate(value: string | null) {
  if (!value) return "Not available";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getStatus(record: VerificationRecord) {
  if (record.is_current) {
    return {
      label: "Currently active",
      description: "This member has a valid membership for the current term.",
      icon: CheckCircle2,
      color: "text-[#327A43]",
      background: "bg-[#EDF7EF]",
      border: "border-[#D6EAD9]",
    };
  }

  if (record.is_upcoming) {
    return {
      label: `Confirmed for ${record.term_name ?? "the upcoming term"}`,
      description:
        "Membership has been approved. The membership term has not started yet.",
      icon: Clock3,
      color: "text-[#2458A6]",
      background: "bg-[#EDF3FC]",
      border: "border-[#D8E4F5]",
    };
  }

  if (record.membership_status === "active") {
    return {
      label: "Membership term ended",
      description:
        "This member's latest approved membership term has ended.",
      icon: AlertCircle,
      color: "text-[#A15C18]",
      background: "bg-[#FFF6E9]",
      border: "border-[#F2E1C5]",
    };
  }

  if (record.membership_status === "suspended") {
    return {
      label: "Membership suspended",
      description:
        "This membership is currently suspended. Contact the SCI4O administration team.",
      icon: AlertCircle,
      color: "text-[#B4232C]",
      background: "bg-[#FFF1F1]",
      border: "border-[#F0D8D8]",
    };
  }

  if (record.membership_status === "pending") {
    return {
      label: "Membership pending",
      description:
        "This member's membership has not yet been approved.",
      icon: Clock3,
      color: "text-[#A15C18]",
      background: "bg-[#FFF6E9]",
      border: "border-[#F2E1C5]",
    };
  }

  return {
    label: "No approved membership",
    description:
      "This permanent member identity exists, but no approved membership was found.",
    icon: AlertCircle,
    color: "text-[#64748B]",
    background: "bg-[#F1F4F8]",
    border: "border-[#E1E7EF]",
  };
}

async function VerificationContent({ token }: { token: string }) {
  const validUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      token
    );

  if (!validUuid) {
    return <VerificationError />;
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc("verify_sci4o_member", {
    p_token: token,
  });

  if (error) {
    console.error("Membership verification failed:", error);
    return <VerificationError />;
  }

  const record = (data?.[0] ?? null) as VerificationRecord | null;

  if (!record) {
    return <VerificationError />;
  }

  const status = getStatus(record);
  const StatusIcon = status.icon;

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10 sm:px-8 sm:py-16">
      <div className="overflow-hidden rounded-2xl border border-[#E5EAF0] bg-white shadow-sm">
        <div className="bg-[#10265C] px-6 py-7 text-white sm:px-9">
          <div className="flex items-center gap-4">
            <Image
              src="/sci4o-logo.png"
              alt="KUHeS Science for All"
              width={56}
              height={56}
              className="h-14 w-14 rounded-lg object-contain"
            />
            <div>
              <p className="text-lg font-bold tracking-wide">SCI4O</p>
              <p className="mt-1 text-xs font-medium uppercase tracking-[0.16em] text-white/70">
                Membership verification
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-9">
          <div
            className={`flex items-start gap-3 rounded-xl border p-4 ${status.background} ${status.border}`}
          >
            <StatusIcon className={`mt-0.5 shrink-0 ${status.color}`} size={22} />
            <div>
              <p className={`font-bold ${status.color}`}>{status.label}</p>
              <p className="mt-1 text-sm leading-6 text-[#526176]">
                {status.description}
              </p>
            </div>
          </div>

          <div className="mt-8">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#8491A5]">
              Verified member identity
            </p>

            <div className="mt-4 flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EDF2FA] text-[#10265C]">
                <UserRound size={27} strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <h1 className="break-words text-xl font-bold text-[#10265C] sm:text-2xl">
                  {record.full_name}
                </h1>
                <p className="mt-1 font-mono text-sm font-semibold text-[#526176]">
                  {record.member_number}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 grid gap-5 border-t border-[#EEF1F5] pt-7 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <GraduationCap className="mt-0.5 shrink-0 text-[#718096]" size={19} />
              <div>
                <p className="text-xs text-[#8491A5]">Programme</p>
                <p className="mt-1 text-sm font-semibold leading-5 text-[#34445C]">
                  {record.programme}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <UserRound className="mt-0.5 shrink-0 text-[#718096]" size={18} />
              <div>
                <p className="text-xs text-[#8491A5]">Academic year</p>
                <p className="mt-1 text-sm font-semibold text-[#34445C]">
                  {record.academic_year}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-7 rounded-xl border border-[#E5EAF0] bg-[#F8FAFC] p-5">
            <div className="mb-4 flex items-center gap-2">
              <CalendarDays size={18} className="text-[#5273A5]" />
              <h2 className="text-sm font-bold text-[#10265C]">
                Annual membership
              </h2>
            </div>

            <p className="text-sm font-semibold text-[#34445C]">
              {record.term_name ?? "No membership term recorded"}
            </p>

            {record.starts_on && record.ends_on && (
              <div className="mt-3 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#8491A5]">Valid from</p>
                  <p className="mt-1 text-sm font-medium text-[#526176]">
                    {formatDate(record.starts_on)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8491A5]">Valid until</p>
                  <p className="mt-1 text-sm font-medium text-[#526176]">
                    {formatDate(record.ends_on)}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-7 flex items-start gap-3 border-t border-[#EEF1F5] pt-6">
            <ShieldCheck className="mt-0.5 shrink-0 text-[#5273A5]" size={19} />
            <p className="text-xs leading-5 text-[#718096]">
              This information was retrieved from the KUHeS Science for All
              membership verification system. Membership status reflects the
              latest recorded annual membership. This page does not disclose
              private contact or student account information.
            </p>
          </div>
        </div>

        <div className="border-t border-[#E5EAF0] bg-[#F8FAFC] px-6 py-4 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8491A5]">
            KUHeS Science for All · SCI4O Connect
          </p>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-[#8491A5]">
        If you believe this information is incorrect, contact the SCI4O
        administration team.
      </p>
    </main>
  );
}

function VerificationError() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-5 py-12">
      <div className="w-full max-w-md rounded-2xl border border-[#E5EAF0] bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF1F1] text-[#B4232C]">
          <AlertCircle size={27} />
        </div>

        <h1 className="mt-5 text-xl font-bold text-[#10265C]">
          Unable to verify membership
        </h1>

        <p className="mt-3 text-sm leading-6 text-[#64748B]">
          This QR code is invalid, unrecognised, or could not be verified.
          Please contact the KUHeS SCI4O administration team if you need
          assistance.
        </p>

        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#10265C] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#193A7D]"
        >
          Return to SCI4O Connect
        </Link>
      </div>
    </main>
  );
}

export default async function VerifyPage({ params }: PageProps) {
  await connection();
  const { token } = await params;

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <VerificationContent token={token} />
    </div>
  );
}
