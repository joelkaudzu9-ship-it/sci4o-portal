import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Menu, ShieldCheck, UserRound } from "lucide-react";

export default function Home() {
  return (
    <main className="portal-home" id="home">
      <header className="portal-header">
        <Link href="/" className="portal-brand" aria-label="SCI4O Connect home">
          <Image src="/sci4o-logo.png" alt="SCI4O logo" width={58} height={58} priority />
          <span>
            <strong>SCI4O <em>Connect</em></strong>
            <small>KUHeS Science for All</small>
          </span>
        </Link>

        <div className="portal-header-label">KUHeS MEMBER PORTAL</div>

        <details className="portal-mobile-menu">
          <summary aria-label="Open member menu">
            <Menu size={29} strokeWidth={2} />
          </summary>
          <nav aria-label="About KUHeS Science for All">
            <a href="https://www.mlw.mw/science-for-all/" target="_blank" rel="noopener noreferrer">
              About Science for All
            </a>
          </nav>
        </details>
      </header>

      <section className="portal-hero" aria-labelledby="portal-title">
        <div className="portal-hero-backdrop" aria-hidden="true">
          <Image
            src="/kuhes-gathering.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="portal-gathering-photo"
          />
        </div>

        <div className="portal-hero-copy">
          <div className="portal-eyebrow">
            <span className="portal-eyebrow-mark" aria-hidden="true" />
            <strong>THE KUHeS MEMBER PORTAL</strong>
          </div>
          <h1 id="portal-title">Your SCI4O membership, <span>all in one place.</span></h1>
          <p>
            Register, manage your member profile, access your digital ID
            and keep track of your annual membership through one simple portal.
          </p>
          <div className="portal-hero-actions">
            <Link href="/register" className="portal-primary">
              <UserRound size={20} strokeWidth={2.3} />
              <span>Become a member</span>
              <ArrowRight size={19} />
            </Link>
            <Link href="/login" className="portal-secondary-button">
              <span className="portal-login-icon" aria-hidden="true">↳</span>
              <span>I already have an account</span>
              <ArrowRight size={18} />
            </Link>
          </div>
          <div className="portal-trust-note">
            <ShieldCheck size={27} strokeWidth={1.8} />
            <span>A dedicated <strong>membership space</strong> for KUHeS Science for All.</span>
          </div>
        </div>

        <a className="portal-scroll-cue" href="#membership" aria-label="Scroll to explore">
          <span className="portal-scroll-mouse" />
          <span>Scroll to explore</span>
        </a>
      </section>

    </main>
  );
}
