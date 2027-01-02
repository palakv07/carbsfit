import { describe, expect, it } from "vitest";
import {
  bmi,
  bmiCategory,
  cmToFeetInches,
  computeTargets,
  estimateNutritionScore,
  feetInchesToCm,
  formatHeight,
  formatWeight,
  kgToLbs,
  lbsToKg,
  validateSafeTargetWeight,
} from "@/lib/targets";

describe("nutrition target calculations", () => {
  it("computes realistic balanced targets with protein, carbs, fat, fiber, and water", () => {
    const t = computeTargets({
      weight_kg: 70,
      height_cm: 175,
      age: 26,
      gender: "male",
      primary_goal: "Stay Fit",
      activity_level: "Moderately Active",
    });

    expect(t.bmr).toBeGreaterThan(1500);
    expect(t.tdee).toBeGreaterThan(t.bmr);
    expect(t.calories).toBe(t.tdee);
    expect(t.protein).toBe(Math.round(70 * 1.4));
    expect(t.fat).toBeGreaterThanOrEqual(40);
    expect(t.carbs).toBeGreaterThanOrEqual(100);
    expect(t.fiber).toBeGreaterThanOrEqual(22);
    expect(t.water).toBeGreaterThanOrEqual(2.0);
    expect(t.water).toBeLessThanOrEqual(4.0);
    expect(t.cappedForSafety).toBe(false);
  });

  it("enforces safe minimum calorie floor for aggressive weight loss profiles", () => {
    const female = computeTargets({
      weight_kg: 48,
      height_cm: 152,
      age: 35,
      gender: "female",
      primary_goal: "Lose Weight",
      activity_level: "Beginner",
    });
    expect(female.calories).toBeGreaterThanOrEqual(1200);
    expect(female.minSafeCalories).toBe(1200);
    expect(female.cappedForSafety).toBe(true);

    const male = computeTargets({
      weight_kg: 52,
      height_cm: 158,
      age: 40,
      gender: "male",
      primary_goal: "Lose Weight",
      activity_level: "Beginner",
    });
    expect(male.calories).toBeGreaterThanOrEqual(1500);
    expect(male.minSafeCalories).toBe(1500);
  });

  it("applies moderate surplus for muscle gain", () => {
    const t = computeTargets({
      weight_kg: 68,
      height_cm: 178,
      age: 24,
      gender: "male",
      primary_goal: "Gain Muscle",
      activity_level: "Very Active",
    });
    expect(t.calories).toBe(t.tdee + 300);
    expect(t.protein).toBe(Math.round(68 * 1.8));
  });

  it("flags unsafe underweight target weights", () => {
    expect(validateSafeTargetWeight(175, 48).safe).toBe(false);
    expect(validateSafeTargetWeight(175, 65).safe).toBe(true);
  });

  it("converts height and weight units accurately", () => {
    expect(feetInchesToCm(5, 7)).toBe(170);
    expect(cmToFeetInches(170)).toEqual({ feet: 5, inches: 7 });
    expect(kgToLbs(70)).toBeCloseTo(154.3, 1);
    expect(lbsToKg(154.3)).toBeCloseTo(70, 0);
    expect(formatHeight(170, "ft")).toBe(`5'7"`);
    expect(formatWeight(70, "kg")).toBe("70.0 kg");
  });

  it("computes BMI and category", () => {
    const val = bmi({ weight_kg: 70, height_cm: 175 });
    expect(val).toBeCloseTo(22.9, 1);
    expect(bmiCategory(val)).toBe("Healthy");
    expect(bmiCategory(17.5)).toBe("Underweight");
    expect(bmiCategory(27)).toBe("Overweight");
  });

  it("grades manual nutrition entries A/B/C", () => {
    expect(
      estimateNutritionScore({ calories: 400, protein: 28, carbs: 42, fat: 12, fiber: 7 }),
    ).toBe("A");
    expect(
      estimateNutritionScore({ calories: 500, protein: 8, carbs: 50, fat: 30, fiber: 1 }),
    ).toBe("C");
  });
});
