import { describe, expect, it } from "vitest";
import {
  CoachInputSchema,
  ScanInputSchema,
  ScanResultSchema,
  WorkoutInputSchema,
  WorkoutPlanSchema,
} from "@/lib/api-handlers.server";

describe("AI API input and output validation", () => {
  it("rejects remote URLs in food scanner to prevent SSRF", () => {
    const res = ScanInputSchema.safeParse({
      imageDataUrl: "https://example.com/food.jpg",
      day: "2027-01-02",
    });
    expect(res.success).toBe(false);
  });

  it("accepts valid compressed base64 JPEG data URLs", () => {
    const res = ScanInputSchema.safeParse({
      imageDataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
      day: "2027-01-02",
      autoSave: false,
      mealType: "lunch",
    });
    expect(res.success).toBe(true);
  });

  it("validates AI scan results and rejects extreme impossible macros", () => {
    expect(
      ScanResultSchema.safeParse({
        name: "Paneer Bowl",
        portion: "1 bowl",
        calories: 490.4,
        carbs: 44,
        protein: 30,
        fat: 21,
        fiber: 7,
        score: "A",
        scoreReason: "High protein and balanced fiber.",
        swaps: [],
      }).success,
    ).toBe(true);

    expect(
      ScanResultSchema.safeParse({
        name: "Hack",
        portion: "1",
        calories: 999999,
        carbs: 10,
        protein: 10,
        fat: 10,
        fiber: 0,
        score: "A",
        scoreReason: "x",
      }).success,
    ).toBe(false);
  });

  it("validates workout generation requests and AI plans", () => {
    expect(
      WorkoutInputSchema.safeParse({
        day: "2027-01-02",
        activityLevel: "moderate",
        goalMinutes: 30,
      }).success,
    ).toBe(true);

    expect(
      WorkoutInputSchema.safeParse({
        day: "2027-01-02",
        activityLevel: "extreme",
        goalMinutes: 500,
      }).success,
    ).toBe(false);

    expect(
      WorkoutPlanSchema.safeParse({
        title: "Core & Walk",
        summary: "Gentle recovery session",
        focus: "Mobility",
        motivation: "Keep moving",
        estCaloriesBurn: 160,
        exercises: [
          {
            name: "Brisk Walk",
            durationMin: 15,
            intensity: "Low",
            reason: "Aids recovery",
            emoji: "🚶",
          },
        ],
      }).success,
    ).toBe(true);
  });

  it("rejects empty or oversized coach prompts", () => {
    expect(CoachInputSchema.safeParse({ text: "   ", day: "2027-01-02" }).success).toBe(false);
    expect(
      CoachInputSchema.safeParse({ text: "a".repeat(501), day: "2027-01-02" }).success,
    ).toBe(false);
    expect(
      CoachInputSchema.safeParse({ text: "Suggest a high protein snack", day: "2027-01-02" })
        .success,
    ).toBe(true);
  });
});
