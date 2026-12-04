"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import "../login/login-premium.css";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setMessage(""); setError("");
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
      if (error) throw error;
      setMessage("If an account exists for that email address, a password reset link has been sent. Check your inbox and spam folder.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to send the reset email. Please try again.");
    } finally { setLoading(false); }
  }

  return <main className="auth-recovery-page"><section className="auth-recovery-card">
    <div className="login-card-icon"><Mail size={21}/></div>
    <p className="login-eyebrow">ACCOUNT RECOVERY</p>
    <h1>Forgot your password?</h1>
    <p className="auth-recovery-intro">Enter the email address linked to your SCI4O Connect account. We&apos;ll send you a secure link to choose a new password.</p>
    <form onSubmit={submit} className="auth-recovery-form">
      <div className="auth-recovery-field"><label htmlFor="recovery-email">Email address</label>
        <input id="recovery-email" type="email" required autoComplete="email" autoCapitalize="none" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/>
      </div>
      {message && <div className="auth-recovery-message" role="status">{message}</div>}
      {error && <div className="auth-recovery-error" role="alert">{error}</div>}
      <button className="auth-recovery-submit" disabled={loading}>{loading ? <><LoaderCircle size={17} className="animate-spin"/> Sending link...</> : "Send password reset link"}</button>
    </form>
    <Link href="/login" className="auth-recovery-back"><ArrowLeft size={14}/> Back to sign in</Link>
  </section><p className="login-footer">SCI4O Connect · KUHeS Science for All</p></main>;
}
