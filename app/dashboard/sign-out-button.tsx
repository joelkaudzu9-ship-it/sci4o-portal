"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";

export default function SignOutButton() {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  async function signOut() {
    if (loading) return;
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;

      toast({
        kind: "success",
        title: "Signed out",
        description: "You have safely signed out of SCI4O Connect.",
      });
      router.replace("/login");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Please try again.";
      toast({
        kind: "error",
        title: "Could not sign out",
        description: message,
      });
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={loading}
      aria-busy={loading}
      aria-label="Sign out"
      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#e7ebf2] bg-white px-3 text-xs font-bold text-[#526176] shadow-[0_3px_12px_rgba(16,38,92,0.045)] transition active:scale-95 hover:border-[#f0cfd2] hover:bg-[#fff7f7] hover:text-[#b4232c] disabled:cursor-wait disabled:opacity-60 sm:px-4"
    >
      {loading ? (
        <LoaderCircle size={16} className="animate-spin" />
      ) : (
        <LogOut size={16} />
      )}
      <span className="max-[359px]:hidden">{loading ? "Signing out…" : "Sign out"}</span>
    </button>
  );
}
