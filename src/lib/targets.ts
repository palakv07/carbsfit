import type { Profile } from "@/lib/auth";

export type DailyTargets = {
  calories: number;
  carbs: number; // g
  protein: number; // g
  fat: number; // g
  fiber: number; // g
  water: number; // L
  workoutMin: number;
  bmr: number;
  tdee: number;
  minSafeCalories: number;
  cappedForSafety: boolean;
  disclaimer: string;
};

const ACTIVITY_MULT: Record<string, number> = {
  sedentary: 1.2,
  beginner: 1.3,
  light: 1.375,
  "lightly active": 1.375,
  moderate: 1.55,
  "moderately active": 1.55,
  active: 1.725,
  "very active": 1.725,
};

export const NUTRITION_DISCLAIMER =
  "Nutrition targets are general estimates based on the Mifflin–St Jeor equation and are not medical advice. Consult a qualified healthcare provider or dietitian for personalized guidance.";

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = cm / 2.54;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54);
}

export function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462 * 10) / 10;
}

export function lbsToKg(lbs: number): number {
  return Math.round((lbs / 2.20462) * 10) / 10;
}

export function formatHeight(cm: number | null | undefined, unit: string | null | undefined): string {
  if (!cm || cm <= 0) return "—";
  if (unit === "ft") {
    const { feet, inches } = cmToFeetInches(Number(cm));
    return `${feet}'${inches}"`;
  }
  return `${Math.round(Number(cm))} cm`;
}

export function formatWeight(kg: number | null | undefined, unit: string | null | undefined): string {
  if (!kg || kg <= 0) return "—";
  if (unit === "lbs") return `${kgToLbs(Number(kg)).toFixed(1)} lbs`;
  return `${Number(kg).toFixed(1)} kg`;
}

export function computeTargets(profile: Partial<Profile> | null | undefined): DailyTargets {
  const weight = Math.max(25, Math.min(300, Number(profile?.weight_kg ?? 70)));
  const height = Math.max(90, Math.min(250, Number(profile?.height_cm ?? 170)));
  const age = Math.max(13, Math.min(120, Number(profile?.age ?? 28)));
  const gender = (profile?.gender ?? "other").toLowerCase();
  const goal = (profile?.primary_goal ?? "").toLowerCase();
  const level = (profile?.activity_level ?? "moderate").toLowerCase();

  // Mifflin–St Jeor equation
  const genderOffset = gender.startsWith("f") ? -161 : gender.startsWith("m") ? 5 : -78;
  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + genderOffset);
  const tdee = Math.round(bmr * (ACTIVITY_MULT[level] ?? 1.5));

  // Safe clinical floors to avoid extreme crash-diet recommendations.
  const minSafeCalories = gender.startsWith("f") ? 1200 : gender.startsWith("m") ? 1500 : 1350;
  let calories = tdee;
  let cappedForSafety = false;

  if (goal.includes("lose") || goal.includes("weight loss") || goal.includes("fat")) {
    // Moderate sustainable deficit (~0.4-0.5 kg/week max).
    const rawDeficit = tdee - 450;
    if (rawDeficit < minSafeCalories) {
      calories = minSafeCalories;
      cappedForSafety = true;
    } else {
      calories = rawDeficit;
    }
  } else if (goal.includes("gain") || goal.includes("muscle") || goal.includes("bulk")) {
    // Lean surplus capped at +350 kcal/day.
    calories = Math.min(4500, tdee + 300);
  }

  // Clamp absolute safe ceiling
  calories = Math.min(4500, Math.max(minSafeCalories, Math.round(calories)));

  const proteinPerKg = goal.includes("muscle") || goal.includes("gain") ? 1.8 : 1.4;
  const protein = Math.min(260, Math.max(50, Math.round(weight * proteinPerKg)));
  const fat = Math.max(40, Math.round((calories * 0.27) / 9));
  const remainingForCarbs = calories - protein * 4 - fat * 9;
  const carbs = Math.max(100, Math.round(remainingForCarbs / 4));
  const fiber = Math.max(22, Math.round((calories / 1000) * 14));

  const computedWater = Math.max(2.0, Math.min(4.0, Math.round(weight * 0.033 * 10) / 10));
  const water =
    profile?.water_goal_l && profile.water_goal_l >= 1 && profile.water_goal_l <= 8
      ? Math.round(Number(profile.water_goal_l) * 10) / 10
      : computedWater;

  const workoutMin =
    level.includes("very") || level === "active"
      ? 45
      : level.includes("moderate")
        ? 35
        : level.includes("light")
          ? 25
          : 20;

  return {
    calories,
    carbs,
    protein,
    fat,
    fiber,
    water,
    workoutMin,
    bmr,
    tdee,
    minSafeCalories,
    cappedForSafety,
    disclaimer: NUTRITION_DISCLAIMER,
  };
}

export function validateSafeTargetWeight(
  heightCm: number,
  targetWeightKg: number,
): { safe: boolean; warning?: string } {
  const h = heightCm / 100;
  if (h <= 0) return { safe: false, warning: "Please enter a valid height first." };
  const targetBmi = targetWeightKg / (h * h);
  if (targetBmi < 18.5) {
    return {
      safe: false,
      warning: `A target of ${targetWeightKg.toFixed(1)} kg corresponds to BMI ${targetBmi.toFixed(1)}, which is below the healthy range (18.5). Consider a higher target or consult a doctor.`,
    };
  }
  return { safe: true };
}

export function bmi(profile: Partial<Profile> | null | undefined): number | null {
  if (!profile?.weight_kg || !profile?.height_cm) return null;
  const h = Number(profile.height_cm) / 100;
  if (h <= 0) return null;
  return Math.round((Number(profile.weight_kg) / (h * h)) * 10) / 10;
}

export function bmiCategory(value: number | null): string | null {
  if (value == null) return null;
  if (value < 18.5) return "Underweight";
  if (value < 25) return "Healthy";
  if (value < 30) return "Overweight";
  return "Obese";
}

/** Simple balanced macro grade helper for manual entries (A / B / C). */
export function estimateNutritionScore(input: {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}): "A" | "B" | "C" {
  if (input.calories <= 0) return "B";
  const proteinRatio = (input.protein * 4) / input.calories;
  const fatRatio = (input.fat * 9) / input.calories;
  if (proteinRatio >= 0.2 && input.fiber >= 4 && fatRatio <= 0.35) return "A";
  if (proteinRatio >= 0.12 && fatRatio <= 0.45) return "B";
  return "C";
}
