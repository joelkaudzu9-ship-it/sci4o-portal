import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/**
 * Full-page branded screen for 404s, runtime errors and similar states.
 * Server-safe: it has no hooks, so error boundaries can pass client actions as children.
 */
export default function StatusScreen({
  icon: Icon,
  eyebrow,
  title,
  description,
  reference,
  children,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  /** Optional support reference (for example an error digest). */
  reference?: string;
  children?: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_top_right,rgba(215,226,245,0.72),transparent_40%),linear-gradient(180deg,#f8faff_0%,#eef2f8_100%)] text-[#17243B]">
      <header className="mx-auto flex w-full max-w-6xl items-center px-4 pb-2 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1769E8]"
          aria-label="SCI4O Connect home"
        >
          <Image
            src="/sci4o-logo.png"
            alt=""
            width={44}
            height={44}
            className="h-11 w-11 rounded-xl border border-[#e7edf6] bg-white p-1 object-contain shadow-[0_4px_14px_rgba(16,38,92,0.08)]"
          />
          <span className="leading-tight">
            <strong className="block text-[15px] font-bold tracking-tight text-[#10265C]">
              SCI4O <span className="font-normal text-[#64748B]">Connect</span>
            </strong>
            <small className="block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6B778A]">
              KUHeS Science for All
            </small>
          </span>
        </Link>
      </header>

      <section className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 pb-20 pt-6 text-center sm:px-8">
        <div className="mb-6 grid h-16 w-16 place-items-center rounded-2xl bg-white text-[#10265C] shadow-[0_14px_34px_rgba(16,38,92,0.12)] ring-1 ring-[#e5eaf0]">
          <Icon size={28} strokeWidth={1.8} aria-hidden="true" />
        </div>

        <p className="mb-3 inline-flex items-center rounded-full border border-[#f4c9cd] bg-[#fff1f2] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#b4202c]">
          {eyebrow}
        </p>
        <h1 className="text-balance text-[32px] font-extrabold leading-[1.08] tracking-[-0.04em] text-[#10265C] sm:text-4xl">
          {title}
        </h1>
        <p className="mt-4 max-w-md text-pretty text-[15px] leading-7 text-[#5b687c]">
          {description}
        </p>

        {children && (
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:justify-center">
            {children}
          </div>
        )}

        {reference && (
          <p className="mt-8 text-xs text-[#6B778A]">
            Reference: <code className="font-mono">{reference}</code>
          </p>
        )}
      </section>
    </main>
  );
}

/** Shared button styles so every status screen matches. */
export const statusPrimaryClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#10265C] px-6 text-sm font-bold text-white shadow-[0_10px_24px_rgba(16,38,92,0.22)] transition hover:bg-[#1a3a80] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769E8]";

export const statusSecondaryClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#d5dcea] bg-white px-6 text-sm font-bold text-[#10265C] transition hover:border-[#9db5d8] hover:bg-[#f5f8fd] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1769E8]";
