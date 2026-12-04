
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import EventScanner from "./EventScanner";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function EventScanPage({ params }: PageProps) {
  await connection();

  const { id } = await params;
  const supabase = await createClient();

  const { data: event, error } = await supabase
    .from("events")
    .select("id, title, is_open")
    .eq("id", id)
    .maybeSingle();

  if (error || !event) notFound();

  return (
    <main className="admin-scan-page mx-auto w-full max-w-3xl px-5 py-8 sm:px-8">
      <Link
        href={`/admin/events/${id}`}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#64748B] hover:text-[#10265C]"
      >
        <ArrowLeft size={16} />
        Back to attendance
      </Link>

      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8491A5]">
          Event check-in
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#10265C]">
          {event.title}
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">
          Scan a member&apos;s permanent SCI4O QR code to record attendance.
        </p>
      </div>

      {!event.is_open ? (
        <div className="rounded-2xl border border-[#F0D8D8] bg-[#FFF1F1] p-6">
          <h2 className="font-bold text-[#B4232C]">
            Check-in is closed
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#8F3B40]">
            Open check-in for this event from the events page before scanning members.
          </p>
          <Link
            href="/admin/events"
            className="mt-4 inline-flex rounded-xl bg-[#10265C] px-5 py-3 text-sm font-semibold text-white"
          >
            Go to events
          </Link>
        </div>
      ) : (
        <EventScanner eventId={event.id} />
      )}
    </main>
  );
}
