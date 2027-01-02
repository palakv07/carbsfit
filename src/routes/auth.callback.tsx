import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { AuthShell } from "./login";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({ meta: [{ title: "Signing you in — CarbsFit" }] }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const errDesc =
          params.get("error_description") || hashParams.get("error_description") || params.get("error");
        if (errDesc) throw new Error(errDesc);

        const code = params.get("code");
        if (code) {
          const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exErr) throw exErr;
        }

        const { data } = await supabase.auth.getSession();
        if (!active) return;

        if (!data.session?.user) {
          void navigate({ to: "/login" });
          return;
        }

        if (hashParams.get("type") === "recovery" || params.get("type") === "recovery") {
          void navigate({ to: "/reset-password" });
          return;
        }

        await refreshProfile();
        const { data: prof } = await supabase
          .from("profiles")
          .select("onboarding_completed")
          .eq("id", data.session.user.id)
          .maybeSingle();

        if (!active) return;
        void navigate({ to: prof?.onboarding_completed ? "/" : "/onboarding" });
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Authentication could not be completed.");
      }
    })();

    return () => {
      active = false;
    };
  }, [navigate, refreshProfile]);

  return (
    <AuthShell>
      <div className="text-center py-4">
        {error ? (
          <>
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-destructive/10 mb-4">
              <AlertCircle className="w-7 h-7 text-destructive" />
            </div>
            <h1 className="text-xl font-bold text-foreground">Sign-in error</h1>
            <p className="text-sm text-muted-foreground mt-2">{error}</p>
            <button
              onClick={() => void navigate({ to: "/login" })}
              className="mt-5 w-full rounded-2xl bg-primary text-primary-foreground py-3 text-sm font-semibold"
            >
              Return to sign in
            </button>
          </>
        ) : (
          <>
            <Loader2 className="w-8 h-8 text-[var(--lavender-ink)] animate-spin mx-auto mb-3" />
            <h1 className="text-lg font-bold text-foreground">Completing sign-in…</h1>
            <p className="text-xs text-muted-foreground mt-1">Restoring your CarbsFit session</p>
          </>
        )}
      </div>
    </AuthShell>
  );
}
