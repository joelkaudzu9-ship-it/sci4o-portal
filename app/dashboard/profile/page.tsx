"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  CircleUserRound,
  LoaderCircle,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";
import BackButton from "@/components/back-button";
import IdentityLockNotice, {
  IdentityLockedBanner,
} from "@/components/identity-lock-notice";
import RouteLoading from "@/components/route-loading";
import Image from "next/image";
import ProfilePhotoUpload from "./profile-photo-upload";

type Profile = {
  id: string;
  full_name: string;
  student_number: string;
  programme: string;
  academic_year: string;
  phone: string | null;
  avatar_path: string | null;
};

const programmes = [
  "Bachelor of Dental Surgery",
  "Bachelor of Medicine and Bachelor of Surgery",
  "Bachelor of Pharmacy",
  "Bachelor of Science in Medical Laboratory Sciences",
  "Bachelor of Science in Physiotherapy",
  "Bachelor of Science in Biomedical Sciences",
  "Bachelor of Science in Public Health",
  "Other",
];

// 16px on mobile stops iOS from zooming the page when a field is focused.
const fieldClass =
  "min-h-[48px] w-full rounded-lg border border-[#DCE2EA] bg-white px-4 py-3 text-base text-[#17243B] outline-none transition placeholder:text-[#A0ACBD] focus:border-[#5273A5] focus:ring-3 focus:ring-[#5273A5]/10 sm:text-sm";

const lockedFieldClass =
  "cursor-not-allowed border-[#E5EAF0] bg-[#F5F7FA] text-[#6B7A90] opacity-100";

