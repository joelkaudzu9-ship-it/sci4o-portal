import Link from "next/link";
import { connection } from "next/server";
import {
  CalendarDays,
  Clock3,
  MapPin,
  Plus,
  QrCode,
  Users,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { createEvent, toggleEventCheckIn } from "./actions";

type EventRow = {
  id: string;
  title: string;
  event_date: string;
  venue: string | null;
  description: string | null;
  is_open: boolean;
  created_at: string;
};

type PageProps = {
  searchParams: Promise<{ notice?: string }>;
};

const noticeMessages: Record<string, { title: string; detail: string; tone: string }> = {
  "event-created": {
    title: "Event created",
    detail: "The event is now available in your events list.",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  "event-updated": {
    title: "Check-in settings updated",
    detail: "The event check-in status has been changed.",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  "event-invalid": {
    title: "Missing event information",
    detail: "Enter an event title and date before creating it.",
    tone: "border-amber-200 bg-amber-50 text-amber-800",
  },
  "event-create-failed": {
    title: "Event could not be created",
    detail: "Please check the event details and try again.",
    tone: "border-red-200 bg-red-50 text-red-800",
  },
  "event-update-failed": {
    title: "Event could not be updated",
    detail: "The check-in setting was not changed. Please try again.",
    tone: "border-red-200 bg-red-50 text-red-800",
  },
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function AdminEventsPage({ searchParams }: PageProps) {
  await connection();
  const [{ notice }, supabase] = await Promise.all([searchParams, createClient()]);

  const { data: eventsData, error } = await supabase
    .from("events")
    .select("id, title, event_date, venue, description, is_open, created_at")
    .order("event_date", { ascending: false })
    .order("created_at", { ascending: false });

  const events = (eventsData ?? []) as EventRow[];
  const noticeMessage = notice ? noticeMessages[notice] : undefined;

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
            SCI4O administration
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#10265C] sm:text-3xl">
            Events & attendance
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Create events, control member check-in and review attendance recorded using permanent member QR codes.
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#EDF2FA] px-4 py-3 text-sm font-semibold text-[#10265C]">
          <CalendarDays size={17} />
          {events.length} {events.length === 1 ? "event" : "events"}
        </div>
      </div>

      {noticeMessage && (
        <div className={`mb-6 rounded-xl border p-4 ${noticeMessage.tone}`}>
          <p className="text-sm font-semibold">{noticeMessage.title}</p>
          <p className="mt-1 text-sm">{noticeMessage.detail}</p>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Events could not be loaded. Refresh the page or check the events table permissions.
        </div>
      )}

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[#EDF2FA] text-[#10265C]">
            <Plus size={18} />
          </span>
          <div>
            <h2 className="font-bold text-[#10265C]">Create an event</h2>
            <p className="text-xs text-slate-500">Add an event to the SCI4O calendar.</p>
          </div>
        </div>

        <form action={createEvent} className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            Event title <span className="text-red-600">*</span>
            <input
              name="title"
              required
              maxLength={160}
              placeholder="e.g. SCI4O General Meeting"
              className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none transition focus:border-[#1769E8] focus:ring-2 focus:ring-[#1769E8]/10"
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            Event date <span className="text-red-600">*</span>
            <input
              name="event_date"
              type="date"
              required
              className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none transition focus:border-[#1769E8] focus:ring-2 focus:ring-[#1769E8]/10"
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700">
            Venue
            <input
              name="venue"
              maxLength={180}
              placeholder="Location or venue"
              className="h-11 rounded-lg border border-slate-200 px-3 text-sm outline-none transition focus:border-[#1769E8] focus:ring-2 focus:ring-[#1769E8]/10"
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700 md:row-span-2">
            Description
            <textarea
              name="description"
              rows={3}
              maxLength={2000}
              placeholder="Optional event details"
              className="min-h-28 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none transition focus:border-[#1769E8] focus:ring-2 focus:ring-[#1769E8]/10"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#10265C] px-5 text-sm font-semibold text-white transition hover:bg-[#193A7D] md:w-auto"
            >
              <Plus size={16} /> Create event
            </button>
          </div>
        </form>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-[#10265C]">Your events</h2>
          <p className="mt-1 text-sm text-slate-500">Open an event to view attendance or scan member cards.</p>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <CalendarDays size={32} className="mx-auto text-slate-300" />
            <h3 className="mt-4 font-bold text-slate-800">No events yet</h3>
            <p className="mt-2 text-sm text-slate-500">Create your first event using the form above.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((event) => (
              <article key={event.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${event.is_open ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                        {event.is_open ? "Check-in open" : "Check-in closed"}
                      </span>
                      <span className="text-xs text-slate-400">Created {formatDate(event.created_at.slice(0, 10))}</span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-[#10265C]">{event.title}</h3>
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">
                      <span className="inline-flex items-center gap-2"><CalendarDays size={15} />{formatDate(event.event_date)}</span>
                      {event.venue && <span className="inline-flex items-center gap-2"><MapPin size={15} />{event.venue}</span>}
                    </div>
                    {event.description && <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">{event.description}</p>}
                  </div>

                  <div className="flex flex-wrap gap-2 lg:justify-end">
                    <Link href={`/admin/events/${event.id}`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-[#10265C] transition hover:bg-slate-50">
                      <Users size={15} /> Attendance
                    </Link>
                    <Link href={`/admin/events/${event.id}/scan`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#10265C] px-3 text-sm font-semibold text-white transition hover:bg-[#193A7D]">
                      <QrCode size={15} /> Scan QR
                    </Link>
                    <form action={toggleEventCheckIn}>
                      <input type="hidden" name="event_id" value={event.id} />
                      <input type="hidden" name="is_open" value={event.is_open ? "false" : "true"} />
                      <button type="submit" className={`inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${event.is_open ? "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100" : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"}`}>
                        <Clock3 size={15} /> {event.is_open ? "Close check-in" : "Open check-in"}
                      </button>
                    </form>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
