import { useEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

const PUBLIC_PATHS = ["/login", "/signup"];

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  useEffect(() => {
    if (loading) return;
    const isPublic = PUBLIC_PATHS.includes(path);
    const isOnboarding = path === "/onboarding";

    if (!user && !isPublic) {
      navigate({ to: "/login" });
      return;
    }
    if (user && isPublic) {
      navigate({ to: profile?.onboarding_completed ? "/" : "/onboarding" });
      return;
    }
    if (user && profile && !profile.onboarding_completed && !isOnboarding) {
      navigate({ to: "/onboarding" });
      return;
    }
    if (user && profile?.onboarding_completed && isOnboarding) {
      navigate({ to: "/" });
    }
  }, [user, profile, loading, path, navigate]);

  if (loading || (!user && !PUBLIC_PATHS.includes(path))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-12 h-12 rounded-full border-2 border-neon border-t-transparent animate-spin" />
      </div>
    );
  }
  return <>{children}</>;
}
