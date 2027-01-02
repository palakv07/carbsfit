import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CoachInputSchema, runAskCoach } from "./api-handlers.server";

export const askCoach = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: unknown) => CoachInputSchema.parse(i))
  .handler(async ({ data, context }) => runAskCoach(context.supabase, data));
