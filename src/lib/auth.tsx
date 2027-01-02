import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  onboarding_completed: boolean;
  primary_goal: string | null;
  activity_level: string | null;
  age: number | null;
  gender: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  target_weight_kg: number | null;
  height_unit: string | null;
  weight_unit: string | null;
  water_goal_l: number | null;
  language: string | null;
  theme: string | null;
  notifications_enabled: boolean;
  workout_preferences: string[] | null;
};

type AuthCtx = {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  profileError: string | null;
  theme: "light" | "dark";
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
  setThemePreference: (next: "light" | "dark") => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);
const THEME_STORAGE_KEY = "carbsfit:theme";

function applyTheme(next: "light" | "dark") {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", next === "dark");
  document.documentElement.classList.toggle("light", next === "light");
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // ignore storage errors
  }
}

export function getAuthRedirectUrl(path = "/"): string {
  if (typeof window === "undefined") return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${window.location.origin}${clean}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  const queryClient = useQueryClient();

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const fetchProfile = useCallback(async (userId: string) => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      // Request extended columns; fall back cleanly if new migration isn't applied yet.
      let result = await supabase
        .from("profiles")
        .select(
          "id, email, full_name, avatar_url, onboarding_completed, primary_goal, activity_level, age, gender, height_cm, weight_kg, target_weight_kg, height_unit, weight_unit, water_goal_l, language, theme, notifications_enabled, workout_preferences",
        )
        .eq("id", userId)
        .maybeSingle();

      if (result.error && /column .* does not exist/i.test(result.error.message)) {
        const legacy = await supabase
          .from("profiles")
          .select(
            "id, email, full_name, onboarding_completed, primary_goal, activity_level, age, gender, height_cm, weight_kg, target_weight_kg, height_unit, weight_unit, language, theme, workout_preferences",
          )
          .eq("id", userId)
          .maybeSingle();
        if (legacy.error) throw legacy.error;
        const p = legacy.data
          ? ({
              ...legacy.data,
              avatar_url: null,
              water_goal_l: null,
              notifications_enabled: true,
            } as Profile)
          : null;
        setProfile(p);
        if (p?.theme === "dark" || p?.theme === "light") setTheme(p.theme);
        return p;
      }

      if (result.error) throw result.error;
      const p = (result.data as Profile | null) ?? null;
      setProfile(p);
      if (p?.theme === "dark" || p?.theme === "light") setTheme(p.theme);
      return p;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load your profile.";
      setProfileError(msg);
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, s) => {
      if (!mounted) return;
      setSession(s);

      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecovery(true);
      }

      if (s?.user) {
        if (event === "SIGNED_IN" || event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
          setTimeout(() => {
            if (mounted) void fetchProfile(s.user.id);
          }, 0);
        }
      } else {
        setProfile(null);
        setProfileError(null);
        setProfileLoading(false);
        queryClient.clear();
        try {
          localStorage.removeItem("carbsfit:state:v1");
        } catch {
          // ignore
        }
      }
    });

    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setProfileError(error.message);
        }
        setSession(data.session);
        if (data.session?.user) {
          await fetchProfile(data.session.user.id);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile, queryClient]);

  const refreshProfile = useCallback(async () => {
    if (session?.user) await fetchProfile(session.user.id);
  }, [fetchProfile, session?.user]);

  const setThemePreference = useCallback(
    async (next: "light" | "dark") => {
      setTheme(next);
      applyTheme(next);
      if (session?.user) {
        const { error } = await supabase
          .from("profiles")
          .update({ theme: next })
          .eq("id", session.user.id);
        if (!error) {
          setProfile((prev) => (prev ? { ...prev, theme: next } : prev));
        }
      }
    },
    [session?.user],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setPasswordRecovery(false);
    queryClient.clear();
  }, [queryClient]);

  return (
    <Ctx.Provider
      value={{
        user: session?.user ?? null,
        session,
        profile,
        loading,
        profileLoading,
        profileError,
        theme,
        passwordRecovery,
        clearPasswordRecovery: () => setPasswordRecovery(false),
        setThemePreference,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
};
