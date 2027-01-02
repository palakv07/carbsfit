import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { WorkoutInputSchema, runGenerateWorkout, type WorkoutPlan } from "./api-handlers.server";

export type { WorkoutPlan };

export const generateWorkoutPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: unknown) => WorkoutInputSchema.parse(i))
  .handler(async ({ data, context }) =>
    runGenerateWorkout(context.supabase, context.userId, data),
  );
