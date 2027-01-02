import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Lock, User, Loader2, Leaf } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getAuthRedirectUrl } from "@/lib/auth";
import { toast } from "sonner";
import { AuthShell, Field, GoogleIcon } from "./login";

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Create account — CarbsFit" }] }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) {
      setErrorMsg("Please enter your name.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl("/auth/callback"),
        data: { full_name: trimmedName },
      },
    });
    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    // Only navigate straight to onboarding if Supabase returned an authenticated session.
    // When email confirmation is enabled, session is null until the user clicks their email link.
    if (data.session) {
      toast.success("Account created! Let's personalize your plan.");
      void navigate({ to: "/onboarding" });
    } else {
      toast.success("Verification email sent!");
      void navigate({ to: "/verify-email", search: { email: trimmedEmail } });
    }
  };

  const onGoogle = async () => {
    setErrorMsg(null);
    setOauthLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: getAuthRedirectUrl("/auth/callback") },
    });
    setOauthLoading(false);
    if (error) setErrorMsg(`Google sign-in failed: ${error.message}`);
  };

  return (
    <AuthShell>
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--mint-soft)] mb-4">
          <Leaf className="w-7 h-7 text-[var(--mint-ink)]" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Create your account</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Build healthier habits with personalized meal planning
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 rounded-2xl bg-destructive/10 border border-destructive/20 px-4 py-3 text-xs font-medium text-destructive"
        >
          {errorMsg}
        </div>
      )}

      <button
        type="button"
        onClick={onGoogle}
        disabled={oauthLoading || loading}
        className="w-full rounded-2xl border border-border bg-surface py-3.5 flex items-center justify-center gap-3 font-semibold text-sm text-foreground hover:bg-surface-elevated active:scale-[0.99] transition disabled:opacity-50"
      >
        {oauthLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
        Continue with Google
      </button>

      <div className="flex items-center gap-3 my-5">
        <div className="flex-1 h-px bg-border" />
        <span className="text-xs text-muted-foreground">or with email</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      <form onSubmit={onSubmit} className="space-y-3">
        <Field
          icon={<User className="w-4 h-4" />}
          placeholder="Full name"
          autoComplete="name"
          value={name}
          onChange={setName}
        />
        <Field
          icon={<Mail className="w-4 h-4" />}
          type="email"
          placeholder="Email address"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        <Field
          icon={<Lock className="w-4 h-4" />}
          type="password"
          placeholder="Password (min 8 characters)"
          autoComplete="new-password"
          minLength={8}
          value={password}
          onChange={setPassword}
        />
        <button
          type="submit"
          disabled={loading || oauthLoading}
          className="w-full bg-primary text-primary-foreground rounded-2xl py-3.5 font-semibold text-sm active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Create account
        </button>
      </form>

      <p className="text-xs text-center text-muted-foreground mt-5">
        Already have an account?{" "}
        <Link to="/login" className="text-foreground font-semibold underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
