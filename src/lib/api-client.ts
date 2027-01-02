import { supabase } from "@/integrations/supabase/client";

export type ScanMealResponse = {
  name: string;
  portion: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber: number;
  score: "A" | "B" | "C";
  scoreReason: string;
  swaps: { swap: string; benefit: string }[];
};

export type WorkoutPlanResponse = {
  id: number;
  title: string;
  summary: string;
  focus: string;
  motivation: string;
  estCaloriesBurn: number;
  exercises: {
    name: string;
    durationMin: number;
    intensity: "Low" | "Medium" | "High";
    reason: string;
    emoji: string;
  }[];
};

function apiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
}

async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const base = apiBaseUrl();

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Please sign in to continue.");

  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    throw new Error("Could not reach the server. Check your internet connection and try again.");
  }

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const errMsg =
      payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : `Request failed (${res.status}).`;
    throw new Error(errMsg);
  }

  return payload as T;
}

export const apiClient = {
  scanMeal: (input: {
    imageDataUrl: string;
    day: string;
    mealType?: "breakfast" | "lunch" | "dinner" | "snack";
    autoSave?: boolean;
  }) => postJson<ScanMealResponse>("/api/ai/scan", input),

  generateWorkout: (input: {
    day: string;
    activityLevel: "sedentary" | "light" | "moderate" | "active";
    goalMinutes: number;
  }) => postJson<WorkoutPlanResponse>("/api/ai/workout", input),

  askCoach: (input: { text: string; day: string }) =>
    postJson<{ reply: string }>("/api/ai/coach", input),

  deleteAccount: () => postJson<{ deleted: boolean }>("/api/account/delete", {}),
};
