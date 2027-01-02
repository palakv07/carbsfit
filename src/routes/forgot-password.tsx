import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Loader2, ArrowLeft, KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getAuthRedirectUrl } from "@/lib/auth";
import { AuthShell, Field } from "./login";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Reset password — CarbsFit" }] }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getAuthRedirectUrl("/reset-password"),
    });
    setLoading(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setSent(true);
  };

  return (
    <AuthShell>
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--peach-soft)] mb-4">
          <KeyRound className="w-7 h-7 text-[var(--peach-ink)]" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Forgot password?</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Enter your email and we'll send a secure reset link.
        </p>
      </div>

      {sent ? (
        <div className="rounded-2xl bg-[var(--mint-soft)] p-4 text-center text-sm text-[var(--mint-ink)] font-medium">
          If an account exists for {email.trim()}, a password reset link has been sent.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl bg-destructive/10 border border-destructive/20 px-4 py-3 text-xs font-medium text-destructive"
            >
              {errorMsg}
            </div>
          )}
          <Field
            icon={<Mail className="w-4 h-4" />}
            type="email"
            placeholder="Email address"
            autoComplete="email"
            value={email}
            onChange={setEmail}
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-primary-foreground rounded-2xl py-3.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Send reset link
          </button>
        </form>
      )}

      <div className="mt-5 text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
        </Link>
      </div>
    </AuthShell>
  );
}
