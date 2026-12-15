"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleCheck, LoaderCircle, LockKeyhole } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import AuthShell from "@/components/auth-shell";
import PasswordField from "@/components/password-field";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [checking, setChecking] = useState(true);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: sessionError } = await createClient().auth.getSession();
      if (!active) return;
      if (sessionError || !data.session) {
        setError("This reset link is invalid or has expired. Please request a new one.");
      } else {
        setReady(true);
      }
      setChecking(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      await supabase.auth.signOut();
      setReady(false);
      setPassword("");
      setConfirm("");
      setDone(true);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to update your password. Please request a new reset link.",
      );
    } finally {
      setLoading(false);
    }
  }

  const matchStatus =
    confirm.length === 0
      ? null
      : password === confirm
        ? ({ tone: "ok", text: "Passwords match." } as const)
        : ({ tone: "warn", text: "Passwords don’t match yet." } as const);

  return (
    <AuthShell
      icon={done ? CircleCheck : LockKeyhole}
      eyebrow={done ? "ALL SET" : "ACCOUNT SECURITY"}
      title={done ? "Password updated." : "Set a new password."}
      intro={
        done || !ready
          ? undefined
          : "Choose a new password for your SCI4O Connect account."
      }
    >
      {checking ? (
        <div className="login-success" role="status">
          <span>
            <LoaderCircle size={15} className="mr-2 inline animate-spin" />
            Verifying your reset link...
          </span>
        </div>
      ) : done ? (
        <>
          <div className="login-success" role="status">
            <strong>You’re good to go</strong>
            <span>Your password has been updated. Sign in with your new password.</span>
          </div>
          <Link href="/login" className="login-submit" style={{ marginTop: 18 }}>
            Continue to sign in <ArrowRight size={17} />
          </Link>
        </>
      ) : (
        <>
          {error && (
            <div
              className="login-error"
              role="alert"
              style={{ margin: ready ? "0 0 18px" : "22px 0 18px" }}
            >
              {error}
            </div>
          )}

          {ready ? (
            <form onSubmit={submit} className="login-form">
              <PasswordField
                className="login-field"
                label="New password"
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                minLength={8}
                required
                hint="Use at least 8 characters."
              />
              <PasswordField
                className="login-field"
                label="Confirm new password"
                value={confirm}
                onChange={setConfirm}
                autoComplete="new-password"
                minLength={8}
                required
                status={matchStatus}
              />
              <button type="submit" className="login-submit" disabled={loading}>
                {loading ? (
                  <>
                    <LoaderCircle size={17} className="animate-spin" /> Updating...
                  </>
                ) : (
                  "Update password"
                )}
              </button>
            </form>
          ) : (
            <Link href="/forgot-password" className="login-submit">
              Request a new link <ArrowRight size={17} />
            </Link>
          )}

          <Link href="/login" className="login-link-button">
            <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
          </Link>
        </>
      )}
    </AuthShell>
  );
}
