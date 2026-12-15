"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LoaderCircle, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import AuthShell from "@/components/auth-shell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const address = email.trim().toLowerCase();

    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(address, {
        redirectTo,
      });
      if (resetError) throw resetError;
      setSentTo(address);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to send the reset email. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      icon={Mail}
      eyebrow="ACCOUNT RECOVERY"
      title={sentTo ? "Check your email." : "Forgot your password?"}
      intro={
        sentTo
          ? undefined
          : "Enter the email address linked to your SCI4O Connect account. We’ll send you a secure link to choose a new password."
      }
    >
      {sentTo ? (
        <>
          <div className="login-success" role="status">
            <strong>Reset link on its way</strong>
            <span>
              If an account exists for <b>{sentTo}</b>, you’ll receive a link shortly.
              Check your inbox and spam folder.
            </span>
          </div>
          <button
            type="button"
            className="login-link-button"
            onClick={() => setSentTo("")}
          >
            Use a different email
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="login-form">
          <div className="login-field">
            <label htmlFor="recovery-email">Email address</label>
            <input
              id="recovery-email"
              name="email"
              type="email"
              inputMode="email"
              required
              autoFocus
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="login-submit" disabled={loading}>
            {loading ? (
              <>
                <LoaderCircle size={17} className="animate-spin" /> Sending link...
              </>
            ) : (
              "Send password reset link"
            )}
          </button>
        </form>
      )}

      <Link href="/login" className="login-link-button">
        <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
      </Link>
    </AuthShell>
  );
}
