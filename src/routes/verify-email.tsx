import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { MailCheck, Loader2, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getAuthRedirectUrl } from "@/lib/auth";
import { toast } from "sonner";
import { AuthShell } from "./login";

export const Route = createFileRoute("/verify-email")({
  validateSearch: (search: Record<string, unknown>) => ({
    email: typeof search.email === "string" ? search.email : "",
  }),
  head: () => ({ meta: [{ title: "Verify email — CarbsFit" }] }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { email } = Route.useSearch();
  const [resending, setResending] = useState(false);
  const [sent, setSent] = useState(false);

  const onResend = async () => {
    if (!email) {
      toast.error("Return to sign up to enter your email address.");
      return;
    }
    setResending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: getAuthRedirectUrl("/auth/callback") },
    });
    setResending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSent(true);
    toast.success("Verification email resent");
  };

  return (
    <AuthShell>
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[var(--sky-soft)] mb-5">
          <MailCheck className="w-8 h-8 text-[var(--sky-ink)]" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Check your inbox</h1>
        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
          We sent a verification link to{" "}
          <span className="font-semibold text-foreground">{email || "your email"}</span>. Confirm
          your email to activate your account and start onboarding.
        </p>

        {email && (
          <button
            type="button"
            onClick={onResend}
            disabled={resending}
            className="mt-6 w-full rounded-2xl bg-primary text-primary-foreground py-3.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {resending && <Loader2 className="w-4 h-4 animate-spin" />}
            {sent ? "Resend again" : "Resend verification email"}
          </button>
        )}

        <Link
          to="/login"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
        </Link>
      </div>
    </AuthShell>
  );
}
