import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertTriangle, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MobileShell } from "@/components/MobileShell";
import { AppHeader } from "@/components/ds/AppHeader";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  cmToFeetInches,
  feetInchesToCm,
  kgToLbs,
  lbsToKg,
  NUTRITION_DISCLAIMER,
  validateSafeTargetWeight,
} from "@/lib/targets";

export const Route = createFileRoute("/profile/edit")({
  head: () => ({ meta: [{ title: "Edit Profile — CarbsFit" }] }),
  component: EditProfilePage,
});

const GOALS = [
  "Lose Weight",
  "Belly Fat Loss",
  "Gain Muscle",
  "Stay Fit",
  "Healthy Lifestyle",
  "Improve Discipline",
];

const ACTIVITIES = ["Beginner", "Lightly Active", "Moderately Active", "Very Active"];

const WORKOUT_OPTS = [
  "Home Workout",
  "Gym Workout",
  "Yoga",
  "HIIT",
  "Walking",
  "Beginner Friendly",
  "No Equipment",
  "Mobility & Core",
];

function EditProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("25");
  const [gender, setGender] = useState("other");
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("cm");
  const [weightUnit, setWeightUnit] = useState<"kg" | "lbs">("kg");
  const [heightCm, setHeightCm] = useState("170");
  const [heightFt, setHeightFt] = useState("5");
  const [heightIn, setHeightIn] = useState("7");
  const [weightInput, setWeightInput] = useState("70");
  const [targetWeightInput, setTargetWeightInput] = useState("65");
  const [waterGoal, setWaterGoal] = useState("2.5");
  const [goal, setGoal] = useState("Stay Fit");
  const [activityLevel, setActivityLevel] = useState("Moderately Active");
  const [language, setLanguage] = useState("English");
  const [prefs, setPrefs] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    const hUnit = profile.height_unit === "ft" ? "ft" : "cm";
    const wUnit = profile.weight_unit === "lbs" ? "lbs" : "kg";
    const cm = Number(profile.height_cm ?? 170);
    const { feet, inches } = cmToFeetInches(cm);

    setFullName(profile.full_name ?? "");
    setAge(String(profile.age ?? 25));
    setGender((profile.gender ?? "other").toLowerCase());
    setHeightUnit(hUnit);
    setWeightUnit(wUnit);
    setHeightCm(String(Math.round(cm)));
    setHeightFt(String(feet));
    setHeightIn(String(inches));
    setWeightInput(
      String(wUnit === "lbs" ? kgToLbs(Number(profile.weight_kg ?? 70)) : Number(profile.weight_kg ?? 70)),
    );
    setTargetWeightInput(
      String(
        wUnit === "lbs"
          ? kgToLbs(Number(profile.target_weight_kg ?? 65))
          : Number(profile.target_weight_kg ?? 65),
      ),
    );
    setWaterGoal(String(profile.water_goal_l ?? 2.5));
    setGoal(profile.primary_goal ?? "Stay Fit");
    setActivityLevel(profile.activity_level ?? "Moderately Active");
    setLanguage(profile.language ?? "English");
    setPrefs(profile.workout_preferences ?? []);
  }, [profile]);

  const computedHeightCm =
    heightUnit === "ft"
      ? feetInchesToCm(Number(heightFt) || 5, Number(heightIn) || 0)
      : Math.round(Number(heightCm) || 170);
  const computedTargetKg =
    weightUnit === "lbs" ? lbsToKg(Number(targetWeightInput) || 65) : Number(targetWeightInput) || 65;
  const safety = validateSafeTargetWeight(computedHeightCm, computedTargetKg);

  const togglePref = (p: string) => {
    setPrefs((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;

    const cleanName = fullName.trim().slice(0, 80);
    if (!cleanName) return toast.error("Name cannot be empty.");

    const ageNum = Math.round(Number(age));
    if (ageNum < 13 || ageNum > 120) return toast.error("Age must be between 13 and 120.");

    const weightKg =
      weightUnit === "lbs" ? lbsToKg(Number(weightInput)) : Math.round(Number(weightInput) * 10) / 10;
    if (weightKg < 25 || weightKg > 300) return toast.error("Please enter a valid weight.");
    if (computedHeightCm < 90 || computedHeightCm > 250) {
      return toast.error("Please enter a valid height.");
    }
    const waterL = Math.max(1, Math.min(8, Math.round((Number(waterGoal) || 2.5) * 10) / 10));

    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: cleanName,
        age: ageNum,
        gender,
        height_cm: computedHeightCm,
        weight_kg: weightKg,
        target_weight_kg: Math.max(25, Math.min(300, Math.round(computedTargetKg * 10) / 10)),
        height_unit: heightUnit,
        weight_unit: weightUnit,
        water_goal_l: waterL,
        primary_goal: goal,
        activity_level: activityLevel,
        language,
        workout_preferences: prefs,
      })
      .eq("id", user.id);
    setSaving(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    await refreshProfile();
    toast.success("Profile updated");
    void navigate({ to: "/profile" });
  };

  return (
    <MobileShell>
      <AppHeader eyebrow="Settings" title="Edit Profile" backTo="/profile" />

      <form onSubmit={(e) => void onSave(e)} className="px-5 mt-3 space-y-4">
        <section className="card-soft rounded-3xl p-4 space-y-3">
          <FieldLabel label="Full Name">
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={80}
              required
              className="w-full rounded-2xl bg-surface-elevated px-4 py-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-[var(--lavender)]"
            />
          </FieldLabel>

          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Age">
              <input
                type="number"
                min={13}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full rounded-2xl bg-surface-elevated px-4 py-3 text-sm text-foreground outline-none"
              />
            </FieldLabel>
            <FieldLabel label="Gender">
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full rounded-2xl bg-surface-elevated px-3.5 py-3 text-sm text-foreground outline-none"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </FieldLabel>
          </div>
        </section>

        <section className="card-soft rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">Measurements</span>
            <div className="flex gap-2">
              <UnitPill
                a="cm"
                b="ft"
                value={heightUnit}
                onChange={(v) => {
                  if (v === heightUnit) return;
                  if (v === "ft") {
                    const { feet, inches } = cmToFeetInches(Number(heightCm) || 170);
                    setHeightFt(String(feet));
                    setHeightIn(String(inches));
                  } else {
                    setHeightCm(String(feetInchesToCm(Number(heightFt) || 5, Number(heightIn) || 7)));
                  }
                  setHeightUnit(v as "cm" | "ft");
                }}
              />
              <UnitPill
                a="kg"
                b="lbs"
                value={weightUnit}
                onChange={(v) => {
                  if (v === weightUnit) return;
                  if (v === "lbs") {
                    setWeightInput(String(kgToLbs(Number(weightInput) || 70)));
                    setTargetWeightInput(String(kgToLbs(Number(targetWeightInput) || 65)));
                  } else {
                    setWeightInput(String(lbsToKg(Number(weightInput) || 154)));
                    setTargetWeightInput(String(lbsToKg(Number(targetWeightInput) || 143)));
                  }
                  setWeightUnit(v as "kg" | "lbs");
                }}
              />
            </div>
          </div>

          {heightUnit === "cm" ? (
            <FieldLabel label="Height (cm)">
              <input
                type="number"
                min={90}
                max={250}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full rounded-2xl bg-surface-elevated px-4 py-3 text-sm text-foreground outline-none"
              />
            </FieldLabel>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <FieldLabel label="Height (ft)">
                <input
                  type="number"
                  min={3}
                  max={8}
                  value={heightFt}
                  onChange={(e) => setHeightFt(e.target.value)}
                  className="w-full rounded-2xl bg-surface-elevated px-4 py-3 text-sm text-foreground outline-none"
                />
              </FieldLabel>
              <FieldLabel label="Height (in)">
                <input
                  type="number"
                  min={0}
                  max={11}
                  value={heightIn}
                  onChange={(e) => setHeightIn(e.target.value)}
                  className="w-full rounded-2xl bg-surface-elevated px-4 py-3 text-sm text-foreground outline-none"
                />
              </FieldLabel>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label={`Current (${weightUnit})`}>
              <input
                type="number"
                step="0.1"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-full rounded-2xl bg-surface-elevated px-4 py-3 text-sm text-foreground outline-none"
              />
            </FieldLabel>
            <FieldLabel label={`Target (${weightUnit})`}>
              <input
                type="number"
                step="0.1"
                value={targetWeightInput}
                onChange={(e) => setTargetWeightInput(e.target.value)}
                className="w-full rounded-2xl bg-surface-elevated px-4 py-3 text-sm text-foreground outline-none"
              />
            </FieldLabel>
          </div>

          {!safety.safe && safety.warning && (
            <div className="rounded-2xl bg-[var(--peach-soft)] p-3 flex items-start gap-2 text-xs text-[var(--peach-ink)]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{safety.warning}</span>
            </div>
          )}
        </section>

        <section className="card-soft rounded-3xl p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Primary Goal">
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full rounded-2xl bg-surface-elevated px-3 py-3 text-xs font-semibold text-foreground outline-none"
              >
                {GOALS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </FieldLabel>
            <FieldLabel label="Activity Level">
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value)}
                className="w-full rounded-2xl bg-surface-elevated px-3 py-3 text-xs font-semibold text-foreground outline-none"
              >
                {ACTIVITIES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </FieldLabel>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FieldLabel label="Water Goal (L/day)">
              <input
                type="number"
                step="0.1"
                min={1}
                max={8}
                value={waterGoal}
                onChange={(e) => setWaterGoal(e.target.value)}
                className="w-full rounded-2xl bg-surface-elevated px-4 py-3 text-sm text-foreground outline-none"
              />
            </FieldLabel>
            <FieldLabel label="Language">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-2xl bg-surface-elevated px-3 py-3 text-xs font-semibold text-foreground outline-none"
              >
                <option value="English">English</option>
                <option value="Hinglish">Hinglish</option>
                <option value="Hindi">Hindi</option>
              </select>
            </FieldLabel>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-muted-foreground mb-2">
              Workout Preferences
            </p>
            <div className="flex flex-wrap gap-1.5">
              {WORKOUT_OPTS.map((p) => {
                const active = prefs.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => togglePref(p)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface-elevated text-muted-foreground"
                    }`}
                  >
                    {active && <Check className="w-3 h-3 inline mr-1" />}
                    {p}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-2xl bg-primary text-primary-foreground py-4 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Save changes
        </button>

        <p className="text-[10px] text-center text-muted-foreground leading-relaxed px-2">
          {NUTRITION_DISCLAIMER}
        </p>
      </form>
    </MobileShell>
  );
}

function FieldLabel({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] font-semibold text-muted-foreground block mb-1">{label}</span>
      {children}
    </label>
  );
}

function UnitPill({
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
    <div className="bg-muted rounded-full p-0.5 flex text-[10px] font-bold">
      {[a, b].map((u) => (
        <button
          key={u}
          type="button"
          onClick={() => onChange(u)}
          className={`px-2.5 py-1 rounded-full uppercase ${
            value === u ? "bg-surface text-foreground shadow-xs" : "text-muted-foreground"
          }`}
        >
          {u}
        </button>
      ))}
    </div>
  );
}
