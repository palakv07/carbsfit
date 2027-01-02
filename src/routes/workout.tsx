import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Clock,
  Dumbbell,
  Flame,
  History,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { MobileShell } from "@/components/MobileShell";
import { AppHeader } from "@/components/ds/AppHeader";
import { WorkoutCard } from "@/components/ds/WorkoutCard";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { apiClient, type WorkoutPlanResponse } from "@/lib/api-client";
import { dayKey, useGame, useLog, type ActivityLevel } from "@/lib/store";

export const Route = createFileRoute("/workout")({
  head: () => ({ meta: [{ title: "Workout — CarbsFit" }] }),
  component: WorkoutPage,
});

const LEVELS: { id: ActivityLevel; label: string; desc: string }[] = [
  { id: "sedentary", label: "Light", desc: "Mostly sitting" },
  { id: "light", label: "Easy", desc: "Short walks" },
  { id: "moderate", label: "Active", desc: "Regular moves" },
  { id: "active", label: "Intense", desc: "Hard training" },
];

const GOALS = [15, 25, 35, 45, 60];

function WorkoutPage() {
  const { user, profile } = useAuth();
  const { targets, today } = useGame();
  const qc = useQueryClient();
  const day = dayKey();

  const [level, setLevel] = useState<ActivityLevel | null>(null);
  const [goalChoice, setGoal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  // Rest timer (background-safe via wall-clock endAt)
  const [restEndAt, setRestEndAt] = useState<number | null>(null);
  const [restRemaining, setRestRemaining] = useState(0);

  const fromProfile: Record<string, ActivityLevel> = {
    beginner: "sedentary",
    "lightly active": "light",
    "moderately active": "moderate",
    "very active": "active",
  };
  const activityLevel =
    level ?? fromProfile[profile?.activity_level?.toLowerCase() ?? ""] ?? "moderate";
  const goal = goalChoice ?? targets.workoutMin;

  const savedQuery = useQuery({
    queryKey: ["plan", user?.id, day, "full"],
    enabled: !!user,
    queryFn: async () => {
      const [p, logs, history] = await Promise.all([
        supabase.from("workout_plans").select("plan").eq("day", day).maybeSingle(),
        supabase.from("activity_logs").select("ref").eq("day", day).eq("kind", "workout"),
        supabase
          .from("activity_logs")
          .select("day, amount")
          .eq("kind", "workout")
          .order("day", { ascending: false })
          .limit(30),
      ]);
      if (p.error) throw p.error;
      const byDay = new Map<string, number>();
      for (const row of history.data ?? []) {
        byDay.set(row.day, (byDay.get(row.day) ?? 0) + Number(row.amount));
      }
      return {
        plan: p.data?.plan as unknown as WorkoutPlanResponse | undefined,
        refs: new Set((logs.data ?? []).map((l) => l.ref).filter(Boolean)),
        history: Array.from(byDay.entries())
          .slice(0, 7)
          .map(([d, mins]) => ({ day: d, mins })),
      };
    },
  });

  // Update rest timer from wall-clock timestamp so backgrounding Android doesn't freeze it.
  useEffect(() => {
    if (!restEndAt) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((restEndAt - Date.now()) / 1000));
      setRestRemaining(left);
      if (left === 0) setRestEndAt(null);
    };
    tick();
    const id = setInterval(tick, 500);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [restEndAt]);

  const rawPlan = savedQuery.data?.plan;
  const plan = rawPlan
    ? {
        ...rawPlan,
        totalMinutes: rawPlan.exercises.reduce((n, e) => n + e.durationMin, 0),
        exercises: rawPlan.exercises.map((e, i) => {
          const ref = `ex:${rawPlan.id}:${i}`;
          return { ...e, ref, done: savedQuery.data!.refs.has(ref) };
        }),
      }
    : null;

  const doneMin = plan?.exercises.filter((e) => e.done).reduce((a, e) => a + e.durationMin, 0) ?? 0;
  const planPct = plan && plan.totalMinutes > 0 ? Math.min(100, (doneMin / plan.totalMinutes) * 100) : 0;

  const onGenerate = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await apiClient.generateWorkout({ day, activityLevel, goalMinutes: goal });
      await qc.invalidateQueries({ queryKey: ["plan"] });
      toast.success("Personalized workout ready");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate workout.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <MobileShell>
      <AppHeader
        eyebrow="Training"
        title="Daily Workout"
        subtitle="Personalized to your goals & today's meals"
      />

      <main className="px-5 mt-3 space-y-4">
        {/* Activity selector */}
        <section className="card-soft rounded-3xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--lavender-ink)]" />
            <h2 className="text-sm font-bold text-foreground">Activity Level</h2>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {LEVELS.map((l) => {
              const active = activityLevel === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLevel(l.id)}
                  className={`rounded-2xl py-2.5 px-1.5 text-center transition ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "bg-surface-elevated text-foreground"
                  }`}
                >
                  <p className="text-xs font-bold">{l.label}</p>
                  <p className={`text-[9px] mt-0.5 ${active ? "opacity-80" : "text-muted-foreground"}`}>
                    {l.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Duration goal */}
        <section className="card-soft rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[var(--mint-ink)]" />
              <h2 className="text-sm font-bold text-foreground">Session Duration</h2>
            </div>
            <span className="text-xs font-bold text-foreground bg-[var(--mint-soft)] text-[var(--mint-ink)] px-2.5 py-1 rounded-full">
              {goal} min
            </span>
          </div>
          <input
            type="range"
            aria-label="Workout duration goal"
            min={5}
            max={120}
            step={5}
            value={goal}
            onChange={(e) => setGoal(Number(e.target.value))}
            className="w-full accent-[#12121a]"
          />
          <div className="grid grid-cols-5 gap-1.5">
            {GOALS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGoal(g)}
                className={`rounded-xl py-1.5 text-xs font-semibold transition ${
                  goal === g ? "bg-primary text-primary-foreground" : "bg-surface-elevated text-muted-foreground"
                }`}
              >
                {g}m
              </button>
            ))}
          </div>
          <div className="pt-1 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Completed today</span>
            <span className="font-semibold text-foreground tabular-nums">
              {today.workout} / {goal} min
            </span>
          </div>
        </section>

        <button
          type="button"
          onClick={() => void onGenerate()}
          disabled={loading}
          className="w-full rounded-2xl bg-primary text-primary-foreground py-4 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {loading ? "Building your workout…" : plan ? "Regenerate AI Plan" : "Generate AI Workout"}
        </button>

        {/* Rest timer */}
        <section className="card-soft rounded-3xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-foreground">Rest Timer</p>
            <p className="text-[11px] text-muted-foreground">
              {restRemaining > 0 ? `Resting: ${restRemaining}s remaining` : "Quick break between exercises"}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {restRemaining > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setRestEndAt(null);
                  setRestRemaining(0);
                }}
                className="rounded-xl bg-[var(--peach-soft)] text-[var(--peach-ink)] px-3 py-2 text-xs font-bold inline-flex items-center gap-1"
              >
                <Pause className="w-3.5 h-3.5" /> Stop
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setRestEndAt(Date.now() + 30_000)}
                  className="rounded-xl bg-surface-elevated text-foreground px-3 py-2 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3" /> 30s
                </button>
                <button
                  type="button"
                  onClick={() => setRestEndAt(Date.now() + 60_000)}
                  className="rounded-xl bg-surface-elevated text-foreground px-3 py-2 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3" /> 60s
                </button>
              </>
            )}
          </div>
        </section>

        {plan && (
          <section className="space-y-3">
            <div className="card-soft rounded-3xl p-5">
              <span className="text-[10px] font-bold tracking-wider uppercase text-[var(--lavender-ink)] bg-[var(--lavender-soft)] px-2.5 py-1 rounded-full">
                {plan.focus}
              </span>
              <h2 className="text-lg font-bold text-foreground mt-2.5">{plan.title}</h2>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{plan.summary}</p>
              <div className="grid grid-cols-3 gap-2 mt-4">
                <MiniStat icon={Clock} label="Planned" value={`${plan.totalMinutes}m`} />
                <MiniStat icon={Flame} label="Est. Burn" value={`~${plan.estCaloriesBurn}`} />
                <MiniStat icon={Zap} label="Done" value={`${doneMin}m`} />
              </div>
              <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-[var(--mint)] rounded-full transition-all duration-500"
                  style={{ width: `${planPct}%` }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground mt-2">
                Calorie burn values are rough AI estimates and not measured expenditure.
              </p>
            </div>

            <div className="space-y-2.5">
              {plan.exercises.map((ex) => (
                <ExerciseTimerCard key={ex.ref} ex={ex} />
              ))}
            </div>

            {plan.motivation && (
              <div className="card-soft rounded-2xl p-3.5 text-xs text-center text-muted-foreground">
                {plan.motivation}
              </div>
            )}
          </section>
        )}

        {/* Recent workout history */}
        {(savedQuery.data?.history.length ?? 0) > 0 && (
          <section className="card-soft rounded-3xl p-4 space-y-2.5">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <History className="w-4 h-4 text-muted-foreground" /> Recent Activity
            </h2>
            <div className="space-y-1.5">
              {savedQuery.data!.history.map((h) => (
                <div
                  key={h.day}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-border last:border-b-0"
                >
                  <span className="text-muted-foreground font-medium">
                    {new Date(`${h.day}T12:00:00`).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                  <span className="font-bold text-foreground tabular-nums inline-flex items-center gap-1">
                    <Dumbbell className="w-3 h-3 text-[var(--mint-ink)]" /> {h.mins} min
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </MobileShell>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-surface-elevated p-2.5 text-center">
      <Icon className="w-3.5 h-3.5 mx-auto text-muted-foreground" />
      <p className="text-sm font-bold text-foreground mt-0.5 tabular-nums">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

function ExerciseTimerCard({
  ex,
}: {
  ex: WorkoutPlanResponse["exercises"][number] & { ref: string; done: boolean };
}) {
  const totalSec = ex.durationMin * 60;
  const [remaining, setRemaining] = useState(totalSec);
  const [running, setRunning] = useState(false);
  const endAtRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const log = useLog();
  const qc = useQueryClient();

  const markComplete = () => {
    if (ex.done || log.isPending || completedRef.current) return;
    completedRef.current = true;
    log.mutate(
      { kind: "workout", amount: ex.durationMin, ref: ex.ref },
      {
        onSuccess: () => toast.success(`${ex.name} completed!`),
        onError: () => {
          completedRef.current = false;
        },
      },
    );
  };

  // Wall-clock timer stays accurate even when Android WebView enters background.
  useEffect(() => {
    if (!running) {
      endAtRef.current = null;
      return;
    }
    if (!endAtRef.current) {
      endAtRef.current = Date.now() + remaining * 1000;
    }
    const sync = () => {
      if (!endAtRef.current) return;
      const left = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        setRunning(false);
        endAtRef.current = null;
        markComplete();
      }
    };
    const id = setInterval(sync, 500);
    const onVis = () => {
      if (document.visibilityState === "visible") sync();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleDone = async () => {
    setRunning(false);
    endAtRef.current = null;
    if (!ex.done) {
      markComplete();
      return;
    }
    const { error } = await supabase
      .from("activity_logs")
      .delete()
      .eq("ref", ex.ref)
      .eq("day", dayKey());
    if (error) {
      toast.error("Could not undo exercise.");
      return;
    }
    completedRef.current = false;
    setRemaining(totalSec);
    await qc.invalidateQueries();
  };

  const resetTimer = () => {
    setRunning(false);
    endAtRef.current = null;
    setRemaining(totalSec);
  };

  const add15 = () => {
    if (running && endAtRef.current) {
      endAtRef.current += 15_000;
    }
    setRemaining((r) => Math.min(totalSec * 2, r + 15));
  };

  return (
    <WorkoutCard
      name={ex.name}
      emoji={ex.emoji}
      reason={ex.reason}
      durationMin={ex.durationMin}
      intensity={ex.intensity}
      done={ex.done}
      running={running}
      remainingSec={remaining}
      totalSec={totalSec}
      xpReward={ex.durationMin * 5}
      onToggleDone={() => void toggleDone()}
      onToggleTimer={() => {
        if (running) {
          setRunning(false);
          endAtRef.current = null;
        } else if (remaining > 0) {
          endAtRef.current = Date.now() + remaining * 1000;
          setRunning(true);
        }
      }}
      onResetTimer={resetTimer}
      onAdd15={add15}
    />
  );
}
