
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Smartphone,
  Landmark,
  Pencil,
  Trash2,
  Power,
  LoaderCircle,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";
import { useConfirm } from "@/components/confirm-dialog";

type Provider = "TNM Mpamba" | "Airtel Money" | "National Bank";

type PaymentMethod = {
  id: string;
  provider: Provider;
  account_name: string;
  account_number: string;
  instructions: string | null;
  enabled: boolean;
  sort_order: number;
};

const providers: Provider[] = [
  "TNM Mpamba",
  "Airtel Money",
  "National Bank",
];

const emptyForm = {
  provider: "TNM Mpamba" as Provider,
  account_name: "",
  account_number: "",
  instructions: "",
  enabled: true,
};

export default function AdminPaymentMethodsPage() {
  const { toast } = useToast();
  const { confirm, dialog } = useConfirm();
  const supabase = useMemo(() => createClient(), []);

  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [, setError] = useState("");
  const [, setSuccess] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const loadMethods = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error: fetchError } = await supabase
      .from("payment_methods")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (fetchError) {
      setError(fetchError.message);
      toast({ kind: "error", title: "Could not load payment accounts", description: fetchError.message });
    } else {
      setMethods((data ?? []) as PaymentMethod[]);
    }

    setLoading(false);
  }, [supabase, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load on mount
    void loadMethods();
  }, [loadMethods]);

  function openNewForm() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function openEditForm(method: PaymentMethod) {
    setEditingId(method.id);
    setForm({
      provider: method.provider,
      account_name: method.account_name,
      account_number: method.account_number,
      instructions: method.instructions ?? "",
      enabled: method.enabled,
    });
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  async function saveMethod(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const values = {
        provider: form.provider,
        account_name: form.account_name.trim(),
        account_number: form.account_number.trim(),
        instructions: form.instructions.trim() || null,
        enabled: form.enabled,
      };

      if (!values.account_name || !values.account_number) {
        throw new Error("Enter both the account name and account number.");
      }

      if (editingId) {
        const { error: updateError } = await supabase
          .from("payment_methods")
          .update(values)
          .eq("id", editingId);

        if (updateError) throw updateError;

        setSuccess("Payment account updated.");
        toast({ kind: "success", title: "Account updated", description: "Payment account details have been saved." });
      } else {
        const { error: insertError } = await supabase
          .from("payment_methods")
          .insert({
            ...values,
            sort_order: methods.length,
          });

        if (insertError) throw insertError;

        setSuccess("Payment account added.");
        toast({ kind: "success", title: "Account added", description: "The new payment account is available." });
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      await loadMethods();
    } catch (err) {
      const message = err instanceof Error ? err.message : "The payment account could not be saved.";
      setError(message);
      toast({ kind: "error", title: "Could not save account", description: message });
    } finally {
      setSaving(false);
    }
  }

  async function toggleMethod(method: PaymentMethod) {
    setError("");
    setSuccess("");

    const { error: updateError } = await supabase
      .from("payment_methods")
      .update({ enabled: !method.enabled })
      .eq("id", method.id);

    if (updateError) {
      setError(updateError.message);
      toast({ kind: "error", title: "Account status not changed", description: updateError.message });
      return;
    }

    setSuccess(
      method.enabled
        ? "Payment account disabled."
        : "Payment account enabled."
    );
    toast({ kind: "success", title: method.enabled ? "Account disabled" : "Account enabled" });

    await loadMethods();
  }

  async function deleteMethod(method: PaymentMethod) {
    const confirmed = await confirm({
      title: `Remove the ${method.provider} account?`,
      description: `${method.account_number} will be deleted and members will no longer see it. This cannot be undone.`,
      confirmLabel: "Remove account",
      tone: "danger",
    });

    if (!confirmed) return;

    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("payment_methods")
      .delete()
      .eq("id", method.id);

    if (deleteError) {
      setError(deleteError.message);
      toast({ kind: "error", title: "Could not remove account", description: deleteError.message });
      return;
    }

    setSuccess("Payment account removed.");
    toast({ kind: "success", title: "Account removed", description: "The payment account has been deleted." });
    await loadMethods();
  }

  function iconFor(provider: Provider) {
    return provider === "National Bank" ? Landmark : Smartphone;
  }

  const enabledCount = methods.filter((method) => method.enabled).length;

  return (
    <div>
      {dialog}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#1769E8]">
            Configuration
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#10265C] sm:text-3xl">
            Payment accounts
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
            Manage the official SCI4O accounts members use to pay their annual
            membership fees.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#10265C] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#183b83]"
        >
          <Plus className="h-4 w-4" />
          Add payment account
        </button>
      </div>

      <div className="mb-7 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Configured accounts
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-[#10265C]">
            {methods.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Currently enabled
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-green-700">
            {enabledCount}
          </p>
        </div>
      </div>

      {showForm && (
        <section className="mb-7 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm sm:p-7">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-[#10265C]">
                {editingId ? "Edit payment account" : "Add payment account"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                These details will be visible to members during payment.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close form"
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={saveMethod} className="space-y-5">
            <div>
              <label
                htmlFor="provider"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Payment provider
              </label>
              <select
                id="provider"
                value={form.provider}
                onChange={(event) =>
                  setForm({
                    ...form,
                    provider: event.target.value as Provider,
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#1769E8] focus:ring-2 focus:ring-blue-100"
              >
                {providers.map((provider) => (
                  <option key={provider} value={provider}>
                    {provider}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="account-name"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Account name
                </label>
                <input
                  id="account-name"
                  required
                  maxLength={120}
                  value={form.account_name}
                  onChange={(event) =>
                    setForm({ ...form, account_name: event.target.value })
                  }
                  placeholder="Name registered to the account"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#1769E8] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="account-number"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Account number
                </label>
                <input
                  id="account-number"
                  required
                  maxLength={60}
                  value={form.account_number}
                  onChange={(event) =>
                    setForm({ ...form, account_number: event.target.value })
                  }
                  placeholder="Phone number or bank account"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#1769E8] focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="instructions"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Payment instructions
                <span className="ml-2 font-normal text-slate-400">
                  Optional
                </span>
              </label>
              <textarea
                id="instructions"
                rows={3}
                maxLength={1000}
                value={form.instructions}
                onChange={(event) =>
                  setForm({ ...form, instructions: event.target.value })
                }
                placeholder="e.g. Use your full name as the payment description."
                className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-[#1769E8] focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <label className="flex items-center gap-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(event) =>
                  setForm({ ...form, enabled: event.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 accent-[#10265C]"
              />
              Make this account available to members
            </label>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#10265C] px-5 py-3 text-sm font-semibold text-white hover:bg-[#183b83] disabled:opacity-60"
              >
                {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
                {editingId ? "Save changes" : "Add account"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-[#10265C]">
            Configured accounts
          </h2>
          <span className="text-xs text-slate-400">
            {methods.length} total
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
            <LoaderCircle className="mr-2 h-5 w-5 animate-spin" />
            Loading payment accounts...
          </div>
        ) : methods.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <Landmark className="mx-auto mb-4 h-8 w-8 text-slate-300" />
            <h3 className="font-semibold text-[#10265C]">
              No payment accounts configured
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              Add the official TNM Mpamba, Airtel Money or National Bank
              accounts so members can submit their annual payments.
            </p>
            <button
              type="button"
              onClick={openNewForm}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#10265C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183b83]"
            >
              <Plus className="h-4 w-4" />
              Add first account
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {methods.map((method) => {
              const Icon = iconFor(method.provider);

              return (
                <article
                  key={method.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-start gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#10265C]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-[#10265C]">
                            {method.provider}
                          </h3>
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              method.enabled
                                ? "bg-green-50 text-green-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {method.enabled ? "Enabled" : "Disabled"}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">
                          {method.account_name}
                        </p>
                        <p className="mt-1 break-all font-mono text-sm text-slate-800">
                          {method.account_number}
                        </p>
                        {method.instructions && (
                          <p className="mt-2 whitespace-pre-line text-xs leading-5 text-slate-500">
                            {method.instructions}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 sm:justify-end">
                      <button
                        type="button"
                        onClick={() => void toggleMethod(method)}
                        title={method.enabled ? "Disable account" : "Enable account"}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {method.enabled ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(method)}
                        aria-label={`Edit ${method.provider} account`}
                        className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-[#10265C]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteMethod(method)}
                        aria-label={`Delete ${method.provider} account`}
                        className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
