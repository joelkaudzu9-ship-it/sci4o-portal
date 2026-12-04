import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { CalendarDays, Clock3, CreditCard, History, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import BackButton from "@/components/back-button";

export const metadata = { title: "Membership history | SCI4O Connect" };

function dateLabel(value: string | null | undefined) {
  if (!value) return "Not set";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default async function MembershipHistoryPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: member, error: memberError } = await supabase.from("members").select("id, member_number").eq("user_id", user.id).maybeSingle();
  if (memberError) throw new Error("Your membership record could not be loaded.");

  const { data: memberships, error } = member?.id
    ? await supabase.from("memberships").select("id, status, term_id, created_at").eq("member_id", member.id).order("created_at", { ascending: false })
    : { data: [], error: null };
  if (error) throw new Error("Your membership history could not be loaded.");

  const termIds = [...new Set((memberships ?? []).map((item) => item.term_id).filter((id): id is string => Boolean(id)))];
  const { data: terms } = termIds.length
    ? await supabase.from("membership_terms").select("id, name, academic_year, starts_on, ends_on, membership_fee").in("id", termIds)
    : { data: [] };
  const termMap = new Map((terms ?? []).map((term) => [term.id, term]));

  return (
    <main className="min-h-screen bg-[#F5F7FA] px-4 py-6 text-[#17243B] sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <BackButton fallback="/dashboard" label="Back to dashboard" className="mb-7" />
        <div className="mb-7">
          <p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-[#2458A6]">Your records</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#10265C] sm:text-3xl">Membership history</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">A record of your annual KUHeS Science for All membership periods.</p>
        </div>
        <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Permanent member ID</p><p className="mt-1 text-xl font-bold text-[#10265C]">{member?.member_number || "Not yet issued"}</p></div>
            <span className="inline-flex items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800"><History size={15}/> {memberships?.length ?? 0} record{memberships?.length === 1 ? "" : "s"}</span>
          </div>
        </section>
        {!memberships?.length ? (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-sm">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><CalendarDays size={22}/></div>
            <h2 className="mt-4 font-semibold text-[#10265C]">No membership history yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">When you apply for an annual membership, your membership periods and their status will appear here.</p>
            <Link href="/dashboard/payments" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#10265C] px-4 text-sm font-semibold text-white">View membership options</Link>
          </section>
        ) : (
          <div className="space-y-3">
            {memberships.map((membership) => {
              const term = termMap.get(membership.term_id);
              const status = membership.status || "unknown";
              const tone = status === "active" ? "bg-emerald-50 text-emerald-700" : status === "pending" ? "bg-amber-50 text-amber-700" : status === "expired" || status === "suspended" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600";
              return <article key={membership.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-[#10265C]">{term?.name || "Annual membership"}</h2><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${tone}`}>{status}</span></div><p className="mt-1 text-sm text-slate-500">{term?.academic_year || "Academic year not specified"}</p></div>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-slate-500 sm:text-right"><span className="inline-flex items-center gap-1.5 sm:justify-end"><CalendarDays size={14}/> {dateLabel(term?.starts_on)} – {dateLabel(term?.ends_on)}</span><span className="inline-flex items-center gap-1.5 sm:justify-end"><Clock3 size={14}/> Applied {dateLabel(membership.created_at?.slice(0,10))}</span></div>
                </div>
                {term?.membership_fee != null && <p className="mt-4 inline-flex items-center gap-2 border-t border-slate-100 pt-3 text-sm font-semibold text-slate-700"><CreditCard size={15}/> MWK {Number(term.membership_fee).toLocaleString("en-US")}</p>}
              </article>;
            })}
          </div>
        )}
        <p className="mt-6 flex items-start gap-2 text-xs leading-5 text-slate-400"><ShieldCheck size={15} className="mt-0.5 shrink-0"/> Membership information is retrieved from your SCI4O account records.</p>
      </div>
    </main>
  );
}
