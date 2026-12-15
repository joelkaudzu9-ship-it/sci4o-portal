import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import "@/app/login/login-premium.css";

/** Shared frame for sign-in, password recovery and sign-up confirmation screens. */
export default function AuthShell({
  icon: Icon,
  eyebrow,
  title,
  intro,
  children,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main className="auth-page auth-login-page">
      <header className="login-topbar">
        <Link href="/" className="auth-brand login-brand" aria-label="SCI4O Connect home">
          <Image src="/sci4o-logo.png" alt="SCI4O logo" width={46} height={46} priority />
          <span>
            <strong>
              SCI4O <em>Connect</em>
            </strong>
            <small>KUHeS Science for All</small>
          </span>
        </Link>
      </header>

      <div className="auth-shell login-shell">
        <section className="auth-card login-premium-card">
          <div className="login-card-icon" aria-hidden="true">
            <Icon size={21} strokeWidth={1.9} />
          </div>

          <p className="login-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          {intro && <p className="login-intro">{intro}</p>}

          {children}
        </section>

        <p className="login-footer">
          SCI4O Connect <span>·</span> KUHeS Science for All
        </p>
      </div>
    </main>
  );
}
