import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { computeTargets, type DailyTargets } from "@/lib/targets";

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type Day = {
  day: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber: number;
  water: number;
  steps: number;
  workout: number;
  meals: number;
};

export type XpEntry = {
  id: string;
  day: string;
  event_key: string;
  amount: number;
  label: string;
  created_at: string;
};

export const XP_PER_LEVEL = 800;
const TITLES = [
  "Carb Rookie",
  "Health Cadet",
  "Macro Mage",
  "Nutrition Ninja",
  "Fit Sentinel",
  "Lean Legend",
];
export const titleForLevel = (l: number) => TITLES[Math.min(Math.max(0, l), TITLES.length - 1)];
export const STEP_GOAL = 8000;

/** Local calendar date, YYYY-MM-DD. */
export const dayKey = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-CA");
};

export const emptyDay = (day: string): Day => ({
  day,
  calories: 0,
  carbs: 0,
  protein: 0,
  fat: 0,
  fiber: 0,
  water: 0,
  steps: 0,
  workout: 0,
  meals: 0,
});

export function questsFor(d: Day, t: DailyTargets) {
  const over = d.day < dayKey();
  return [
    {
      id: "water",
      emoji: "💧",
      title: `Drink ${t.water}L water`,
      reward: 25,
      value: Math.round(d.water * 100) / 100,
      target: t.water,
      unit: "L",
      log: { kind: "water" as const, amount: 0.25, label: "+250 ml" },
    },
    {
      id: "steps",
      emoji: "🚶",
      title: `Walk ${STEP_GOAL.toLocaleString()} steps`,
      reward: 50,
      value: d.steps,
      target: STEP_GOAL,
      unit: "steps",
      log: { kind: "steps" as const, amount: 1000, label: "+1,000" },
    },
    {
      id: "workout",
      emoji: "🔥",
      title: `${t.workoutMin} min workout`,
      reward: 75,
      value: d.workout,
      target: t.workoutMin,
      unit: "min",
      log: { kind: "workout" as const, amount: 5, label: "+5 min" },
    },
    {
      id: "meals",
      emoji: "🍽️",
      title: "Log 3 meals",
      reward: 30,
      value: d.meals,
      target: 3,
      unit: "meals",
      log: null,
    },
    {
      id: "carbs",
      emoji: "🥗",
      title: `Stay under ${t.carbs}g carbs`,
      reward: 100,
      value: d.carbs,
      target: t.carbs,
      unit: "g",
      log: null,
    },
  ].map((q) => ({
    ...q,
    done: q.id === "carbs" ? over && d.meals >= 2 && d.carbs <= q.target : q.value >= q.target,
  }));
}
export type Quest = ReturnType<typeof questsFor>[number];

// Fallback calculation used ONLY when reading pre-migration databases without xp_ledger.
export const fallbackXpForDay = (d: Day, t: DailyTargets) =>
  questsFor(d, t).reduce((s, q) => s + (q.done ? q.reward : 0), 0) +
  Math.min(d.meals, 5) * 10 +
  Math.min(Math.floor(d.workout / 5), 24) * 25;

export function computeStreak(days: Day[]): number {
  const active = new Set(
    days.filter((d) => d.meals > 0 || d.water > 0 || d.steps > 0 || d.workout > 0).map((d) => d.day),
  );
  let streak = 0;
  for (let i = active.has(dayKey()) ? 0 : -1; active.has(dayKey(i)); i--) {
    streak++;
  }
  return streak;
}

export async function syncXpSafe(day: string = dayKey()): Promise<void> {
  try {
    await supabase.rpc("sync_daily_xp", { p_day: day });
  } catch {
    // Migration may not be applied yet; caller handles gracefully.
  }
}

