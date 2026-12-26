import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { computeTargets, type DailyTargets } from "@/lib/targets";

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";
export type Day = { day: string; calories: number; carbs: number; protein: number; water: number; steps: number; workout: number; meals: number };

const XP_PER_LEVEL = 800;
const TITLES = ["Carb Rookie", "Health Cadet", "Macro Mage", "Nutrition Ninja", "Fit Sentinel", "Lean Legend"];
export const titleForLevel = (l: number) => TITLES[Math.min(l, TITLES.length - 1)];
export const STEP_GOAL = 8000;

/** Local calendar date, YYYY-MM-DD. */
export const dayKey = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-CA");
};
const empty = (day: string): Day => ({ day, calories: 0, carbs: 0, protein: 0, water: 0, steps: 0, workout: 0, meals: 0 });

export function questsFor(d: Day, t: DailyTargets) {
  const over = d.day < dayKey();
  return [
    { id: "water", emoji: "💧", title: `Drink ${t.water}L water`, reward: 25, value: d.water, target: t.water, unit: "L", log: { kind: "water", amount: 0.25, label: "Log 250 ml" } },
    { id: "steps", emoji: "🚶", title: `Walk ${STEP_GOAL.toLocaleString()} steps`, reward: 50, value: d.steps, target: STEP_GOAL, unit: "steps", log: { kind: "steps", amount: 1000, label: "Log 1,000" } },
    { id: "workout", emoji: "🔥", title: `${t.workoutMin} min workout`, reward: 75, value: d.workout, target: t.workoutMin, unit: "min", log: { kind: "workout", amount: 5, label: "Log 5 min" } },
    { id: "meals", emoji: "🍳", title: "Scan 3 meals", reward: 30, value: d.meals, target: 3, unit: "meals", log: null },
    // A limit quest is only won once the day is over.
    { id: "carbs", emoji: "🥗", title: `Stay under ${t.carbs}g carbs`, reward: 100, value: d.carbs, target: t.carbs, unit: "g", log: null },
  ].map((q) => ({
    ...q,
    done: q.id === "carbs" ? over && d.meals >= 2 && d.carbs <= q.target : q.value >= q.target,
  }));
}
export type Quest = ReturnType<typeof questsFor>[number];

// XP is derived from logged data, so there is no XP value a client can overwrite.
const xpFor = (d: Day, t: DailyTargets) =>
  questsFor(d, t).reduce((s, q) => s + (q.done ? q.reward : 0), 0) +
  Math.min(d.meals, 5) * 10 + Math.min(d.workout, 120) * 5;

export function useGame() {
  const { user, profile } = useAuth();
  const targets = computeTargets(profile);
  const query = useQuery({
    queryKey: ["days", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("daily_totals").select("*").order("day", { ascending: false }).limit(1000);
      if (error) throw error;
      return data as Day[];
    },
  });
  const days = query.data ?? [];
  const byDay = new Map(days.map((d) => [d.day, d]));
  const today = byDay.get(dayKey()) ?? empty(dayKey());

  let streak = 0;
  for (let i = byDay.has(dayKey()) ? 0 : -1; byDay.has(dayKey(i)); i--) streak++;

  const xp = days.reduce((s, d) => s + xpFor(d, targets), 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = dayKey(i - 6);
    return { key, label: new Date(`${key}T12:00`).toLocaleDateString("en", { weekday: "narrow" }), xp: xpFor(byDay.get(key) ?? empty(key), targets) };
  });
  const badges = [
    { name: "First Scan", emoji: "📸", earned: days.some((d) => d.meals > 0) },
    { name: "Streak King", emoji: "🔥", earned: streak >= 7 },
    { name: "Carb Crusher", emoji: "🥗", earned: days.filter((d) => d.day < dayKey() && d.meals >= 2 && d.carbs <= targets.carbs).length >= 3 },
    { name: "Hydro Hero", emoji: "💧", earned: days.some((d) => d.water >= targets.water) },
    { name: "Iron Will", emoji: "💪", earned: days.filter((d) => d.workout >= targets.workoutMin).length >= 5 },
    { name: "Step Master", emoji: "👟", earned: days.some((d) => d.steps >= STEP_GOAL) },
  ];

  return {
    isError: query.isError, targets, today, streak, xp, week, badges,
    level: Math.floor(xp / XP_PER_LEVEL),
    xpToNext: XP_PER_LEVEL - (xp % XP_PER_LEVEL),
    levelPct: ((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100,
    quests: questsFor(today, targets),
  };
}

export function useLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { kind: string; amount: number; ref?: string }) => {
      const { error } = await supabase.from("activity_logs").insert({ ...v, day: dayKey() });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries(),
    onError: () => toast.error("Could not save. Please try again."),
  });
}
