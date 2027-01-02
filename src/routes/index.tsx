import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Plus,
  ScanLine,
  Sparkles,
  TrendingUp,
  Trophy,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { MobileShell } from "@/components/MobileShell";
import { NutritionProgressRing } from "@/components/ds/NutritionProgressRing";
import { MacroProgressCard } from "@/components/ds/MacroProgressCard";
import { DailyMealSection } from "@/components/ds/DailyMealSection";
import { ConfirmationDialog, ErrorState } from "@/components/ds/States";
import type { MealItem } from "@/components/ds/MealCard";
import { MealEditorDialog } from "@/components/MealEditorDialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { dayKey, titleForLevel, useGame, useLog, type MealType } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CarbsFit — Daily Nutrition & Fitness" },
      {
        name: "description",
        content: "Your daily calories, macros, meal diary, hydration, and workout dashboard.",
      },
    ],
  }),
  component: Dashboard,
});

function greetingForHour() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function Dashboard() {
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const game = useGame();
  const log = useLog();
  const today = dayKey();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorType, setEditorType] = useState<MealType>("breakfast");
  const [editingMeal, setEditingMeal] = useState<MealItem | null>(null);
  const [deletingMeal, setDeletingMeal] = useState<MealItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showNotif, setShowNotif] = useState(false);

  const mealsQuery = useQuery({
    queryKey: ["meals_today", user?.id, today],
    enabled: !!user,
    queryFn: async () => {
      const result = await supabase
        .from("meals")
        .select("id, day, name, calories, carbs, protein, fat, fiber, portion, score, meal_type, servings, image_url, is_ai_estimate, created_at")
        .eq("day", today)
        .order("created_at", { ascending: true });

      if (result.error && /column .* does not exist/i.test(result.error.message)) {
        const legacy = await supabase
          .from("meals")
          .select("id, day, name, calories, carbs, protein, fat, fiber, portion, score, created_at")
          .eq("day", today)
          .order("created_at", { ascending: true });
        if (legacy.error) throw legacy.error;
        return (legacy.data ?? []).map((m) => ({
          ...m,
          meal_type: "snack",
          servings: 1,
          image_url: null,
          is_ai_estimate: false,
        })) as MealItem[];
      }

      if (result.error) throw result.error;
      return (result.data ?? []) as MealItem[];
    },
  });

  const planQuery = useQuery({
    queryKey: ["plan", user?.id, today],
    enabled: !!user,
    queryFn: async () => {
      const [p, logs] = await Promise.all([
        supabase.from("workout_plans").select("plan").eq("day", today).maybeSingle(),
        supabase.from("activity_logs").select("ref").eq("day", today).eq("kind", "workout"),
      ]);
      if (p.error) return null;
      const plan = p.data?.plan as { id?: number; title?: string; exercises?: { durationMin?: number }[] } | undefined;
      if (!plan?.title) return null;
      const refs = new Set((logs.data ?? []).map((r) => r.ref));
      const totalExercises = plan.exercises?.length ?? 0;
      const completedExercises = Array.from({ length: totalExercises }).filter((_, idx) =>
        refs.has(`ex:${plan.id}:${idx}`),
      ).length;
      return { title: plan.title, totalExercises, completedExercises };
    },
  });

  const firstName = profile?.full_name?.trim().split(/\s+/)[0] || "there";
  const formattedDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  const meals = mealsQuery.data ?? [];
  const grouped: Record<MealType, MealItem[]> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  };
  for (const m of meals) {
    const key = (
      m.meal_type === "breakfast" || m.meal_type === "lunch" || m.meal_type === "dinner"
        ? m.meal_type
        : "snack"
    ) as MealType;
    grouped[key].push(m);
  }

  // Sum macros from today's actual meal rows so fat/fiber work even pre-migration.
  const consumedCalories = meals.reduce((s, m) => s + m.calories, 0);
  const consumedProtein = meals.reduce((s, m) => s + m.protein, 0);
  const consumedCarbs = meals.reduce((s, m) => s + m.carbs, 0);
  const consumedFat = meals.reduce((s, m) => s + m.fat, 0);

  const openAdd = (type: MealType) => {
    setEditingMeal(null);
    setEditorType(type);
    setEditorOpen(true);
  };

  const openEdit = (meal: MealItem) => {
    setEditingMeal(meal);
    setEditorType((meal.meal_type as MealType) || "snack");
    setEditorOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingMeal) return;
    setDeleting(true);
    const { error } = await supabase.from("meals").delete().eq("id", deletingMeal.id);
    setDeleting(false);
    if (error) {
      toast.error("Could not delete meal.");
      return;
    }
    toast.success("Meal removed");
    setDeletingMeal(null);
    void qc.invalidateQueries();
  };

  const waterPct = Math.min(100, (game.today.water / Math.max(0.1, game.targets.water)) * 100);
  const pendingReminders = [
    ...(game.today.water < game.targets.water
      ? [`${Math.max(0, game.targets.water - game.today.water).toFixed(1)}L water left for today's hydration goal.`]
      : []),
    ...(meals.length === 0 ? ["Log your first meal to start tracking today's calories."] : []),
    ...(game.today.workout < game.targets.workoutMin
      ? [`${game.targets.workoutMin - game.today.workout} min left on today's workout target.`]
      : []),
  ];

  return (
    <MobileShell>
      {/* A. Header */}
      <header className="px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-3">
        <Link to="/profile" className="flex items-center gap-3 min-w-0">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={firstName}
              className="w-11 h-11 rounded-2xl object-cover shrink-0 bg-[var(--lavender-soft)]"
            />
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-[var(--lavender-soft)] text-[var(--lavender-ink)] flex items-center justify-center font-bold text-base shrink-0">
              {firstName[0]?.toUpperCase() ?? "U"}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">{formattedDate}</p>
            <h1 className="text-lg font-bold text-foreground truncate leading-tight">
              {greetingForHour()}, {firstName}
            </h1>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setShowNotif((v) => !v)}
          aria-label="Daily reminders"
          className="relative w-10 h-10 rounded-full card-soft flex items-center justify-center text-foreground shrink-0"
        >
          <Bell className="w-4 h-4" />
          {pendingReminders.length > 0 && (
            <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--peach)]" />
          )}
        </button>
      </header>

      <main className="px-5 space-y-5 mt-1">
        {showNotif && (
          <div className="card-soft rounded-3xl p-4 space-y-2 animate-pop">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-foreground uppercase tracking-wide">
                Today's reminders
              </p>
              <button
                type="button"
                onClick={() => setShowNotif(false)}
                className="text-xs text-muted-foreground font-medium"
              >
                Dismiss
              </button>
            </div>
            {pendingReminders.length === 0 ? (
              <p className="text-xs text-[var(--mint-ink)]">All caught up for today!</p>
            ) : (
              pendingReminders.map((r, i) => (
                <p key={i} className="text-xs text-muted-foreground leading-relaxed">
                  • {r}
                </p>
              ))
            )}
          </div>
        )}

        {(game.isError || mealsQuery.isError) && (
          <ErrorState
            message="Some daily nutrition records could not be loaded."
            onRetry={() => {
              game.refetch();
              void mealsQuery.refetch();
            }}
          />
        )}

        {/* B & C. Daily nutrition tracker + macronutrients */}
        <section className="card-soft rounded-[2rem] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-foreground">Daily Nutrition</h2>
              <p className="text-xs text-muted-foreground">
                Target {game.targets.calories.toLocaleString()} kcal
              </p>
            </div>
            <Link
              to="/progress"
              className="text-xs font-semibold text-foreground bg-surface-elevated px-3 py-1.5 rounded-full inline-flex items-center gap-1"
            >
              Trends <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex items-center justify-between gap-4">
            <NutritionProgressRing
              consumed={consumedCalories}
              target={game.targets.calories}
              size={146}
              strokeWidth={12}
              color="var(--lavender)"
            />

            <div className="flex-1 space-y-2.5 min-w-0">
              <div className="rounded-2xl bg-surface-elevated px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-muted-foreground">Consumed</p>
                <p className="text-lg font-bold text-foreground tabular-nums">
                  {consumedCalories.toLocaleString()} <span className="text-xs font-normal text-muted-foreground">kcal</span>
                </p>
              </div>
              <div className="rounded-2xl bg-surface-elevated px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-muted-foreground">Goal</p>
                <p className="text-lg font-bold text-foreground tabular-nums">
                  {game.targets.calories.toLocaleString()} <span className="text-xs font-normal text-muted-foreground">kcal</span>
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mt-5">
            <MacroProgressCard
              label="Protein"
              consumed={consumedProtein}
              target={game.targets.protein}
              tone="lavender"
            />
            <MacroProgressCard
              label="Fat"
              consumed={consumedFat}
              target={game.targets.fat}
              tone="peach"
            />
            <MacroProgressCard
              label="Carbs"
              consumed={consumedCarbs}
              target={game.targets.carbs}
              tone="mint"
            />
          </div>
        </section>

        {/* G. Quick navigation shortcuts */}
        <section className="flex gap-2.5 overflow-x-auto pb-1 -mx-5 px-5 no-scrollbar">
          <Shortcut to="/meals" icon={<UtensilsCrossed className="w-4 h-4" />} label="Meals" bg="bg-[var(--peach-soft)]" ink="text-[var(--peach-ink)]" />
          <Shortcut to="/scan" icon={<ScanLine className="w-4 h-4" />} label="Scanner" bg="bg-[var(--lavender-soft)]" ink="text-[var(--lavender-ink)]" />
          <Shortcut to="/workout" icon={<Dumbbell className="w-4 h-4" />} label="Workout" bg="bg-[var(--mint-soft)]" ink="text-[var(--mint-ink)]" />
          <Shortcut to="/coach" icon={<Sparkles className="w-4 h-4" />} label="AI Coach" bg="bg-[var(--sky-soft)]" ink="text-[var(--sky-ink)]" />
          <Shortcut to="/progress" icon={<TrendingUp className="w-4 h-4" />} label="Progress" bg="bg-[var(--lavender-soft)]" ink="text-[var(--lavender-ink)]" />
        </section>

        {/* D. Daily Food Diary */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-bold text-foreground">Today's Food Diary</h2>
            <Link
              to="/meals"
              className="text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5"
            >
              Meal Planner <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="card-soft rounded-3xl p-4 space-y-4">
            {(["breakfast", "lunch", "dinner", "snack"] as MealType[]).map((t) => (
              <DailyMealSection
                key={t}
                mealType={t}
                meals={grouped[t]}
                onAdd={() => openAdd(t)}
                onEdit={openEdit}
                onDelete={(m) => setDeletingMeal(m)}
              />
            ))}
          </div>
        </section>

        {/* E. Water Tracker */}
        <section className="card-soft rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[var(--sky-soft)] text-[var(--sky-ink)] flex items-center justify-center">
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">Water Intake</h2>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {game.today.water.toFixed(2)} / {game.targets.water} L
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={log.isPending}
                onClick={() => log.mutate({ kind: "water", amount: 0.25 })}
                className="rounded-xl bg-[var(--sky-soft)] text-[var(--sky-ink)] px-3 py-2 text-xs font-bold inline-flex items-center gap-1 active:scale-95 transition disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" /> 250ml
              </button>
              <button
                type="button"
                disabled={log.isPending}
                onClick={() => log.mutate({ kind: "water", amount: 0.5 })}
                className="rounded-xl bg-primary text-primary-foreground px-3 py-2 text-xs font-bold active:scale-95 transition disabled:opacity-50"
              >
                +500ml
              </button>
            </div>
          </div>
          <div className="mt-4 h-2.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--sky)] transition-all duration-500"
              style={{ width: `${waterPct}%` }}
            />
          </div>
        </section>

        {/* F. Fitness & Gamification (secondary) */}
        <section className="grid gap-3 md:grid-cols-2">
          <Link to="/workout" className="card-soft rounded-3xl p-4 block active:scale-[0.99] transition">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[var(--mint-soft)] text-[var(--mint-ink)] flex items-center justify-center shrink-0">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                    Today's Workout
                  </p>
                  <p className="text-sm font-bold text-foreground truncate">
                    {planQuery.data?.title ?? "Build your daily workout"}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {game.today.workout} / {game.targets.workoutMin} min
                    {planQuery.data
                      ? ` · ${planQuery.data.completedExercises}/${planQuery.data.totalExercises} moves`
                      : ""}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </div>
          </Link>

          <Link to="/quests" className="card-soft rounded-3xl p-4 block active:scale-[0.99] transition">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-[var(--peach-soft)] text-[var(--peach-ink)] flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                    Level {game.level} · {titleForLevel(game.level)}
                  </p>
                  <p className="text-sm font-bold text-foreground tabular-nums">
                    {game.xp.toLocaleString()} XP
                  </p>
                  <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
                    <Flame className="w-3 h-3 text-[var(--peach-ink)]" /> {game.streak} day streak ·{" "}
                    {game.xpToNext} XP to next
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </div>
          </Link>
        </section>
      </main>

      <MealEditorDialog
        open={editorOpen}
        initialMeal={editingMeal}
        defaultMealType={editorType}
        day={today}
        onClose={() => setEditorOpen(false)}
        onSaved={() => void qc.invalidateQueries()}
      />

      <ConfirmationDialog
        open={!!deletingMeal}
        title="Remove this meal?"
        description={
          deletingMeal
            ? `"${deletingMeal.name}" (${deletingMeal.calories} kcal) will be removed from today's diary.`
            : ""
        }
        confirmLabel="Remove"
        destructive
        busy={deleting}
        onCancel={() => setDeletingMeal(null)}
        onConfirm={() => void confirmDelete()}
      />
    </MobileShell>
  );
}

function Shortcut({
  to,
  icon,
  label,
  bg,
  ink,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  bg: string;
  ink: string;
}) {
  return (
    <Link
      to={to as never}
      className="card-soft rounded-2xl px-3.5 py-2.5 flex items-center gap-2 shrink-0 active:scale-95 transition"
    >
      <span className={`w-7 h-7 rounded-xl ${bg} ${ink} flex items-center justify-center`}>
        {icon}
      </span>
      <span className="text-xs font-semibold text-foreground whitespace-nowrap">{label}</span>
    </Link>
  );
}
