import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Lock, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { AuthShell, Field } from "./login";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Choose new password — CarbsFit" }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { user, clearPasswordRecovery } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    clearPasswordRecovery();
    toast.success("Password updated successfully");
    void navigate({ to: "/" });
  };

  return (
    <AuthShell>
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--lavender-soft)] mb-4">
          <ShieldCheck className="w-7 h-7 text-[var(--lavender-ink)]" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Set new password</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Choose a strong password for your CarbsFit account.
        </p>
      </div>

      {!user ? (
        <div className="text-center space-y-4">
          <p className="text-sm text-muted-foreground">
            Open the password reset link from your email to continue.
          </p>
          <Link
            to="/forgot-password"
            className="inline-flex items-center justify-center w-full rounded-2xl bg-primary text-primary-foreground py-3 text-sm font-semibold"
          >
            Request a new link
          </Link>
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
            icon={<Lock className="w-4 h-4" />}
            type="password"
            placeholder="New password (min 8 characters)"
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={setPassword}
          />
          <Field
            icon={<Lock className="w-4 h-4" />}
            type="password"
            placeholder="Confirm new password"
            autoComplete="new-password"
            minLength={8}
            value={confirm}
            onChange={setConfirm}
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-primary-foreground rounded-2xl py-3.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Update password
          </button>
        </form>
      )}
    </AuthShell>
  );
}
