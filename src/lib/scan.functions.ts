import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ScanInputSchema, runAnalyzeMeal, type ScanResult } from "./api-handlers.server";

export type { ScanResult };

export const analyzeMeal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: unknown) => ScanInputSchema.parse(i))
  .handler(async ({ data, context }) => runAnalyzeMeal(context.supabase, data));
