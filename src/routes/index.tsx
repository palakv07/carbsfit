import { createFileRoute, Link } from "@tanstack/react-router";
import { MobileShell } from "@/components/MobileShell";
import {
  Bell, Flame, Droplets, Dumbbell, Apple, ChevronRight,
  Trophy, Zap, Sparkles, Target,
} from "lucide-react";
import { useGame, dayKey, titleForLevel } from "@/lib/store";
import { QuestList } from "@/components/QuestList";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CarbsFit — Fit Carb Quest" },
      { name: "description", content: "Turn fitness into a quest. Track Indian meals, beat carb cravings, level up your health." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  return (
    <MobileShell>
      <Header />
      <main className="px-5 pt-4 grid gap-5 md:grid-cols-2 md:items-start">
        <LevelCard />
        <GoalCard />
        <StatsGrid />
        <div className="md:col-span-2"><DailyQuests /></div>
        <WeeklyChart />
        <CoachNudge />
        <WorkoutSection />
      </main>
    </MobileShell>
  );
}

function GoalCard() {
  const { profile } = useAuth();
  if (!profile?.weight_kg || !profile?.target_weight_kg) return null;
  const start = Number(profile.weight_kg);
  const target = Number(profile.target_weight_kg);
  const diff = start - target;
  const losing = diff > 0;
  return (
    <div className="glass rounded-3xl p-4 flex items-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-gradient-neon glow-neon flex items-center justify-center text-2xl">
        {losing ? "📉" : diff < 0 ? "📈" : "🎯"}
      </div>
      <div className="flex-1">
        <p className="text-[10px] font-semibold tracking-widest uppercase text-muted-foreground">Your goal</p>
        <p className="text-sm font-bold mt-0.5">
          {start} kg <span className="text-muted-foreground">→</span> {target} kg
        </p>
        <p className="text-xs text-muted-foreground">
          {losing ? `Lose ${diff.toFixed(1)} kg` : diff < 0 ? `Gain ${Math.abs(diff).toFixed(1)} kg` : "Maintain weight"}
          {profile.primary_goal ? ` · ${profile.primary_goal}` : ""}
        </p>
      </div>
    </div>
  );
}

function Header() {
  const { profile } = useAuth();
  const { streak } = useGame();
  const name = profile?.full_name?.split(" ")[0] || "there";
  return (
    <header className="px-5 pt-6 flex items-center justify-between">
      <Link to="/profile" className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-gradient-violet flex items-center justify-center font-display font-bold text-violet-foreground">
          {name[0].toUpperCase()}
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Namaste 👋</p>
          <h1 className="text-lg font-semibold leading-tight">{name}</h1>
          {profile?.primary_goal && <p className="text-[10px] text-neon font-semibold uppercase tracking-wider">{profile.primary_goal}</p>}
        </div>
      </Link>
      <div className="glass rounded-full px-3 py-1.5 flex items-center gap-1.5" aria-label={`${streak} day streak`}>
        <Flame className="w-4 h-4 text-orange-400" />
        <span className="text-sm font-bold">{streak}</span>
      </div>
    </header>
  );
}

function LevelCard() {
  const { xp, level, levelPct, xpToNext } = useGame();
  return (
    <div className="relative overflow-hidden rounded-3xl glass p-5">
      <div className="absolute -top-12 -right-12 w-40 h-40 bg-neon/30 rounded-full blur-3xl" />
      <div className="absolute -bottom-16 -left-10 w-40 h-40 bg-violet/30 rounded-full blur-3xl" />
      <div className="relative">
        <div className="flex items-start justify-between">
          <div>
            <span className="text-[10px] font-semibold tracking-widest text-neon uppercase">Level {level}</span>
            <h2 className="text-2xl font-bold mt-1">{titleForLevel(level)}</h2>
            <p className="text-xs text-muted-foreground mt-1">{xp.toLocaleString()} XP</p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-gradient-hero glow-neon flex items-center justify-center">
            <Trophy className="w-6 h-6 text-neon-foreground" />
          </div>
        </div>
        <div className="mt-4 h-2.5 rounded-full bg-muted/50 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-neon glow-neon transition-all duration-500" style={{ width: `${levelPct}%` }} />
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Zap className="w-3.5 h-3.5 text-neon" />
          <span>{xpToNext} XP to next level</span>
        </div>
      </div>
    </div>
  );
}

