import { useEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Loader2, RefreshCw } from "lucide-react";

const PUBLIC_PATHS = ["/login", "/signup", "/forgot-password", "/verify-email", "/auth/callback"];
const RECOVERY_PATH = "/reset-password";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, profileLoading, profileError, passwordRecovery, refreshProfile } =
    useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  useEffect(() => {
    if (loading) return;
    const isPublic = PUBLIC_PATHS.includes(path);
    const isRecovery = path === RECOVERY_PATH;
    const isOnboarding = path === "/onboarding";

    if (passwordRecovery && !isRecovery) {
      void navigate({ to: RECOVERY_PATH });
      return;
    }

    if (path === "/auth/callback") return;

    if (!user && !isPublic && !isRecovery) {
      void navigate({ to: "/login" });
      return;
    }

    if (user && !passwordRecovery && (path === "/login" || path === "/signup" || path === "/verify-email")) {
      if (profileLoading || !profile) return;
      void navigate({ to: profile.onboarding_completed ? "/" : "/onboarding" });
      return;
    }

    if (user && !passwordRecovery && profile && !profile.onboarding_completed && !isOnboarding && !isRecovery) {
      void navigate({ to: "/onboarding" });
      return;
    }

    if (user && !passwordRecovery && profile?.onboarding_completed && isOnboarding) {
      void navigate({ to: "/" });
    }
  }, [user, profile, loading, profileLoading, passwordRecovery, path, navigate]);

  const needsProfile =
    user &&
    !passwordRecovery &&
    !PUBLIC_PATHS.includes(path) &&
    path !== RECOVERY_PATH &&
    !profile;

  if (loading || (!user && !PUBLIC_PATHS.includes(path) && path !== RECOVERY_PATH)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-3">
        <div className="w-12 h-12 rounded-2xl bg-[var(--lavender-soft)] flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-[var(--lavender-ink)] animate-spin" />
        </div>
        <p className="text-xs font-medium text-muted-foreground">Loading CarbsFit…</p>
      </div>
    );
  }

  if (needsProfile && profileError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-5">
        <div className="max-w-sm w-full card-soft rounded-3xl p-6 text-center">
          <h1 className="text-lg font-bold text-foreground">Couldn't load your profile</h1>
          <p className="text-sm text-muted-foreground mt-1.5">{profileError}</p>
          <button
            onClick={() => void refreshProfile()}
            className="mt-5 w-full rounded-2xl bg-primary text-primary-foreground py-3 text-sm font-semibold flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
        </div>
      </div>
    );
  }

  if (needsProfile && profileLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-3">
        <div className="w-12 h-12 rounded-2xl bg-[var(--mint-soft)] flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-[var(--mint-ink)] animate-spin" />
        </div>
        <p className="text-xs font-medium text-muted-foreground">Restoring your profile…</p>
      </div>
    );
  }

  return <>{children}</>;
}
