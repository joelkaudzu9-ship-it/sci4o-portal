"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";
import "./login-premium.css";

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (loginError) throw loginError;

      const { data: roleRecord, error: roleError } = await supabase
        .from("admin_roles")
        .select("role")
        .eq("user_id", data.user.id)
        .maybeSingle();

      if (roleError) {
        throw new Error("We could not verify your account access. Please try again.");
      }

      const destination = roleRecord && ["admin", "super_admin"].includes(roleRecord.role)
        ? "/admin"
        : "/dashboard";

      toast({
        kind: "success",
        title: "Welcome back",
        description: "You are signed in successfully.",
      });
      router.replace(destination);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error
        ? err.message
        : "Unable to sign in. Please try again.";
      setError(message);
      toast({ kind: "error", title: "Sign-in failed", description: message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page auth-login-page">
      <header className="login-topbar">
        <Link href="/" className="auth-brand login-brand" aria-label="SCI4O Connect home">
          <Image src="/sci4o-logo.png" alt="SCI4O logo" width={46} height={46} priority />
          <span>
            <strong>SCI4O <em>Connect</em></strong>
            <small>KUHeS Science for All</small>
          </span>
        </Link>
      </header>

      <div className="auth-shell login-shell">
        <section className="auth-card login-premium-card">
          <div className="login-card-icon" aria-hidden="true">
            <LockKeyhole size={21} strokeWidth={1.9} />
          </div>

          <p className="login-eyebrow">SECURE ACCOUNT ACCESS</p>
          <h1>Welcome back.</h1>
          <p className="login-intro">
            Sign in to access your SCI4O Connect workspace.
          </p>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="login-field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <div className="login-password-wrap">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="login-forgot-row">
              <Link href="/forgot-password">Forgot password?</Link>
            </div>

            {error && (
              <div className="login-error" role="alert">
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="login-submit">
              {loading ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <div className="login-register-prompt">
            <span>Don&apos;t have an account?</span>
            <Link href="/register">Create your membership <ArrowRight size={14} /></Link>
          </div>

          <div className="login-security-note">
            <ShieldCheck size={15} />
            <span>Your account is protected by secure sign-in.</span>
          </div>
        </section>

        <p className="login-footer">SCI4O Connect <span>·</span> KUHeS Science for All</p>
      </div>
    </main>
  );
}
