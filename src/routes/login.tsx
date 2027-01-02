import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Lock, Loader2, Leaf } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getAuthRedirectUrl } from "@/lib/auth";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in — CarbsFit" }] }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) {
      if (/email not confirmed/i.test(error.message)) {
        setErrorMsg("Please verify your email address before signing in.");
        void navigate({ to: "/verify-email", search: { email: email.trim() } });
        return;
      }
      setErrorMsg(error.message);
      return;
    }
    if (data.session) {
      toast.success("Welcome back");
      void navigate({ to: "/" });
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
      <div className="text-center mb-7">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--lavender-soft)] mb-4">
          <Leaf className="w-7 h-7 text-[var(--lavender-ink)]" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Welcome back</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Sign in to track your meals and daily goals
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
          placeholder="Password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        <button
          type="submit"
          disabled={loading || oauthLoading}
          className="w-full bg-primary text-primary-foreground rounded-2xl py-3.5 font-semibold text-sm active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          Sign in
        </button>
      </form>

      <div className="flex items-center justify-between mt-5 text-xs">
        <Link to="/forgot-password" className="text-muted-foreground hover:text-foreground font-medium">
          Forgot password?
        </Link>
        <Link to="/signup" className="text-foreground font-semibold underline underline-offset-4">
          Create account
        </Link>
      </div>
    </AuthShell>
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen min-h-[100dvh] w-full bg-background flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md card-soft rounded-[2rem] p-7">{children}</div>
    </div>
  );
}

export function Field({
  icon,
  type = "text",
  placeholder,
  value,
  onChange,
  autoComplete,
  minLength,
}: {
  icon: React.ReactNode;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  minLength?: number;
}) {
  return (
    <label className="flex items-center gap-2.5 bg-surface-elevated rounded-2xl px-4 py-3.5 border border-transparent focus-within:border-[var(--lavender)] focus-within:bg-surface transition">
      <span className="text-muted-foreground shrink-0">{icon}</span>
      <input
        type={type}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete={autoComplete}
        minLength={minLength}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent outline-none text-sm text-foreground flex-1 placeholder:text-muted-foreground min-w-0"
      />
    </label>
  );
}

export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.4-4.5 2.4-7.2 2.4-5.3 0-9.7-3.4-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.5l6.2 5.2C41.4 35.5 44 30.2 44 24c0-1.3-.1-2.3-.4-3.5z"
      />
    </svg>
  );
}
