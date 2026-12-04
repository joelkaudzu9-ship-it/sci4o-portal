"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarDays, CirclePlus, LoaderCircle, Pencil, RefreshCw, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";
import BackButton from "@/components/back-button";

type Term = { id: string; name: string; academic_year: string; starts_on: string; ends_on: string; membership_fee: number; payment_instructions: string | null; registration_open: boolean };
type FormState = Omit<Term, "id">;
const emptyForm: FormState = { name: "", academic_year: "", starts_on: "", ends_on: "", membership_fee: 0, payment_instructions: "", registration_open: false };

export default function AdminTermsPage() {
  const supabase = useMemo(() => createClient(), []);
  const { toast } = useToast();
  const [terms, setTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  const loadTerms = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("membership_terms").select("id, name, academic_year, starts_on, ends_on, membership_fee, payment_instructions, registration_open").order("starts_on", { ascending: false });
    if (error) toast({ kind: "error", title: "Could not load membership terms", description: error.message });
    else setTerms((data ?? []) as Term[]);
    setLoading(false);
  }, [supabase, toast]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load on mount
  useEffect(() => { void loadTerms(); }, [loadTerms]);

  function editTerm(term: Term) {
    setEditing(term.id);
    setForm({ name: term.name, academic_year: term.academic_year, starts_on: term.starts_on, ends_on: term.ends_on, membership_fee: Number(term.membership_fee), payment_instructions: term.payment_instructions ?? "", registration_open: term.registration_open });
  }

  function resetForm() { setEditing(null); setForm(emptyForm); }

  async function saveTerm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim() || !form.academic_year.trim() || !form.starts_on || !form.ends_on || form.membership_fee < 0) {
      toast({ kind: "error", title: "Check the form", description: "Complete the required fields and enter a valid fee." });
      return;
    }
    setSaving(true);
    const values = { ...form, name: form.name.trim(), academic_year: form.academic_year.trim(), payment_instructions: form.payment_instructions?.trim() || null };
    const result = editing
      ? await supabase.from("membership_terms").update(values).eq("id", editing)
      : await supabase.from("membership_terms").insert(values);
    if (result.error) toast({ kind: "error", title: "Membership term not saved", description: result.error.message });
    else { toast({ kind: "success", title: editing ? "Membership term updated" : "Membership term created" }); resetForm(); await loadTerms(); }
    setSaving(false);
  }

  async function toggleRegistration(term: Term) {
    const { error } = await supabase.from("membership_terms").update({ registration_open: !term.registration_open }).eq("id", term.id);
    if (error) toast({ kind: "error", title: "Registration status not changed", description: error.message });
    else { toast({ kind: "success", title: term.registration_open ? "Registration closed" : "Registration opened", description: term.name }); await loadTerms(); }
  }

  return <div className="admin-terms-page min-h-screen px-4 py-6 sm:px-6 lg:px-8"><div className="mx-auto max-w-6xl">
    <BackButton fallback="/admin" label="Administration" className="mb-6" />
    <div className="admin-page-heading mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-blue-700">Membership configuration</p><h1 className="text-2xl font-bold tracking-tight text-[#10265C] sm:text-3xl">Annual membership terms</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Set annual membership dates, fees and registration availability for members.</p></div><button onClick={() => void loadTerms()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600"><RefreshCw size={15}/> Refresh</button></div>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="space-y-3">{loading ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500"><LoaderCircle className="mx-auto mb-2 animate-spin"/>Loading membership terms…</div> : terms.length ? terms.map((term) => <article key={term.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-[#10265C]">{term.name}</h2><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${term.registration_open ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{term.registration_open ? "Registration open" : "Registration closed"}</span></div><p className="mt-1 text-sm text-slate-500">{term.academic_year} · {new Date(`${term.starts_on}T00:00:00`).toLocaleDateString("en-GB")} – {new Date(`${term.ends_on}T00:00:00`).toLocaleDateString("en-GB")}</p><p className="mt-3 text-sm font-semibold text-slate-700">MWK {Number(term.membership_fee).toLocaleString("en-US")}</p></div><div className="flex flex-wrap gap-2"><button onClick={() => void toggleRegistration(term)} className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600">{term.registration_open ? "Close registration" : "Open registration"}</button><button onClick={() => editTerm(term)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-50 px-3 text-xs font-semibold text-blue-800"><Pencil size={14}/> Edit</button></div></div></article>) : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-9 text-center"><CalendarDays className="mx-auto text-slate-400"/><h2 className="mt-3 font-semibold text-[#10265C]">No membership terms yet</h2><p className="mt-1 text-sm text-slate-500">Create an annual cycle using the form.</p></div>}</section>
      <form onSubmit={saveTerm} className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-800"><CirclePlus size={19}/></span><div><h2 className="font-semibold text-[#10265C]">{editing ? "Edit membership term" : "Create membership term"}</h2><p className="text-xs text-slate-400">Annual cycle details</p></div></div><div className="space-y-4">
        <label className="block text-xs font-semibold text-slate-600">Term name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Annual Membership 2027" className="mt-1.5 min-h-11 w-full border border-slate-200 px-3 text-sm"/></label>
        <label className="block text-xs font-semibold text-slate-600">Academic year<input required value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} placeholder="2027" className="mt-1.5 min-h-11 w-full border border-slate-200 px-3 text-sm"/></label>
        <div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold text-slate-600">Start date<input required type="date" value={form.starts_on} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} className="mt-1.5 min-h-11 w-full border border-slate-200 px-2 text-xs"/></label><label className="block text-xs font-semibold text-slate-600">End date<input required type="date" value={form.ends_on} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} className="mt-1.5 min-h-11 w-full border border-slate-200 px-2 text-xs"/></label></div>
        <label className="block text-xs font-semibold text-slate-600">Membership fee (MWK)<input required min="0" type="number" value={form.membership_fee} onChange={(e) => setForm({ ...form, membership_fee: Number(e.target.value) })} className="mt-1.5 min-h-11 w-full border border-slate-200 px-3 text-sm"/></label>
        <label className="block text-xs font-semibold text-slate-600">Payment instructions<textarea rows={3} value={form.payment_instructions ?? ""} onChange={(e) => setForm({ ...form, payment_instructions: e.target.value })} placeholder="Optional instructions for members" className="mt-1.5 w-full border border-slate-200 px-3 py-2 text-sm"/></label>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={form.registration_open} onChange={(e) => setForm({ ...form, registration_open: e.target.checked })} className="h-4 w-4"/> Open registration immediately</label>
        <div className="flex gap-2"><button type="submit" disabled={saving} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#10265C] px-4 text-sm font-semibold text-white disabled:opacity-60">{saving ? <LoaderCircle size={16} className="animate-spin"/> : <Save size={16}/>} {saving ? "Saving…" : editing ? "Save changes" : "Create term"}</button>{editing && <button type="button" onClick={resetForm} className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600">Cancel</button>}</div>
      </div></form>
    </div>
  </div></div>;
}
