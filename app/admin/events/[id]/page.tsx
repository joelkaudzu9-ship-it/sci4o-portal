import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  CalendarDays,
  Download,
  MapPin,
  QrCode,
  Users,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import BackButton from "@/components/back-button";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

type AttendanceRecord = {
  id: string;
  checked_in_at: string;
  members: {
    id: string;
    member_number: string;
    user_id: string;
  } | null;
};

export default async function EventDetailPage({ params }: PageProps) {
  await connection();

  const { id } = await params;
  const supabase = await createClient();

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, title, event_date, venue, description, is_open")
    .eq("id", id)
    .maybeSingle();

  if (eventError || !event) notFound();

  const { data: attendanceData, error: attendanceError } = await supabase
    .from("event_attendance")
    .select(
      "id, checked_in_at, members!inner(id, member_number, user_id)"
    )
    .eq("event_id", id)
    .order("checked_in_at", { ascending: false });

  const attendance = (attendanceData ?? []) as unknown as AttendanceRecord[];

  const profileIds = attendance
    .map((record) => record.members?.user_id)
    .filter((value): value is string => Boolean(value));

  const { data: profiles } = profileIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name, student_number, programme")
        .in("id", profileIds)
    : { data: [] };

  const profileMap = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile])
  );

  const formatDate = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  const formatTime = (value: string) =>
    new Date(value).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <main className="admin-event-detail-page mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <BackButton fallback="/admin/events" label="Back to events" className="mb-6" />

      {/* Event information */}
      <section className="rounded-2xl border border-[#E5EAF0] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8491A5]">
              SCI4O event
            </p>

            <h1 className="mt-2 text-2xl font-bold text-[#10265C] sm:text-3xl">
              {event.title}
            </h1>

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm text-[#64748B]">
              <span className="flex items-center gap-2">
                <CalendarDays size={16} />
                {formatDate(event.event_date)}
              </span>

              {event.venue && (
                <span className="flex items-center gap-2">
                  <MapPin size={16} />
                  {event.venue}
                </span>
              )}
            </div>

            {event.description && (
              <p className="mt-4 max-w-2xl text-sm leading-6 text-[#64748B]">
                {event.description}
              </p>
            )}

            <div className="mt-4">
              {event.is_open ? (
                <span className="rounded-full bg-[#EDF7EF] px-3 py-1.5 text-xs font-semibold text-[#327A43]">
                  Check-in is open
                </span>
              ) : (
                <span className="rounded-full bg-[#F1F4F8] px-3 py-1.5 text-xs font-semibold text-[#64748B]">
                  Check-in is closed
                </span>
              )}
            </div>
          </div>

          {/* Event actions */}
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link
              href={`/admin/events/${event.id}/scan`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#10265C] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#193A7D]"
            >
              <QrCode size={18} />
              Scan member QR
            </Link>

            <a
              href={`/admin/events/${event.id}/export`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE3EC] bg-white px-5 py-3 text-sm font-semibold text-[#34445C] transition hover:bg-[#F8FAFC]"
            >
              <Download size={18} />
              Download CSV
            </a>
          </div>
        </div>
      </section>

      {/* Attendance */}
      <section className="mt-8">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#10265C]">
              Attendance
            </h2>
            <p className="mt-1 text-sm text-[#8491A5]">
              Members recorded for this event.
            </p>
          </div>

          <div className="flex w-fit items-center gap-2 rounded-xl bg-[#EDF2FA] px-4 py-3 text-[#10265C]">
            <Users size={18} />
            <span className="text-lg font-bold">{attendance.length}</span>
            <span className="text-sm text-[#64748B]">
              {attendance.length === 1 ? "member" : "members"}
            </span>
          </div>
        </div>

        {attendanceError ? (
          <div className="rounded-xl border border-[#F0D8D8] bg-[#FFF1F1] p-5 text-sm text-[#B4232C]">
            Unable to load attendance records.
          </div>
        ) : attendance.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCE3EC] bg-white px-6 py-12 text-center">
            <Users size={32} className="mx-auto text-[#A0ACBC]" />

            <h3 className="mt-4 font-bold text-[#34445C]">
              No attendance recorded yet
            </h3>

            <p className="mt-2 text-sm text-[#8491A5]">
              Scanned members will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#E5EAF0] bg-white shadow-sm">
            <div className="divide-y divide-[#EEF1F5]">
              {attendance.map((record) => {
                const member = record.members;
                const profile = member
                  ? profileMap.get(member.user_id)
                  : null;

                return (
                  <div
                    key={record.id}
                    className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-semibold text-[#10265C]">
                        {profile?.full_name ?? "SCI4O member"}
                      </p>

                      <p className="mt-1 text-xs text-[#8491A5]">
                        {member?.member_number ?? "Member number unavailable"}
                        {profile?.student_number
                          ? ` · ${profile.student_number}`
                          : ""}
                        {profile?.programme
                          ? ` · ${profile.programme}`
                          : ""}
                      </p>
                    </div>

                    <p className="text-xs text-[#64748B]">
                      Checked in at {formatTime(record.checked_in_at)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
