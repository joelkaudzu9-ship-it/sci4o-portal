"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";
import AuthShell from "@/components/auth-shell";
import PasswordField from "@/components/password-field";

/** Messages for the `?error=` codes the auth callback and dashboard redirect with. */
const notices: Record<string, string> = {
  verification_failed:
    "That email link is invalid or has expired. Sign in below, or request a new password reset link.",
  access_check_failed:
    "We couldn’t verify your account access. Please sign in again.",
};

function LoginNotice() {
  const code = useSearchParams().get("error");
  const text = code ? notices[code] : undefined;
  if (!text) return null;
  return (
    <div className="login-error" role="alert">
      {text}
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

      const destination =
        roleRecord && ["admin", "super_admin"].includes(roleRecord.role)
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
      const message =
        err instanceof Error ? err.message : "Unable to sign in. Please try again.";
      setError(message);
      toast({ kind: "error", title: "Sign-in failed", description: message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      icon={LockKeyhole}
      eyebrow="SECURE ACCOUNT ACCESS"
      title="Welcome back."
      intro="Sign in to access your SCI4O Connect workspace."
    >
      <form onSubmit={handleSubmit} className="login-form">
        <Suspense fallback={null}>
          <LoginNotice />
        </Suspense>

        <div className="login-field">
          <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            required
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
        </div>

        <PasswordField
          className="login-field"
          label="Password"
          name="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="Enter your password"
          required
        />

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
        <Link href="/register">
          Create your membership <ArrowRight size={14} />
        </Link>
      </div>

      <div className="login-security-note">
        <ShieldCheck size={15} />
        <span>Your account is protected by secure sign-in.</span>
      </div>
    </AuthShell>
  );
}
