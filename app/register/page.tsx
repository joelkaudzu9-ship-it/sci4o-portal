
"use client";

import { FormEvent, KeyboardEvent as ReactKeyboardEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronDown, LoaderCircle, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";
import IdentityLockNotice from "@/components/identity-lock-notice";
import "./register-premium.css";

const programmes = [
  "Bachelor of Dental Surgery",
  "Bachelor of Medicine and Bachelor of Surgery",
  "Bachelor of Science in General Surgery",
  "Bachelor of Science in Internal Medicine",
  "Bachelor of Science in Paediatrics and Child Health",
  "Bachelor of Science in Obstetrics and Gynaecology",
  "Bachelor of Science in Trauma and Orthopaedics",
  "Bachelor of Science in Anaesthesia and Intensive Care",
  "Bachelor of Science in Palliative Care",
  "Bachelor of Medical Laboratory Sciences",
  "Bachelor of Pharmacy",
  "Bachelor of Physiotherapy",
  "Bachelor of Science in Biomedical Sciences",
  "Bachelor of Occupational Therapy",
  "Bachelor of Science in Adult Health Nursing",
  "Bachelor of Science in Child Health Nursing",
  "Bachelor of Science in Community Health Nursing",
  "Bachelor of Science in Mental Health and Psychiatric Nursing",
  "Bachelor of Science in Nursing and Midwifery",
  "Bachelor of Science in Nursing and Midwifery Education",
  "Bachelor of Science in Emergency and Critical Care Nursing",
  "Bachelor of Science in Midwifery",
  "Bachelor of Science in Neonatal Nursing",
  "Bachelor of Science in Nutrition and Dietetics",
  "Bachelor of Science in Health Management",
  "Bachelor of Health Services Management",
];

const standardAcademicYears = [
  "Foundation Year",
  "First Year",
  "Second Year",
  "Third Year",
  "Fourth Year",
];

const extendedAcademicYears = [
  ...standardAcademicYears,
  "Fifth Year",
];

const sixYearProgrammes = [
  "Bachelor of Dental Surgery",
  "Bachelor of Medicine and Bachelor of Surgery",
];

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    studentNumber: "",
    programme: "",
    academicYear: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const academicYears = sixYearProgrammes.includes(form.programme)
    ? extendedAcademicYears
    : standardAcademicYears;

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === "programme" ? { academicYear: "" } : {}),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (form.password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    if (!programmes.includes(form.programme)) {
      setError("Please select a valid programme.");
      return;
    }

    if (!academicYears.includes(form.academicYear)) {
      setError("Please select a valid academic year for your programme.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          data: {
            full_name: form.fullName.trim(),
            student_number: form.studentNumber.trim(),
            programme: form.programme,
            academic_year: form.academicYear,
            phone: form.phone.trim(),
          },
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      if (data.session) {
        router.replace("/dashboard");
        router.refresh();
        return;
      }

      setSuccess(true);
      toast({
        kind: "success",
        title: "Registration received",
        description: "Check your email to verify your account.",
      });
    } catch (err) {
      const authError = err as { message?: string; code?: string; status?: number };
      const rawMessage = typeof authError?.message === "string" ? authError.message : "";
      const normalizedMessage = rawMessage.toLowerCase();
      const isDuplicateStudentNumber =
        authError?.code === "23505" ||
        normalizedMessage.includes("profiles_student_number_key") ||
        normalizedMessage.includes("student_number") ||
        normalizedMessage.includes("duplicate key");
      const isGenericDatabaseSignupError =
        normalizedMessage.includes("database error saving new user");

      let message: string;
      if (isDuplicateStudentNumber) {
        message =
          "This student number is already associated with an SCI4O account. Please sign in to your existing account. If you believe this is a mistake, contact the SCI4O team for help.";
      } else if (isGenericDatabaseSignupError) {
        message =
          "We couldn't complete your registration. An account may already be registered with these details. Please try signing in first. If this is your first registration, contact the SCI4O team so we can help.";
      } else if (normalizedMessage.includes("already registered") || normalizedMessage.includes("already been registered") || normalizedMessage.includes("user already registered")) {
        message =
          "An account with this email address already exists. Please sign in instead, or contact the SCI4O team if you need help accessing it.";
      } else {
        message =
          "We couldn't complete your registration right now. Please check your details and try again. If the problem continues, contact the SCI4O team for assistance.";
      }

      setError(message);
      toast({
        kind: "error",
        title: "Registration needs attention",
        description: message,
      });
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <main className="auth-page">
        <div className="auth-shell">
          <Link href="/" className="auth-brand">
            <Image
              src="/sci4o-logo.png"
              alt="SCI4O logo"
              width={44}
              height={44}
              priority
            />
            <span>
              <strong>
                SCI4O <em>Connect</em>
              </strong>
              <small>KUHeS Science for All</small>
            </span>
          </Link>

          <section className="auth-card auth-success-card">
            <div className="w-12 h-12 bg-green-50 text-green-700 flex items-center justify-center mb-6">
              <ShieldCheck size={25} />
            </div>

            <p className="text-xs font-bold tracking-[0.18em] text-green-700">
              REGISTRATION SUBMITTED
            </p>

            <h1 className="text-2xl font-bold text-[#10265c] mt-3">
              Check your email.
            </h1>

            <p className="text-sm leading-7 text-slate-600 mt-3">
              We&apos;ve created your account request. Follow the verification
              link sent to <strong>{form.email}</strong> to activate your
              sign-in session.
            </p>

            <Link
              href="/login"
              className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-[#10265c]"
            >
              Go to sign in <ArrowRight size={16} />
            </Link>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="auth-page auth-register-page">
      <div className="auth-shell auth-register-shell">
        <Link href="/" className="auth-brand mb-8">
          <Image
            src="/sci4o-logo.png"
            alt="SCI4O logo"
            width={44}
            height={44}
            priority
          />
          <span>
            <strong>
              SCI4O <em>Connect</em>
            </strong>
            <small>KUHeS Science for All</small>
          </span>
        </Link>

        <section className="auth-card register-premium-card">
          <p className="text-xs font-bold tracking-[0.18em] text-[#d92735]">
            MEMBER REGISTRATION
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-[#10265c] mt-3">
            Create your account.
          </h1>

          <p className="text-sm text-slate-500 mt-2 mb-8">
            Enter your details to get started with SCI4O Connect.
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h2 className="text-sm font-bold text-[#10265c] mb-4">
                Personal and academic information
              </h2>

              <IdentityLockNotice className="mb-5" />

              <div className="grid sm:grid-cols-2 gap-4">
                <Field
                  label="Full name"
                  value={form.fullName}
                  onChange={(v) => updateField("fullName", v)}
                  placeholder="Your full name"
                  required
                />

                <Field
                  label="Student registration number"
                  value={form.studentNumber}
                  onChange={(v) => updateField("studentNumber", v)}
                  placeholder="Your registration number"
                  required
                />

                <PremiumSelect
                  label="Programme"
                  value={form.programme}
                  options={programmes}
                  placeholder="Choose your programme"
                  onChange={(value) => updateField("programme", value)}
                />

                <PremiumSelect
                  label="Current academic year"
                  value={form.academicYear}
                  options={academicYears}
                  placeholder={form.programme ? "Choose your current year" : "Select a programme first"}
                  disabled={!form.programme}
                  onChange={(value) => updateField("academicYear", value)}
                />

                <Field
                  label="Phone number"
                  value={form.phone}
                  onChange={(v) => updateField("phone", v)}
                  placeholder="e.g. 099..."
                  type="tel"
                />

                <Field
                  label="Email address"
                  value={form.email}
                  onChange={(v) => updateField("email", v)}
                  placeholder="you@example.com"
                  type="email"
                  required
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6">
              <h2 className="text-sm font-bold text-[#10265c] mb-4">
                Account security
              </h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <Field
                  label="Password"
                  value={form.password}
                  onChange={(v) => updateField("password", v)}
                  type="password"
                  placeholder="At least 8 characters"
                  required
                />

                <Field
                  label="Confirm password"
                  value={form.confirmPassword}
                  onChange={(v) => updateField("confirmPassword", v)}
                  type="password"
                  placeholder="Repeat your password"
                  required
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="border border-red-200 bg-red-50 text-red-700 text-sm leading-6 p-3">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-[#10265c] text-white flex items-center justify-center gap-2 text-sm font-bold hover:bg-[#193b7b] disabled:opacity-60 transition-colors"
            >
              {loading ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create member account <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <p className="text-sm text-slate-500 mt-7 text-center">
            Already registered?{" "}
            <Link href="/login" className="font-bold text-[#10265c]">
              Sign in
            </Link>
          </p>
        </section>

        <p className="text-center text-xs text-slate-400 mt-6">
          SCI4O Connect · KUHeS Science for All
        </p>
      </div>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div className="register-field">
      <label className="register-field-label">
        {label}
      </label>

      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-11 px-3 border border-slate-200 bg-white text-sm text-slate-700 outline-none focus:border-[#10265c] placeholder:text-slate-300"
      />
    </div>
  );
}


type PremiumSelectProps = {
  label: string;
  value: string;
  options: string[];
  placeholder: string;
  disabled?: boolean;
  onChange: (value: string) => void;
};

function PremiumSelect({
  label,
  value,
  options,
  placeholder,
  disabled = false,
  onChange,
}: PremiumSelectProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selectedIndex = options.indexOf(value);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    listRef.current?.focus();

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  function choose(option: string) {
    onChange(option);
    setOpen(false);
  }

  function handleTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
      setOpen(true);
    }
  }

  function handleListKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === "Enter" && options[activeIndex]) {
      event.preventDefault();
      choose(options[activeIndex]);
    }
  }

  useEffect(() => {
    if (open) {
      listRef.current
        ?.querySelector<HTMLElement>(`[data-option-index="${activeIndex}"]`)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, open]);

  return (
    <div className="register-field register-select-field" ref={rootRef}>
      <label className="register-field-label">{label}</label>
      <button
        type="button"
        className={`register-select-trigger${open ? " is-open" : ""}`}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
          setOpen((current) => !current);
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className={value ? "has-value" : "is-placeholder"}>
          {value || placeholder}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>

      {open && (
        <div
          className="register-select-popover"
          role="listbox"
          aria-label={label}
          tabIndex={0}
          ref={listRef}
          onKeyDown={handleListKeyDown}
        >
          {options.map((option, index) => {
            const selected = option === value;
            const active = index === activeIndex;
            return (
              <button
                type="button"
                role="option"
                aria-selected={selected}
                data-option-index={index}
                className={`register-select-option${selected ? " is-selected" : ""}${active ? " is-active" : ""}`}
                key={option}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(option)}
              >
                <span>{option}</span>
                {selected && <Check size={17} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