function StatsGrid() {
  const { targets: t, today } = useGame();
  const { carbs, calories, water, workout } = today;
  const stats = [
    { icon: Apple, label: "Carbs", value: carbs.toString(), unit: `/ ${t.carbs}g`, color: "neon", pct: Math.min(100, (carbs / t.carbs) * 100) },
    { icon: Flame, label: "Calories", value: calories.toLocaleString(), unit: `/ ${t.calories.toLocaleString()}`, color: "violet", pct: Math.min(100, (calories / t.calories) * 100) },
    { icon: Droplets, label: "Water", value: water.toFixed(1), unit: `/ ${t.water}L`, color: "neon", pct: Math.min(100, (water / t.water) * 100) },
    { icon: Dumbbell, label: "Workout", value: workout.toString(), unit: `/ ${t.workoutMin}min`, color: "violet", pct: Math.min(100, (workout / t.workoutMin) * 100) },
  ];
  return (
    <div className="grid grid-cols-2 gap-3">
      {stats.map((s) => (
        <div key={s.label} className="glass rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.color === "neon" ? "bg-neon/15 text-neon" : "bg-violet/20 text-violet"}`}>
              <s.icon className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{s.label}</p>
          <p className="text-xl font-bold">
            {s.value}<span className="text-xs font-medium text-muted-foreground ml-1">{s.unit}</span>
          </p>
          <div className="mt-2 h-1.5 rounded-full bg-muted/50 overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-500 ${s.color === "neon" ? "bg-gradient-neon" : "bg-gradient-violet"}`} style={{ width: `${s.pct}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function DailyQuests() {
  const { quests, isError } = useGame();
  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold flex items-center gap-2"><Target className="w-4 h-4 text-neon" /> Today's Quests</h2>
        <Link to="/quests" className="text-xs text-neon flex items-center gap-0.5">View all <ChevronRight className="w-3.5 h-3.5" /></Link>
      </div>
      {isError && <p role="alert" className="text-xs text-destructive mb-2">Could not load your data.</p>}
      <QuestList quests={quests.slice(0, 3)} />
    </section>
  );
}

function WeeklyChart() {
  const { week } = useGame();
  const max = Math.max(...week.map((d) => d.xp), 1);
  return (
    <section className="glass rounded-3xl p-5">
      <h2 className="text-base font-semibold">This Week</h2>
      <p className="text-xs text-muted-foreground mb-4">XP earned daily</p>
      <ul className="flex justify-between gap-2">
        {week.map((d) => (
          <li key={d.key} className="flex-1 flex flex-col items-center gap-1" aria-label={`${d.key}: ${d.xp} XP`}>
            <span className="text-[10px] text-foreground">{d.xp}</span>
            {/* fixed-height track: percentage bar heights need a sized parent to render */}
            <div className="h-28 w-full flex items-end rounded-t-lg bg-foreground/10">
              <div className="w-full rounded-t-lg bg-neon" style={{ height: `${(d.xp / max) * 100}%` }} />
            </div>
            <span className={`text-[10px] ${d.key === dayKey() ? "text-neon font-bold" : "text-muted-foreground"}`}>{d.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CoachNudge() {
  const { xpToNext } = useGame();
  return (
    <Link to="/coach" className="block glass rounded-3xl p-4 relative overflow-hidden">
      <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-violet/20 rounded-full blur-2xl" />
      <div className="relative flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-violet glow-violet flex items-center justify-center animate-glow-pulse">
          <Sparkles className="w-5 h-5 text-violet-foreground" />
        </div>
        <div className="flex-1">
          <p className="text-xs text-muted-foreground">AI Coach · Zara</p>
          <p className="text-sm font-semibold">🔥 {xpToNext} XP to your next level</p>
        </div>
        <ChevronRight className="w-5 h-5 text-muted-foreground" />
      </div>
    </Link>
  );
}

function WorkoutSection() {
  const { user } = useAuth();
  const { targets, today } = useGame();
  const goal = targets.workoutMin, done = today.workout;
  const { data: plan } = useQuery({
    queryKey: ["plan", user?.id, dayKey()],
    enabled: !!user,
    queryFn: async () => (await supabase.from("workout_plans").select("plan").eq("day", dayKey()).maybeSingle()).data?.plan as { title: string; exercises: unknown[] } | undefined ?? null,
  });
  const pct = Math.min(100, (done / goal) * 100);
  return (
    <Link to="/workout" className="block glass rounded-3xl p-4 relative overflow-hidden">
      <div className="absolute -left-6 -top-6 w-32 h-32 bg-neon/20 rounded-full blur-2xl" />
      <div className="relative">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-neon" />
            <span className="text-xs font-semibold tracking-widest uppercase text-neon">AI Workout</span>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </div>
        <p className="mt-2 text-sm font-semibold">
          {plan ? plan.title : "Generate today's workout from your meals"}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {plan ? `${plan.exercises.length} moves`
                : "Tailored to your scans, carbs & activity"}
        </p>
        <div className="mt-3 flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">Daily goal</span>
          <span className="font-bold">{done} / {goal} min</span>
        </div>
        <div className="mt-1.5 h-1.5 rounded-full bg-muted/50 overflow-hidden">
          <div className="h-full bg-gradient-neon rounded-full transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </Link>
  );
}
