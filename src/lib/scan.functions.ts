import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callAI } from "./ai.server";

// Only inline images: a remote URL here would make the AI gateway fetch arbitrary addresses.
const Input = z.object({
  imageDataUrl: z.string().max(4_000_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
  day: z.string().date(),
});
const num = (max: number) => z.coerce.number().min(0).max(max).transform(Math.round);
const Result = z.object({
  name: z.string().min(1).max(120),
  portion: z.string().max(200),
  calories: num(5000), carbs: num(1000), protein: num(500), fat: num(500), fiber: num(200),
  score: z.enum(["A", "B", "C"]),
  scoreReason: z.string().max(400),
  swaps: z.array(z.object({ swap: z.string().max(200), benefit: z.string().max(200) })).max(3),
});
export type ScanResult = z.infer<typeof Result>;

const SYSTEM = `You analyze food photos (Indian dishes first, global too). Reply with JSON only:
{"name","portion","calories","carbs","protein","fat","fiber","score":"A"|"B"|"C","scoreReason","swaps":[{"swap","benefit"}]}
Macros are grams for the visible portion. Give up to 2 healthier swaps. If it is not food, name is "Not food" with zeros.`;

export const analyzeMeal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((i: unknown) => Input.parse(i))
  .handler(async ({ data, context }) => {
    const raw = await callAI(context.supabase, [
      { role: "system", content: SYSTEM },
      { role: "user", content: [{ type: "image_url", image_url: { url: data.imageDataUrl } }] },
    ]);
    const r = Result.parse(JSON.parse(raw));
    if (r.name.toLowerCase() !== "not food") {
      const { swaps: _s, scoreReason: _r, ...meal } = r;
      const { error } = await context.supabase.from("meals").insert({ ...meal, day: data.day });
      if (error) throw new Error("Could not save this meal.");
    }
    return r;
  });
