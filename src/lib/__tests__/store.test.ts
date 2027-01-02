import { describe, expect, it } from "vitest";
import { computeStreak, dayKey, emptyDay, fallbackXpForDay, questsFor } from "@/lib/store";
import { computeTargets } from "@/lib/targets";

const targets = computeTargets({
  weight_kg: 70,
  height_cm: 170,
  age: 25,
  gender: "male",
  primary_goal: "Stay Fit",
  activity_level: "Moderately Active",
});

describe("quests, streaks, and XP", () => {
  it("marks today quests complete when goals are met except carb-limit which waits until day ends", () => {
    const today = {
      ...emptyDay(dayKey(0)),
      water: targets.water,
      steps: 8500,
      workout: targets.workoutMin,
      meals: 3,
      carbs: targets.carbs - 20,
    };
    const q = questsFor(today, targets);
    expect(q.find((x) => x.id === "water")?.done).toBe(true);
    expect(q.find((x) => x.id === "steps")?.done).toBe(true);
    expect(q.find((x) => x.id === "workout")?.done).toBe(true);
    expect(q.find((x) => x.id === "meals")?.done).toBe(true);
    expect(q.find((x) => x.id === "carbs")?.done).toBe(false);
  });

  it("awards carb-limit quest on past days when meals >= 2 and carbs <= target", () => {
    const yesterday = {
      ...emptyDay(dayKey(-1)),
      meals: 2,
      carbs: targets.carbs,
    };
    const q = questsFor(yesterday, targets);
    expect(q.find((x) => x.id === "carbs")?.done).toBe(true);
  });

  it("calculates streaks accurately across consecutive active days", () => {
    const days = [
      { ...emptyDay(dayKey(0)), meals: 1 },
      { ...emptyDay(dayKey(-1)), water: 0.5 },
      { ...emptyDay(dayKey(-2)), workout: 20 },
      { ...emptyDay(dayKey(-4)), meals: 2 },
    ];
    expect(computeStreak(days)).toBe(3);
  });

  it("returns 0 streak when inactive today and yesterday", () => {
    const days = [{ ...emptyDay(dayKey(-2)), meals: 2 }];
    expect(computeStreak(days)).toBe(0);
  });

  it("caps fallback meal and workout XP to prevent reward farming", () => {
    const d = { ...emptyDay(dayKey(0)), meals: 25, workout: 500 };
    const xp = fallbackXpForDay(d, targets);
    const maxExpected = 5 * 10 + 24 * 25 + 75 + 30;
    expect(xp).toBe(maxExpected);
  });
});