export function useGame() {
  const { user, profile } = useAuth();
  const targets = computeTargets(profile);

  const daysQuery = useQuery({
    queryKey: ["days", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_totals")
        .select("*")
        .order("day", { ascending: false })
        .limit(365);
      if (error) throw error;
      return (data as Partial<Day>[]).map((r) => ({
        ...emptyDay(r.day ?? dayKey()),
        ...r,
        fat: r.fat ?? 0,
        fiber: r.fiber ?? 0,
      }));
    },
  });

  const ledgerQuery = useQuery({
    queryKey: ["xp_ledger", user?.id],
    enabled: !!user,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("xp_ledger")
        .select("id, day, event_key, amount, label, created_at")
        .order("day", { ascending: false })
        .limit(1000);
      if (error) return null; // Table may not exist prior to migration.
      return data as XpEntry[];
    },
  });

  const days = daysQuery.data ?? [];
  const byDay = new Map(days.map((d) => [d.day, d]));
  const today = byDay.get(dayKey()) ?? emptyDay(dayKey());
  const streak = computeStreak(days);

  const hasLedger = Array.isArray(ledgerQuery.data);
  const xpByDay = new Map<string, number>();
  if (hasLedger && ledgerQuery.data!.length > 0) {
    for (const row of ledgerQuery.data!) {
      xpByDay.set(row.day, (xpByDay.get(row.day) ?? 0) + row.amount);
    }
  } else {
    for (const d of days) {
      xpByDay.set(d.day, fallbackXpForDay(d, targets));
    }
  }

  const xp = hasLedger && ledgerQuery.data!.length > 0
    ? ledgerQuery.data!.reduce((s, r) => s + r.amount, 0)
    : days.reduce((s, d) => s + fallbackXpForDay(d, targets), 0);

  const week = Array.from({ length: 7 }, (_, i) => {
    const key = dayKey(i - 6);
    const dayData = byDay.get(key) ?? emptyDay(key);
    return {
      key,
      label: new Date(`${key}T12:00:00`).toLocaleDateString("en", { weekday: "short" }).slice(0, 3),
      xp: xpByDay.get(key) ?? 0,
      calories: dayData.calories,
      water: dayData.water,
      workout: dayData.workout,
      protein: dayData.protein,
      carbs: dayData.carbs,
      fat: dayData.fat,
    };
  });

  const weeklyXp = week.reduce((s, w) => s + w.xp, 0);
  const weeklyWorkouts = week.filter((w) => w.workout > 0).length;

  const badges = [
    { name: "First Meal", emoji: "🥗", desc: "Log your first meal", earned: days.some((d) => d.meals > 0) },
    { name: "7-Day Streak", emoji: "🔥", desc: "Stay active 7 days straight", earned: streak >= 7 },
    {
      name: "Carb Balance",
      emoji: "🎯",
      desc: "3 days within carb target",
      earned: days.filter((d) => d.day < dayKey() && d.meals >= 2 && d.carbs <= targets.carbs).length >= 3,
    },
    { name: "Hydro Hero", emoji: "💧", desc: "Meet your hydration goal", earned: days.some((d) => d.water >= targets.water) },
    {
      name: "Consistency",
      emoji: "💪",
      desc: "Hit 5 workout goals",
      earned: days.filter((d) => d.workout >= targets.workoutMin).length >= 5,
    },
    { name: "Step Master", emoji: "👟", desc: "Walk 8,000 steps in a day", earned: days.some((d) => d.steps >= STEP_GOAL) },
  ];

  const weeklyChallenges = [
    {
      id: "wk-workouts",
      title: "Train 4 days this week",
      value: weeklyWorkouts,
      target: 4,
      unit: "days",
      done: weeklyWorkouts >= 4,
    },
    {
      id: "wk-xp",
      title: "Earn 500 XP this week",
      value: weeklyXp,
      target: 500,
      unit: "XP",
      done: weeklyXp >= 500,
    },
  ];

  const level = Math.floor(xp / XP_PER_LEVEL);
  return {
    isLoading: daysQuery.isLoading,
    isError: daysQuery.isError,
    refetch: () => {
      daysQuery.refetch();
      ledgerQuery.refetch();
    },
    targets,
    days,
    today,
    streak,
    xp,
    weeklyXp,
    xpLedgerActive: hasLedger,
    xpHistory: (ledgerQuery.data ?? []).slice(0, 12),
    week,
    badges,
    weeklyChallenges,
    level,
    xpToNext: XP_PER_LEVEL - (xp % XP_PER_LEVEL),
    levelPct: ((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100,
    quests: questsFor(today, targets),
  };
}

export function useLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { kind: "water" | "steps" | "workout"; amount: number; ref?: string; day?: string }) => {
      const targetDay = v.day ?? dayKey();
      const { error } = await supabase
        .from("activity_logs")
        .insert({ kind: v.kind, amount: v.amount, ref: v.ref ?? null, day: targetDay });
      if (error) throw error;
      await syncXpSafe(targetDay);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["days"] });
      qc.invalidateQueries({ queryKey: ["xp_ledger"] });
      qc.invalidateQueries({ queryKey: ["plan"] });
    },
    onError: (err) => {
      const msg = err instanceof Error && err.message.includes("duplicate")
        ? "Already logged for today."
        : "Could not save activity. Please try again.";
      toast.error(msg);
    },
  });
}
