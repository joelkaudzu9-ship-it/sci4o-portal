import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  IdCard,
  LayoutDashboard,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import HomeMenu from "@/components/home-menu";
import "./home-sections.css";

const steps = [
  {
    title: "Create your account",
    text: "Register with your student details and confirm your email address.",
  },
  {
    title: "Apply for the annual term",
    text: "Submit your application for the current membership term from your dashboard.",
  },
  {
    title: "Pay and upload proof",
    text: "Pay using the listed methods, then upload your proof of payment for review.",
  },
  {
    title: "Get your digital ID",
    text: "Once an administrator verifies your payment and your ID photo, your membership card is issued.",
  },
];

const benefits = [
  {
    icon: IdCard,
    title: "Digital membership card",
    text: "Carry your SCI4O card on your phone with a QR code anyone can scan to verify your membership.",
  },
  {
    icon: LayoutDashboard,
    title: "One place for your membership",
    text: "Track your status, payments and membership history from a single dashboard.",
  },
  {
    icon: CalendarCheck,
    title: "Fast event check-in",
    text: "Show your card at SCI4O events and get checked in by a quick QR scan.",
  },
  {
    icon: ShieldCheck,
    title: "Secure and private",
    text: "Your account is protected by secure sign-in, and your identity details stay locked during an active term.",
  },
];

const faqs = [
  {
    q: "Who can use the portal?",
    a: "The portal is for KUHeS students joining SCI4O (KUHeS Science for All). You will need your student registration number to create an account.",
  },
  {
    q: "How do I pay for my membership?",
    a: "After you apply, the Payments page in your dashboard lists the accepted payment methods. Pay, then upload your proof of payment so an administrator can review it.",
  },
  {
    q: "How will I know my payment was verified?",
    a: "Your dashboard shows the status of every submission. It updates as soon as an administrator reviews your payment.",
  },
  {
    q: "What is my member ID and digital card?",
    a: "Every member has a permanent SCI4O member ID. Your digital card is issued for each membership term once your payment and ID photo are approved.",
  },
  {
    q: "Can I change my name or registration number?",
    a: "Identity details are protected while a membership term is active. If something needs correcting, contact the SCI4O administration team.",
  },
  {
    q: "I forgot my password. What should I do?",
    a: "Choose “Forgot password?” on the sign-in page and we will email you a secure link to set a new one.",
  },
];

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

        <nav className="portal-header-nav" aria-label="Main">
          <a href="#how-it-works">How it works</a>
          <a href="#benefits">Benefits</a>
          <a href="#faq">FAQ</a>
          <Link href="/login" className="portal-header-signin">
            Sign in
          </Link>
        </nav>

        <HomeMenu />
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

        <a className="portal-scroll-cue" href="#how-it-works" aria-label="Scroll to explore">
          <span className="portal-scroll-mouse" />
          <span>Scroll to explore</span>
        </a>
      </section>

      <div className="hs-wrap">
        <section id="how-it-works" className="hs-section" aria-labelledby="how-title">
          <div className="hs-inner">
            <div className="hs-head">
              <span className="hs-kicker">How it works</span>
              <h2 id="how-title">From sign-up to digital ID in four steps.</h2>
              <p>Everything happens online, so you can join from anywhere on campus or at home.</p>
            </div>
            <ol className="hs-steps">
              {steps.map((step) => (
                <li key={step.title} className="hs-step">
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="benefits" className="hs-section hs-benefits" aria-labelledby="benefits-title">
          <div className="hs-inner">
            <div className="hs-head">
              <span className="hs-kicker">Benefits</span>
              <h2 id="benefits-title">Everything a member needs, in one portal.</h2>
            </div>
            <div className="hs-cards">
              {benefits.map(({ icon: Icon, title, text }) => (
                <article key={title} className="hs-card">
                  <span className="hs-card-icon" aria-hidden="true">
                    <Icon size={22} strokeWidth={1.9} />
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="hs-section" aria-labelledby="faq-title">
          <div className="hs-inner">
            <div className="hs-head">
              <span className="hs-kicker">FAQ</span>
              <h2 id="faq-title">Common questions.</h2>
            </div>
            <div className="hs-faq-list">
              {faqs.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <div className="hs-cta-band">
          <aside className="hs-cta" aria-labelledby="cta-title">
            <div>
              <h2 id="cta-title">Ready to join SCI4O?</h2>
              <p>Create your account today and start your annual membership application.</p>
            </div>
            <div className="hs-cta-actions">
              <Link href="/register" className="hs-btn hs-btn-primary">
                Become a member <ArrowRight size={18} />
              </Link>
              <Link href="/login" className="hs-btn hs-btn-ghost">
                Sign in
              </Link>
            </div>
          </aside>
        </div>

        <footer className="hs-footer">
          <div className="hs-footer-inner">
            <span className="hs-footer-brand">
              <Image src="/sci4o-logo.png" alt="" width={32} height={32} />
              SCI4O Connect · KUHeS Science for All
            </span>
            <nav aria-label="Footer">
              <Link href="/login">Sign in</Link>
              <Link href="/register">Register</Link>
              <Link href="/forgot-password">Forgot password</Link>
              <a
                href="https://www.mlw.mw/science-for-all/"
                target="_blank"
                rel="noopener noreferrer"
              >
                About Science for All
              </a>
            </nav>
          </div>
        </footer>
      </div>
    </main>
  );
}
