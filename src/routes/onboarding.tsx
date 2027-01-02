import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Leaf,
  Loader2,
  Check,
  Target,
  Flame,
  Dumbbell,
  Heart,
  Apple,
  Brain,
  Home,
  Bike,
  Activity,
  PersonStanding,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  computeTargets,
  formatHeight,
  formatWeight,
  NUTRITION_DISCLAIMER,
  validateSafeTargetWeight,
} from "@/lib/targets";
import { toast } from "sonner";

export const Route = createFileRoute("/onboarding")({
  head: () => ({ meta: [{ title: "Personalize your plan — CarbsFit" }] }),
  component: OnboardingPage,
});

type Data = {
  full_name: string;
  age: number;
  gender: string;
  height_cm: number;
  weight_kg: number;
  target_weight_kg: number;
  height_unit: "cm" | "ft";
  weight_unit: "kg" | "lbs";
  primary_goal: string;
  workout_preferences: string[];
  activity_level: string;
};

const TOTAL = 7;

function OnboardingPage() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [d, setD] = useState<Data>({
    full_name: "",
    age: 24,
    gender: "",
    height_cm: 168,
    weight_kg: 68,
    target_weight_kg: 64,
    height_unit: "cm",
    weight_unit: "kg",
    primary_goal: "",
    workout_preferences: [],
    activity_level: "",
  });

  // Prepopulate from profile / OAuth metadata when loaded
  useEffect(() => {
    const metaName =
      typeof user?.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user?.user_metadata?.name === "string"
          ? user.user_metadata.name
          : "";
    setD((prev) => ({
      full_name: prev.full_name || profile?.full_name || metaName || "",
      age: profile?.age ?? prev.age,
      gender: (profile?.gender ?? prev.gender).toLowerCase(),
      height_cm: profile?.height_cm ? Number(profile.height_cm) : prev.height_cm,
      weight_kg: profile?.weight_kg ? Number(profile.weight_kg) : prev.weight_kg,
      target_weight_kg: profile?.target_weight_kg
        ? Number(profile.target_weight_kg)
        : prev.target_weight_kg,
      height_unit: profile?.height_unit === "ft" ? "ft" : prev.height_unit,
      weight_unit: profile?.weight_unit === "lbs" ? "lbs" : prev.weight_unit,
      primary_goal: profile?.primary_goal ?? prev.primary_goal,
      workout_preferences:
        profile?.workout_preferences?.length
          ? profile.workout_preferences
          : prev.workout_preferences,
      activity_level: profile?.activity_level ?? prev.activity_level,
    }));
  }, [profile, user]);

  const update = <K extends keyof Data>(k: K, v: Data[K]) =>
    setD((p) => ({ ...p, [k]: v }));

  const canNext = () => {
    if (step === 1) return d.full_name.trim().length > 0 && d.age >= 13 && d.age <= 100 && !!d.gender;
    if (step === 2)
      return (
        d.height_cm >= 100 &&
        d.height_cm <= 240 &&
        d.weight_kg >= 30 &&
        d.weight_kg <= 250 &&
        d.target_weight_kg >= 30 &&
        d.target_weight_kg <= 250
      );
    if (step === 3) return !!d.primary_goal;
    if (step === 4) return d.workout_preferences.length > 0;
    if (step === 5) return !!d.activity_level;
    return true;
  };

  const next = () => {
    if (!canNext()) {
      toast.error("Please complete this step to continue.");
      return;
    }
    if (step === TOTAL - 1) void finish();
    else setStep((s) => s + 1);
  };
  const back = () => setStep((s) => Math.max(0, s - 1));

  const finish = async () => {
    if (!user) {
      toast.error("Please sign in again.");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: d.full_name.trim().slice(0, 80),
        age: Math.round(d.age),
        gender: d.gender.toLowerCase(),
        height_cm: Math.round(d.height_cm),
        weight_kg: Math.round(d.weight_kg * 10) / 10,
        target_weight_kg: Math.round(d.target_weight_kg * 10) / 10,
        height_unit: d.height_unit,
        weight_unit: d.weight_unit,
        primary_goal: d.primary_goal,
        workout_preferences: d.workout_preferences,
        activity_level: d.activity_level,
        onboarding_completed: true,
      })
      .eq("id", user.id);
    setSaving(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Your plan is ready");
    await refreshProfile();
    void navigate({ to: "/" });
  };

  const previewTargets = computeTargets({
    weight_kg: d.weight_kg,
    height_cm: d.height_cm,
    age: d.age,
    gender: d.gender,
    primary_goal: d.primary_goal,
    activity_level: d.activity_level,
  });

  return (
    <div className="min-h-screen min-h-[100dvh] w-full bg-background">
      <div className="max-w-md mx-auto px-5 pt-8 pb-32 min-h-screen flex flex-col">
        {step > 0 && <ProgressBar step={step} total={TOTAL - 1} />}

        <div key={step} className="flex-1 mt-6 animate-pop">
          {step === 0 && <Welcome onStart={() => setStep(1)} />}
          {step === 1 && <BasicProfile d={d} update={update} />}
          {step === 2 && <BodyDetails d={d} update={update} />}
          {step === 3 && <Goals d={d} update={update} />}
          {step === 4 && <WorkoutPrefs d={d} update={update} />}
          {step === 5 && <ActivityLevel d={d} update={update} />}
          {step === 6 && <Review d={d} targets={previewTargets} />}
        </div>

        {step > 0 && (
          <div className="fixed bottom-0 left-0 right-0 bg-gradient-to-t from-background via-background/95 to-transparent pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] px-5">
            <div className="max-w-md mx-auto flex gap-3">
              <button
                type="button"
                onClick={back}
                aria-label="Go back"
                className="card-soft w-14 h-14 rounded-2xl flex items-center justify-center text-foreground active:scale-95 transition"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={next}
                disabled={!canNext() || saving}
                className="flex-1 bg-primary text-primary-foreground rounded-2xl font-semibold text-sm active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {step === TOTAL - 1 ? "Finish setup" : "Continue"}
                {!saving && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = (step / total) * 100;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground font-semibold">
          Step {step} of {total}
        </span>
        <span className="text-foreground font-bold">{Math.round(pct)}%</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-[var(--lavender)] rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <div className="flex flex-col items-center text-center pt-14">
      <div className="w-24 h-24 rounded-[2rem] bg-[var(--lavender-soft)] flex items-center justify-center mb-7">
        <Leaf className="w-11 h-11 text-[var(--lavender-ink)]" />
      </div>
      <h1 className="text-3xl font-bold leading-tight text-foreground">
        Nutrition & fitness,
        <br />
        built around you
      </h1>
      <p className="text-sm text-muted-foreground mt-3 max-w-xs leading-relaxed">
        Personalize your daily calorie and macro targets, discover balanced recipes, and track meals effortlessly.
      </p>
      <div className="grid grid-cols-3 gap-2.5 w-full mt-8">
        <FeaturePill bg="bg-[var(--mint-soft)]" text="text-[var(--mint-ink)]" label="Meal Plans" />
        <FeaturePill bg="bg-[var(--sky-soft)]" text="text-[var(--sky-ink)]" label="AI Scanner" />
        <FeaturePill bg="bg-[var(--peach-soft)]" text="text-[var(--peach-ink)]" label="Workouts" />
      </div>
      <button
        type="button"
        onClick={onStart}
        className="mt-9 w-full bg-primary text-primary-foreground rounded-2xl py-4 font-semibold text-sm active:scale-[0.98] transition flex items-center justify-center gap-2"
      >
        Get started <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}

function FeaturePill({ bg, text, label }: { bg: string; text: string; label: string }) {
  return (
    <div className={`${bg} ${text} rounded-2xl py-3 px-2 text-xs font-semibold text-center`}>
      {label}
    </div>
  );
}

function StepHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-6">
      <h2 className="text-2xl font-bold text-foreground">{title}</h2>
      <p className="text-sm text-muted-foreground mt-1">{sub}</p>
    </div>
  );
}

function BasicProfile({
  d,
  update,
}: {
  d: Data;
  update: <K extends keyof Data>(k: K, v: Data[K]) => void;
}) {
  const genders = [
    { v: "male", label: "Male" },
    { v: "female", label: "Female" },
    { v: "other", label: "Other" },
  ];
  return (
    <div>
      <StepHeader
        title="Tell us about you"
        sub="Used to calculate your estimated daily energy needs"
      />
      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        Full Name
      </label>
      <input
        value={d.full_name}
        onChange={(e) => update("full_name", e.target.value)}
        placeholder="Your name"
        maxLength={80}
        className="mt-1.5 w-full card-soft rounded-2xl px-4 py-3.5 outline-none text-sm text-foreground focus:ring-2 focus:ring-[var(--lavender)]"
      />

      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mt-5 block">
        Age
      </label>
      <div className="mt-2 card-soft rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-1.5">
            <input
              type="number"
              min={13}
              max={100}
              value={d.age}
              aria-label="Age in years"
              onChange={(e) => update("age", Math.max(13, Math.min(100, Number(e.target.value) || 13)))}
              className="w-20 text-3xl font-bold text-foreground bg-transparent outline-none"
            />
            <span className="text-xs text-muted-foreground">years</span>
          </div>
        </div>
        <input
          type="range"
          min={13}
          max={85}
          value={Math.min(85, d.age)}
          onChange={(e) => update("age", Number(e.target.value))}
          className="w-full mt-3 accent-[#12121a]"
        />
      </div>

      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mt-5 block">
        Biological Sex / Gender
      </label>
      <div className="grid grid-cols-3 gap-2.5 mt-2">
        {genders.map((g) => (
          <SelectCard
            key={g.v}
            active={d.gender === g.v}
            onClick={() => update("gender", g.v)}
          >
            <span className="text-sm font-semibold">{g.label}</span>
          </SelectCard>
        ))}
      </div>
    </div>
  );
}

function BodyDetails({
  d,
  update,
}: {
  d: Data;
  update: <K extends keyof Data>(k: K, v: Data[K]) => void;
}) {
  const safety = validateSafeTargetWeight(d.height_cm, d.target_weight_kg);
  return (
    <div>
      <StepHeader
        title="Your measurements"
        sub="Pick your preferred units — we store values accurately"
      />

      <div className="flex items-center justify-between mb-2">
        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Height
        </label>
        <Toggle
          a="cm"
          b="ft"
          value={d.height_unit}
          onChange={(v) => update("height_unit", v as Data["height_unit"])}
        />
      </div>
      <SliderCard
        value={d.height_cm}
        min={120}
        max={220}
        display={formatHeight(d.height_cm, d.height_unit)}
        onChange={(v) => update("height_cm", v)}
        barClass="bg-[var(--lavender-soft)]"
      />

      <div className="flex items-center justify-between mb-2 mt-5">
        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Current Weight
        </label>
        <Toggle
          a="kg"
          b="lbs"
          value={d.weight_unit}
          onChange={(v) => update("weight_unit", v as Data["weight_unit"])}
        />
      </div>
      <SliderCard
        value={d.weight_kg}
        min={35}
        max={180}
        display={formatWeight(d.weight_kg, d.weight_unit)}
        onChange={(v) => update("weight_kg", v)}
        barClass="bg-[var(--mint-soft)]"
      />

      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mt-5 mb-2 block">
        Target Weight
      </label>
      <SliderCard
        value={d.target_weight_kg}
        min={35}
        max={180}
        display={formatWeight(d.target_weight_kg, d.weight_unit)}
        onChange={(v) => update("target_weight_kg", v)}
        barClass="bg-[var(--sky-soft)]"
      />

      {!safety.safe && safety.warning && (
        <div
          role="alert"
          className="mt-4 rounded-2xl bg-[var(--peach-soft)] border border-[var(--peach)] p-3.5 flex items-start gap-2.5 text-xs text-[var(--peach-ink)]"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{safety.warning}</span>
        </div>
      )}
    </div>
  );
}

function Goals({
  d,
  update,
}: {
  d: Data;
  update: <K extends keyof Data>(k: K, v: Data[K]) => void;
}) {
  const goals = [
    { v: "Lose Weight", icon: <Target className="w-5 h-5" />, bg: "bg-[var(--lavender-soft)]", text: "text-[var(--lavender-ink)]" },
    { v: "Belly Fat Loss", icon: <Flame className="w-5 h-5" />, bg: "bg-[var(--peach-soft)]", text: "text-[var(--peach-ink)]" },
    { v: "Gain Muscle", icon: <Dumbbell className="w-5 h-5" />, bg: "bg-[var(--sky-soft)]", text: "text-[var(--sky-ink)]" },
    { v: "Stay Fit", icon: <Heart className="w-5 h-5" />, bg: "bg-[var(--mint-soft)]", text: "text-[var(--mint-ink)]" },
    { v: "Healthy Lifestyle", icon: <Apple className="w-5 h-5" />, bg: "bg-[var(--mint-soft)]", text: "text-[var(--mint-ink)]" },
    { v: "Improve Discipline", icon: <Brain className="w-5 h-5" />, bg: "bg-[var(--lavender-soft)]", text: "text-[var(--lavender-ink)]" },
  ];
  return (
    <div>
      <StepHeader title="What's your main goal?" sub="We'll tailor calorie and macro targets safely" />
      <div className="grid grid-cols-2 gap-3">
        {goals.map((g) => (
          <SelectCard
            key={g.v}
            active={d.primary_goal === g.v}
            onClick={() => update("primary_goal", g.v)}
            tall
          >
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${g.bg} ${g.text}`}>
              {g.icon}
            </div>
            <div className="text-sm font-semibold mt-3 text-foreground text-center">{g.v}</div>
          </SelectCard>
        ))}
      </div>
    </div>
  );
}

function WorkoutPrefs({
  d,
  update,
}: {
  d: Data;
  update: <K extends keyof Data>(k: K, v: Data[K]) => void;
}) {
  const opts = [
    "Home Workout",
    "Gym Workout",
    "Yoga",
    "HIIT",
    "Walking",
    "Beginner Friendly",
    "No Equipment",
    "Mobility & Core",
  ];
  const toggle = (v: string) => {
    const has = d.workout_preferences.includes(v);
    update(
      "workout_preferences",
      has ? d.workout_preferences.filter((x) => x !== v) : [...d.workout_preferences, v],
    );
  };
  return (
    <div>
      <StepHeader title="Workout preferences" sub="Select one or more styles you enjoy" />
      <div className="flex flex-wrap gap-2">
        {opts.map((o) => {
          const active = d.workout_preferences.includes(o);
          return (
            <button
              key={o}
              type="button"
              onClick={() => toggle(o)}
              className={`rounded-full px-4 py-2.5 text-sm font-semibold border transition active:scale-95 ${
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "card-soft text-foreground"
              }`}
            >
              {active && <Check className="w-3.5 h-3.5 inline mr-1.5" />}
              {o}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ActivityLevel({
  d,
  update,
}: {
  d: Data;
  update: <K extends keyof Data>(k: K, v: Data[K]) => void;
}) {
  const opts = [
    { v: "Beginner", desc: "Mostly sitting, minimal exercise", icon: <PersonStanding className="w-5 h-5" /> },
    { v: "Lightly Active", desc: "Light walks or sessions 1–3x/week", icon: <Home className="w-5 h-5" /> },
    { v: "Moderately Active", desc: "Consistent workouts 3–5x/week", icon: <Bike className="w-5 h-5" /> },
    { v: "Very Active", desc: "Daily intense training or active job", icon: <Activity className="w-5 h-5" /> },
  ];
  return (
    <div>
      <StepHeader title="How active are you?" sub="Be honest so your daily target feels realistic" />
      <div className="space-y-2.5">
        {opts.map((o) => {
          const active = d.activity_level === o.v;
          return (
            <button
              key={o.v}
              type="button"
              onClick={() => update("activity_level", o.v)}
              className={`w-full rounded-2xl p-4 flex items-center gap-3.5 border transition text-left ${
                active
                  ? "bg-[var(--lavender-soft)] border-[var(--lavender)]"
                  : "card-soft"
              }`}
            >
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                  active
                    ? "bg-surface text-[var(--lavender-ink)]"
                    : "bg-surface-elevated text-muted-foreground"
                }`}
              >
                {o.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm text-foreground">{o.v}</div>
                <div className="text-xs text-muted-foreground">{o.desc}</div>
              </div>
              {active && <Check className="w-5 h-5 text-[var(--lavender-ink)] shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Review({ d, targets }: { d: Data; targets: ReturnType<typeof computeTargets> }) {
  return (
    <div className="space-y-4">
      <StepHeader
        title="Your daily plan"
        sub="Estimated targets based on your profile"
      />
      <div className="card-soft rounded-3xl p-5">
        <div className="text-center pb-4 border-b border-border">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Daily Calorie Target
          </p>
          <p className="text-4xl font-bold text-foreground mt-1">
            {targets.calories.toLocaleString()}{" "}
            <span className="text-base font-medium text-muted-foreground">kcal</span>
          </p>
          {targets.cappedForSafety && (
            <p className="mt-2 text-xs text-[var(--peach-ink)] bg-[var(--peach-soft)] rounded-xl px-3 py-1.5 inline-block">
              Adjusted to a safe minimum ({targets.minSafeCalories} kcal/day)
            </p>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2.5 mt-4">
          <div className="rounded-2xl bg-[var(--lavender-soft)] p-3 text-center">
            <p className="text-base font-bold text-foreground">{targets.protein}g</p>
            <p className="text-[11px] font-medium text-[var(--lavender-ink)]">Protein</p>
          </div>
          <div className="rounded-2xl bg-[var(--peach-soft)] p-3 text-center">
            <p className="text-base font-bold text-foreground">{targets.fat}g</p>
            <p className="text-[11px] font-medium text-[var(--peach-ink)]">Fat</p>
          </div>
          <div className="rounded-2xl bg-[var(--mint-soft)] p-3 text-center">
            <p className="text-base font-bold text-foreground">{targets.carbs}g</p>
            <p className="text-[11px] font-medium text-[var(--mint-ink)]">Carbs</p>
          </div>
        </div>
      </div>

      <div className="card-soft rounded-3xl p-5 space-y-2.5 text-sm">
        <Row k="Name" v={d.full_name} />
        <Row k="Goal" v={d.primary_goal} />
        <Row k="Activity" v={d.activity_level} />
        <Row k="Current → Target" v={`${formatWeight(d.weight_kg, d.weight_unit)} → ${formatWeight(d.target_weight_kg, d.weight_unit)}`} />
        <Row k="Water goal" v={`${targets.water} L / day`} />
      </div>

      <p className="text-[11px] text-muted-foreground leading-relaxed px-1">
        {NUTRITION_DISCLAIMER}
      </p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{k}</span>
      <span className="font-semibold text-foreground text-right">{v || "—"}</span>
    </div>
  );
}

function SelectCard({
  active,
  onClick,
  children,
  tall,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  tall?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border transition active:scale-95 flex flex-col items-center justify-center ${
        tall ? "py-5 px-3" : "py-3.5 px-2"
      } ${
        active
          ? "bg-[var(--lavender-soft)] border-[var(--lavender)] text-foreground"
          : "card-soft text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function Toggle({
  a,
  b,
  value,
  onChange,
}: {
  a: string;
  b: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="bg-muted rounded-full p-1 flex text-xs font-semibold">
      {[a, b].map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`px-3 py-1 rounded-full transition ${
            value === o ? "bg-primary text-primary-foreground" : "text-muted-foreground"
          }`}
        >
          {o.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function SliderCard({
  value,
  min,
  max,
  display,
  onChange,
  barClass,
}: {
  value: number;
  min: number;
  max: number;
  display: string;
  onChange: (v: number) => void;
  barClass: string;
}) {
  return (
    <div className="card-soft rounded-2xl p-4">
      <div className="flex items-center justify-between">
        <span className={`px-3 py-1 rounded-xl text-2xl font-bold text-foreground ${barClass}`}>
          {display}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={Math.max(min, Math.min(max, Math.round(value)))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full mt-4 accent-[#12121a]"
      />
    </div>
  );
}