function Field({
  id,
  label,
  hint,
  className = "",
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-[#34445C]"
      >
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-[#8491A5]">{hint}</p>}
    </div>
  );
}

export default function ProfilePage() {
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [programme, setProgramme] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [supabase] = useState(() => createClient());

  // Real lock status from the database (active membership whose term has not
  // ended). The database trigger is the actual enforcement; this only mirrors
  // it so members see the lock instead of hitting an error.
  const [lock, setLock] = useState<{
    status: "checking" | "locked" | "open";
    until?: string;
  }>({ status: "checking" });
  const locked = lock.status === "locked";

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        window.location.href = "/login";
        return;
      }

      const { data, error: profileError } = await supabase
        .from("profiles")
        .select(
          "id, full_name, student_number, programme, academic_year, phone, avatar_path"
        )
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      if (profileError || !data) {
        setError(
          profileError?.message ||
            "Your profile could not be found. Please contact the SCI4O administration team."
        );
        setLoading(false);
        return;
      }

      setProfile(data);
      setFullName(data.full_name || "");
      setProgramme(data.programme || "");
      setAcademicYear(data.academic_year || "");
      setPhone(data.phone || "");

      setLoading(false);
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [supabase]);

  useEffect(() => {
    const userId = profile?.id;
    if (!userId) return;
    let active = true;

    async function checkLock() {
      try {
        const { data: member, error: memberError } = await supabase
          .from("members")
          .select("id")
          .eq("user_id", userId)
          .maybeSingle();
        if (memberError) throw memberError;
        if (!member) {
          if (active) setLock({ status: "open" });
          return;
        }

        const { data: memberships, error: membershipError } = await supabase
          .from("memberships")
          .select("term_id")
          .eq("member_id", member.id)
          .eq("status", "active");
        if (membershipError) throw membershipError;

        const termIds = [
          ...new Set(
            (memberships ?? [])
              .map((item) => item.term_id)
              .filter((id): id is string => Boolean(id))
          ),
        ];
        if (termIds.length === 0) {
          if (active) setLock({ status: "open" });
          return;
        }

        const { data: terms, error: termsError } = await supabase
          .from("membership_terms")
          .select("ends_on")
          .in("id", termIds);
        if (termsError) throw termsError;

        const today = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Africa/Blantyre",
        }).format(new Date());
        const running = (terms ?? [])
          .map((term) => term.ends_on as string)
          .filter((end) => end && end >= today)
          .sort();

        if (!active) return;
        setLock(
          running.length
            ? { status: "locked", until: running[running.length - 1] }
            : { status: "open" }
        );
      } catch (err) {
        // If the lookup fails, leave fields editable: the database still
        // refuses prohibited changes and the save handler explains why.
        console.error("Identity lock check failed:", err);
        if (active) setLock({ status: "open" });
      }
    }

    checkLock();
    return () => {
      active = false;
    };
  }, [profile?.id, supabase]);

  useEffect(() => {
    let active = true;

    async function loadPhoto() {
      if (!profile?.avatar_path) {
        setPhotoUrl(null);
        return;
      }

      const { data, error: photoError } = await supabase.storage
        .from("member-photos")
        .createSignedUrl(profile.avatar_path, 3600);

      if (!active) return;

      if (photoError) {
        console.error("Profile photo loading failed:", photoError);
        setPhotoUrl(null);
        return;
      }

      setPhotoUrl(data.signedUrl);
    }

    loadPhoto();

    return () => {
      active = false;
    };
  }, [profile?.avatar_path, supabase]);

  // True when the form differs from what is saved.
  const isDirty = profile
    ? (!locked &&
        (fullName.trim() !== profile.full_name ||
          programme !== profile.programme ||
          academicYear !== profile.academic_year)) ||
      phone.trim() !== (profile.phone || "")
    : false;

  // Warn before closing the tab or refreshing with unsaved edits.
  useEffect(() => {
    if (!isDirty) return;

    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  function touch() {
    setError("");
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!profile || !isDirty) return;

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();

    if (!locked && (!cleanName || !programme || !academicYear)) {
      toast({
        kind: "error",
        title: "Missing information",
        description: "Complete all required fields before saving.",
      });
      return;
    }

    setSaving(true);
    setError("");

    try {
      const { data, error: updateError } = await supabase
        .from("profiles")
        .update(
          locked
            ? { phone: cleanPhone || null }
            : {
                full_name: cleanName,
                programme,
                academic_year: academicYear,
                phone: cleanPhone || null,
              }
        )
        .eq("id", profile.id)
        .select(
          "id, full_name, student_number, programme, academic_year, phone, avatar_path"
        )
        .single();

      if (updateError) throw updateError;

      setProfile(data);
      setFullName(data.full_name);
      setProgramme(data.programme);
      setAcademicYear(data.academic_year);
      setPhone(data.phone || "");
      toast({
        kind: "success",
        title: "Profile updated",
        description: "Your changes have been saved.",
      });
    } catch (err) {
      const raw =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "";
      const looksLocked = /locked|identity|active (membership|term)/i.test(raw);

      if (looksLocked) {
        // The database refused an identity change: re-sync the lock banner.
        setLock((current) =>
          current.status === "locked" ? current : { status: "locked" }
        );
      }

      toast({
        kind: "error",
        title: looksLocked ? "Details are locked" : "Profile not saved",
        description: looksLocked
          ? "Your identity details are fixed for this membership year. Contact an administrator to correct a mistake."
          : raw || "We could not save your profile. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <RouteLoading label="Loading your profile…" layout="form" />;
  }

  if (!profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-5">
        <div className="w-full max-w-md rounded-xl border border-[#E5EAF0] bg-white p-7 shadow-sm">
          <ShieldCheck className="mb-4 text-[#D92735]" size={28} />
          <h1 className="text-lg font-bold text-[#10265C]">
            Profile unavailable
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">{error}</p>
          <Link
            href="/dashboard"
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#2458A6]"
          >
            <ArrowLeft size={16} />
            Return to dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_rgba(222,232,248,0.72),_transparent_48%),linear-gradient(180deg,#F7F9FC_0%,#F2F5FA_100%)] text-[#17243B]">
      <header className="sticky top-0 z-50 w-full border-b border-white/60 bg-white/90 shadow-[0_8px_30px_rgba(16,38,92,0.07)] backdrop-blur-xl">
        <div className="mx-auto flex min-h-[78px] w-full max-w-7xl items-center justify-between gap-4 px-4 sm:min-h-[88px] sm:px-7 lg:px-10">
          <Link href="/" className="group flex min-w-0 items-center gap-3.5" aria-label="SCI4O Connect home">
            <span className="flex h-[54px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E8EDF5] bg-white shadow-sm sm:h-[62px] sm:w-[78px]">
              <Image src="/sci4o-logo.png" alt="SCI4O" width={104} height={70} priority className="h-full w-full object-contain p-1" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[16px] font-extrabold tracking-[-0.035em] text-[#10265C] sm:text-[18px]">SCI4O <span className="font-medium text-[#718096]">Connect</span></span>
              <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-[0.17em] text-[#8491A5] sm:text-[10px]">KUHeS Science for All</span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#DDEBE1] bg-[#F1F8F3] px-3 py-1.5 text-[11px] font-semibold text-[#287344] md:inline-flex">
              <ShieldCheck size={14} /> Secure member area
            </span>
            <BackButton fallback="/dashboard" label="Dashboard" />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-7 sm:py-10 lg:px-10">
        <div className="mb-7 flex flex-col gap-3 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#D92735] sm:text-[11px]">ACCOUNT SETTINGS</p>
            <h1 className="text-[30px] font-extrabold tracking-[-0.045em] text-[#10265C] sm:text-[38px]">My profile</h1>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-[#64748B] sm:text-[15px]">Manage the personal and academic details connected to your SCI4O membership.</p>
          </div>
          <div className="hidden rounded-2xl border border-white/80 bg-white/75 px-4 py-3 shadow-[0_8px_24px_rgba(16,38,92,0.05)] backdrop-blur sm:block">
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#8A96A9]">Member profile</p>
            <p className="mt-1 text-xs font-semibold text-[#10265C]">Keep your details up to date</p>
          </div>
        </div>

        {/*
          Mobile order: identity card, photo + form, protected-info note.
          Desktop: identity + note stack in the left column, form on the right.
        */}
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-[280px_1fr] lg:grid-rows-[auto_1fr] lg:items-start">
          {/* IDENTITY CARD */}
          <aside className="rounded-2xl border border-white/90 bg-white/90 p-4 shadow-[0_14px_40px_rgba(16,38,92,0.06)] backdrop-blur sm:p-6 lg:col-start-1 lg:row-start-1">
            <div className="flex items-center gap-4 lg:flex-col lg:items-start lg:gap-0">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E5EAF0] bg-[#EDF2FA] text-[#10265C] lg:mb-5 lg:h-24 lg:w-24">
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoUrl}
                    alt={`${profile.full_name} profile`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserRound size={30} strokeWidth={1.5} />
                )}
              </div>

              <div className="min-w-0">
                <h2 className="break-words text-base font-bold text-[#10265C] sm:text-lg">
                  {profile.full_name}
                </h2>
                <p className="mt-0.5 text-sm text-[#718096]">
                  {profile.student_number}
                </p>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EC] px-2.5 py-1 text-xs font-semibold text-[#1F7A3E]">
                  <CheckCircle2 size={14} />
                  Registered account
                </div>
              </div>
            </div>
          </aside>

          {/* PHOTO + FORM */}
          <div className="space-y-4 sm:space-y-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <ProfilePhotoUpload
              userId={profile.id}
              initialPath={profile.avatar_path}
              locked={locked}
            />

            <section className="rounded-2xl border border-white/90 bg-white/95 p-5 shadow-[0_14px_40px_rgba(16,38,92,0.06)] backdrop-blur sm:p-8">
              <div className="mb-6 flex items-center gap-3 border-b border-[#EEF1F5] pb-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EDF2FA] text-[#10265C]">
                  <CircleUserRound size={21} />
                </div>
                <div>
                  <h2 className="font-bold text-[#10265C]">
                    Personal information
                  </h2>
                  <p className="text-xs text-[#8491A5]">
                    Fields marked with * are required.
                  </p>
                </div>
              </div>

              {lock.status === "locked" ? (
                <IdentityLockedBanner until={lock.until} className="mb-5" />
              ) : lock.status === "open" ? (
                <IdentityLockNotice className="mb-5" />
              ) : null}

              <form onSubmit={handleSave} noValidate={false}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field
                    id="full-name"
                    label="Full name *"
                    hint={locked ? "Locked for this membership year." : undefined}
                  >
                    <input
                      id="full-name"
                      required
                      disabled={locked}
                      aria-disabled={locked}
                      value={fullName}
                      onChange={(event) => {
                        setFullName(event.target.value);
                        touch();
                      }}
                      placeholder="Enter your full name"
                      autoComplete="name"
                      className={`${fieldClass} ${locked ? lockedFieldClass : ""}`}
                    />
                  </Field>

                  <Field
                    id="student-number"
                    label="Student number"
                    hint={locked ? "Locked for this membership year." : "Contact an administrator to correct this."}
                  >
                    <input
                      id="student-number"
                      value={profile.student_number}
                      readOnly
                      aria-readonly="true"
                      className={`${fieldClass} cursor-not-allowed border-[#E5EAF0] bg-[#F5F7FA] text-[#8491A5]`}
                    />
                  </Field>

                  <Field
                    id="programme"
                    label="Programme *"
                    className="sm:col-span-2"
                    hint={locked ? "Locked for this membership year." : undefined}
                  >
                    <select
                      id="programme"
                      required
                      disabled={locked}
                      value={programme}
                      onChange={(event) => {
                        setProgramme(event.target.value);
                        touch();
                      }}
                      className={`${fieldClass} ${locked ? lockedFieldClass : ""}`}
                    >
                      <option value="">Select your programme</option>
                      {programmes.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                      {programme && !programmes.includes(programme) && (
                        <option value={programme}>{programme}</option>
                      )}
                    </select>
                  </Field>

                  <Field
                    id="academic-year"
                    label="Academic year *"
                    hint={locked ? "Locked for this membership year." : undefined}
                  >
                    <select
                      id="academic-year"
                      required
                      disabled={locked}
                      value={academicYear}
                      onChange={(event) => {
                        setAcademicYear(event.target.value);
                        touch();
                      }}
                      className={`${fieldClass} ${locked ? lockedFieldClass : ""}`}
                    >
                      <option value="">Select your academic year</option>
                      {Array.from({ length: 7 }, (_, index) => (
                        <option key={index + 1} value={`Year ${index + 1}`}>
                          Year {index + 1}
                        </option>
                      ))}
                      {academicYear && !/^Year [1-7]$/.test(academicYear) && (
                        <option value={academicYear}>{academicYear}</option>
                      )}
                    </select>
                  </Field>

                  <Field id="phone" label="Phone number">
                    <input
                      id="phone"
                      type="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(event) => {
                        setPhone(event.target.value);
                        touch();
                      }}
                      placeholder="e.g. 0991234567"
                      autoComplete="tel"
                      className={fieldClass}
                    />
                  </Field>
                </div>



                {/* Sticks to the bottom of the screen on mobile so Save is always reachable */}
                <div className="sticky bottom-0 z-10 -mx-5 -mb-5 mt-6 flex items-center justify-between gap-3 rounded-b-xl border-t border-[#EEF1F5] bg-white/95 px-5 py-4 backdrop-blur sm:static sm:mx-0 sm:mb-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-6">
                  <p
                    className={`text-xs ${
                      isDirty ? "font-medium text-[#8A5A00]" : "text-[#8491A5]"
                    }`}
                  >
                    {isDirty ? "You have unsaved changes." : "All changes saved."}
                  </p>

                  <button
                    type="submit"
                    disabled={saving || !isDirty}
                    className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#10265C] px-5 text-sm font-semibold text-white transition hover:bg-[#193A7D] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? (
                      <LoaderCircle size={17} className="animate-spin" />
                    ) : (
                      <Save size={17} />
                    )}
                    {saving ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* PROTECTED INFO NOTE */}
          <div className="rounded-2xl border border-white/90 bg-white/85 p-4 shadow-[0_10px_30px_rgba(16,38,92,0.04)] backdrop-blur sm:p-5 lg:col-start-1 lg:row-start-2">
            <div className="flex items-start gap-3">
              <ShieldCheck
                className="mt-0.5 shrink-0 text-[#5273A5]"
                size={19}
              />
              <div>
                <h3 className="text-sm font-semibold text-[#10265C]">
                  Protected information
                </h3>
                <p className="mt-1 text-xs leading-5 text-[#718096]">
                  Your name, student number, programme, academic year and
                  profile photo stay fixed for your membership year. Contact
                  an administrator if something needs correcting.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
