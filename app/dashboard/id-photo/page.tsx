"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ImagePlus,
  LoaderCircle,
  ShieldCheck,
  Upload,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import BackButton from "@/components/back-button";
import Sci4OLoader from "@/components/sci4o-loader";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

type ActiveMembership = { id: string };

export default function IdPhotoPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [membership, setMembership] = useState<ActiveMembership | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function loadEligibility() {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
          window.location.replace("/login");
          return;
        }

        const { data: member, error: memberError } = await supabase
          .from("members")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();
        if (memberError) throw memberError;
        if (!member) {
          if (active) setNotice("Your membership application has not been approved yet. The ID photo step becomes available after payment approval.");
          return;
        }

        const { data: activeMembership, error: membershipError } = await supabase
          .from("memberships")
          .select("id, created_at")
          .eq("member_id", member.id)
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (membershipError) throw membershipError;
        if (!activeMembership) {
          if (active) setNotice("Your membership must be approved before you can submit an ID photograph.");
          return;
        }

        const { data: card, error: cardError } = await supabase
          .from("membership_cards")
          .select("id, avatar_snapshot_path")
          .eq("membership_id", activeMembership.id)
          .is("revoked_at", null)
          .order("issued_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (cardError) throw cardError;

        if (card?.avatar_snapshot_path) {
          router.replace("/dashboard/card");
          return;
        }

        if (active) setMembership({ id: activeMembership.id });
      } catch (err) {
        console.error("ID photo eligibility check failed:", err);
        if (active) setError(err instanceof Error ? err.message : "We could not check your membership status.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadEligibility();
    return () => { active = false; };
  }, [router, supabase]);

  // Derive the preview URL from the selected file and release it when it changes.
  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function chooseFile(next: File | undefined) {
    setError("");
    setFile(null);
    if (!next) return;
    if (!ALLOWED_TYPES.includes(next.type)) {
      setError("Choose a JPG, PNG or WEBP image.");
      return;
    }
    if (next.size > MAX_FILE_SIZE) {
      setError("Your photo must be 5 MB or smaller.");
      return;
    }
    setFile(next);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function issueCard() {
    if (!file || !membership) return;
    setBusy(true);
    setError("");

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Please sign in again.");

      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const photoPath = `${user.id}/${membership.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("member-card-snapshots")
        .upload(photoPath, file, {
          cacheControl: "31536000",
          contentType: file.type,
          upsert: false,
        });
      if (uploadError) throw uploadError;

      const { data, error: issueError } = await supabase.rpc("issue_sci4o_membership_card", {
        p_membership_id: membership.id,
        p_photo_path: photoPath,
      });
      if (issueError) throw issueError;

      const result = data as { success?: boolean; message?: string } | null;
      if (!result?.success) throw new Error(result?.message || "Your membership card could not be issued.");

      router.replace("/dashboard/card");
      router.refresh();
    } catch (err) {
      console.error("ID photo submission failed:", err);
      setError(err instanceof Error ? err.message : "We could not issue your card. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="page-loading"><Sci4OLoader label="Checking your membership…" /></main>;
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,rgba(215,226,245,0.72),transparent_34%),linear-gradient(180deg,#f8faff_0%,#f1f4f9_100%)] px-4 py-6 text-[#17243B] sm:px-8 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-[#526176] hover:text-[#10265C]"><ArrowLeft size={17} /> Dashboard</Link>
          <BackButton fallback="/dashboard" label="Back" />
        </div>

        <section className="overflow-hidden rounded-[28px] border border-white bg-white shadow-[0_18px_55px_rgba(16,38,92,0.08)]">
          <div className="bg-[#10265C] px-6 py-7 text-white sm:px-9 sm:py-9">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10"><Camera size={24} /></div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/65">MEMBERSHIP CARD SETUP</p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">Upload your ID photo</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">Your membership is active. Choose the photograph you want printed on your digital SCI4O membership ID.</p>
          </div>

          <div className="space-y-6 p-6 sm:p-9">
            {notice ? (
              <div className="rounded-2xl border border-[#E5EAF0] bg-[#F7F9FC] p-5 text-sm leading-6 text-[#526176]">{notice}</div>
            ) : membership ? (
              <>
                <div className="flex items-start gap-3 rounded-xl border border-[#DDEBE1] bg-[#F1F8F3] p-4 text-sm leading-6 text-[#28633C]">
                  <ShieldCheck className="mt-0.5 shrink-0" size={19} />
                  <p>Your payment has been approved. Your membership is active; your card will be created after you confirm this photograph.</p>
                </div>

                <div className="grid gap-5 sm:grid-cols-[1fr_220px] sm:items-center">
                  <div>
                    <h2 className="font-bold text-[#10265C]">Choose your preferred photograph</h2>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-[#64748B]">
                      <li>• Use a clear, recent head-and-shoulders photo.</li>
                      <li>• Face the camera with your face fully visible.</li>
                      <li>• JPG, PNG or WEBP; maximum 5 MB.</li>
                      <li>• This photo is used for your membership ID, not your portal profile.</li>
                    </ul>
                  </div>
                  <div className="flex min-h-[220px] items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#C9D4E3] bg-[#F7F9FC]">
                    {previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={previewUrl} alt="ID photo preview" className="h-[220px] w-full object-cover" />
                    ) : (
                      <div className="px-5 text-center text-[#8A96A9]"><ImagePlus className="mx-auto mb-2" size={34} /><p className="text-xs font-semibold">Photo preview</p></div>
                    )}
                  </div>
                </div>

                <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => chooseFile(event.target.files?.[0])} />
                <div className="flex flex-col gap-3 sm:flex-row">
                  <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[#DCE3ED] bg-white px-5 py-3 text-sm font-bold text-[#10265C] transition hover:bg-[#F7F9FC] disabled:opacity-60"><Upload size={17} /> {file ? "Choose a different photo" : "Choose photo"}</button>
                  <button type="button" onClick={issueCard} disabled={!file || busy} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#D92735] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(217,39,53,0.2)] transition hover:bg-[#bd202d] disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircle className="animate-spin" size={18} /> : <CheckCircle2 size={18} />} {busy ? "Issuing your ID…" : "Confirm photo & issue my ID"}</button>
                </div>
                {file && <p className="text-xs text-[#64748B]">Selected: <span className="font-semibold text-[#34445C]">{file.name}</span> · {(file.size / (1024 * 1024)).toFixed(2)} MB</p>}
              </>
            ) : null}

            {error && <p role="alert" className="rounded-xl border border-[#F2CACA] bg-[#FFF5F5] p-3 text-sm text-[#A52A2A]">{error}</p>}
            <div className="border-t border-[#EEF1F5] pt-5 text-xs leading-5 text-[#8491A5]">After issuance, this photograph is saved as part of your card record. Changing your ordinary portal profile will not change the photograph on an already-issued card.</div>
          </div>
        </section>
      </div>
    </main>
  );
}
