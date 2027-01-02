import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  Activity,
  Bell,
  ChevronRight,
  Flame,
  Lock,
  LogOut,
  Moon,
  Pencil,
  RotateCcw,
  Ruler,
  Scale,
  Sun,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MobileShell } from "@/components/MobileShell";
import { AppHeader } from "@/components/ds/AppHeader";
import { ProfileCard } from "@/components/ds/ProfileCard";
import { ConfirmationDialog } from "@/components/ds/States";
import { supabase } from "@/integrations/supabase/client";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { titleForLevel, useGame } from "@/lib/store";
import {
  bmi as calcBmi,
  bmiCategory,
  computeTargets,
  formatHeight,
  formatWeight,
  NUTRITION_DISCLAIMER,
} from "@/lib/targets";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "Profile — CarbsFit" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, profile, theme, setThemePreference, refreshProfile, signOut } = useAuth();
  const { xp, level, streak, badges } = useGame();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [resetOpen, setResetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const targets = computeTargets(profile);
  const userBmi = calcBmi(profile);
  const bmiLabel = bmiCategory(userBmi);
  const earnedCount = badges.filter((b) => b.earned).length;

  const toggleNotifications = async () => {
    if (!user || !profile) return;
    const next = !profile.notifications_enabled;
    const { error } = await supabase
      .from("profiles")
      .update({ notifications_enabled: next })
      .eq("id", user.id);
    if (error) {
      toast.error("Could not update notification preference.");
      return;
    }
    await refreshProfile();
    toast.success(next ? "Reminders enabled" : "Reminders disabled");
  };

  const handleReset = async () => {
    if (!user || busy) return;
    setBusy(true);
    const results = await Promise.all([
      supabase.from("meals").delete().eq("user_id", user.id),
      supabase.from("activity_logs").delete().eq("user_id", user.id),
      supabase.from("workout_plans").delete().eq("user_id", user.id),
      supabase.from("chat_messages").delete().eq("user_id", user.id),
      supabase.from("meal_plan_entries").delete().eq("user_id", user.id),
    ]);
    setBusy(false);
    setResetOpen(false);
    if (results.some((r) => r.error && !/does not exist|schema cache/i.test(r.error.message))) {
      toast.error("Could not reset every record.");
    } else {
      toast.success("Progress data cleared");
    }
    await qc.invalidateQueries();
  };

  const handleDeleteAccount = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await apiClient.deleteAccount();
      await signOut();
      toast.success("Your account has been deleted");
      void navigate({ to: "/login" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete account.");
    } finally {
      setBusy(false);
      setDeleteOpen(false);
    }
  };

  return (
    <MobileShell>
      <AppHeader
        eyebrow="Account"
        title="Profile"
        right={
          <Link
            to="/profile/edit"
            aria-label="Edit profile"
            className="card-soft rounded-full px-3.5 py-2 text-xs font-semibold text-foreground inline-flex items-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit
          </Link>
        }
      />

      <main className="px-5 mt-3 space-y-5">
        <ProfileCard
          name={profile?.full_name || "CarbsFit Member"}
          email={user?.email ?? profile?.email}
          levelLabel={`${titleForLevel(level)} · Level ${level}`}
          streak={streak}
          xp={xp}
          badgesEarned={earnedCount}
          avatarUrl={profile?.avatar_url}
        />

        {/* Body stats & nutrition targets */}
        {profile && (
          <section className="card-soft rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Target className="w-4 h-4 text-[var(--lavender-ink)]" /> Targets & Stats
              </h2>
              {userBmi != null && (
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[var(--lavender-soft)] text-[var(--lavender-ink)]">
                  BMI {userBmi} · {bmiLabel}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <MiniStat icon={<Scale className="w-3.5 h-3.5" />} label="Weight" value={formatWeight(profile.weight_kg, profile.weight_unit)} />
              <MiniStat icon={<Target className="w-3.5 h-3.5" />} label="Target" value={formatWeight(profile.target_weight_kg, profile.weight_unit)} />
              <MiniStat icon={<Ruler className="w-3.5 h-3.5" />} label="Height" value={formatHeight(profile.height_cm, profile.height_unit)} />
              <MiniStat icon={<Activity className="w-3.5 h-3.5" />} label="Activity" value={profile.activity_level ?? "—"} />
              <MiniStat icon={<Flame className="w-3.5 h-3.5" />} label="Daily kcal" value={`${targets.calories.toLocaleString()} kcal`} />
              <MiniStat icon={<Trophy className="w-3.5 h-3.5" />} label="Macros" value={`${targets.protein}P · ${targets.carbs}C · ${targets.fat}F`} />
            </div>

            <p className="text-[10px] text-muted-foreground leading-relaxed">
              {NUTRITION_DISCLAIMER}
            </p>
          </section>
        )}

        {/* Badges */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-foreground px-1">Badges</h2>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2.5">
            {badges.map((b) => (
              <div
                key={b.name}
                className={`card-soft rounded-2xl p-3 text-center relative ${
                  b.earned ? "" : "opacity-65"
                }`}
              >
                {!b.earned && (
                  <Lock aria-hidden="true" className="absolute top-2 right-2 w-3 h-3 text-muted-foreground" />
                )}
                <div className={`text-2xl ${b.earned ? "" : "grayscale"}`} aria-hidden="true">
                  {b.emoji}
                </div>
                <p className="text-[10px] font-semibold text-foreground mt-1.5 leading-tight">
                  {b.name}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Settings */}
        <section className="card-soft rounded-3xl overflow-hidden divide-y divide-border">
          <Link to="/profile/edit" className="p-4 flex items-center gap-3 hover:bg-surface-elevated transition">
            <RowIcon icon={<Pencil className="w-4 h-4" />} />
            <span className="text-sm font-semibold text-foreground flex-1">Edit Profile & Goals</span>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </Link>
          <Link to="/progress" className="p-4 flex items-center gap-3 hover:bg-surface-elevated transition">
            <RowIcon icon={<TrendingUp className="w-4 h-4" />} />
            <span className="text-sm font-semibold text-foreground flex-1">Progress & Weight History</span>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </Link>
          <button
            type="button"
            onClick={() => void setThemePreference(theme === "dark" ? "light" : "dark")}
            className="w-full p-4 flex items-center gap-3 hover:bg-surface-elevated transition text-left"
          >
            <RowIcon icon={theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />} />
            <span className="text-sm font-semibold text-foreground flex-1">Appearance</span>
            <span className="text-xs font-medium text-muted-foreground capitalize">{theme}</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleNotifications()}
            className="w-full p-4 flex items-center gap-3 hover:bg-surface-elevated transition text-left"
          >
            <RowIcon icon={<Bell className="w-4 h-4" />} />
            <span className="text-sm font-semibold text-foreground flex-1">Daily Reminders</span>
            <span className="text-xs font-medium text-muted-foreground">
              {profile?.notifications_enabled ? "On" : "Off"}
            </span>
          </button>
        </section>

        {/* Danger / Account */}
        <section className="card-soft rounded-3xl overflow-hidden divide-y divide-border">
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="w-full p-4 flex items-center gap-3 hover:bg-surface-elevated transition text-left"
          >
            <RowIcon icon={<RotateCcw className="w-4 h-4" />} />
            <span className="text-sm font-semibold text-foreground flex-1">Reset Logged Data</span>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="w-full p-4 flex items-center gap-3 hover:bg-destructive/5 transition text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center">
              <Trash2 className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-destructive flex-1">Delete Account</span>
            <ChevronRight className="w-4 h-4 text-destructive/60" />
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              toast.success("Signed out");
              void navigate({ to: "/login" });
            }}
            className="w-full p-4 flex items-center gap-3 hover:bg-surface-elevated transition text-left"
          >
            <RowIcon icon={<LogOut className="w-4 h-4" />} />
            <span className="text-sm font-semibold text-foreground flex-1">Sign Out</span>
          </button>
        </section>
      </main>

      <ConfirmationDialog
        open={resetOpen}
        title="Reset all logged data?"
        description="This permanently deletes your meals, meal plans, workouts, activity logs, and coach messages. Your profile stays intact."
        confirmLabel="Reset Data"
        destructive
        busy={busy}
        onCancel={() => setResetOpen(false)}
        onConfirm={() => void handleReset()}
      />

      <ConfirmationDialog
        open={deleteOpen}
        title="Delete your account?"
        description="This permanently deletes your CarbsFit account and all associated data. This action cannot be undone."
        confirmLabel="Delete Forever"
        destructive
        busy={busy}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void handleDeleteAccount()}
      />
    </MobileShell>
  );
}

function RowIcon({ icon }: { icon: React.ReactNode }) {
  return (
    <div className="w-9 h-9 rounded-xl bg-surface-elevated text-muted-foreground flex items-center justify-center shrink-0">
      {icon}
    </div>
  );
}

function MiniStat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-surface-elevated p-3">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-xs font-bold text-foreground mt-1 capitalize truncate">{value}</p>
    </div>
  );
}
