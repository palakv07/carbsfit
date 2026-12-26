import type { SupabaseClient } from "@supabase/supabase-js";

/** Rate-limits the signed-in user, then calls the model. Throws instead of inventing data. */
export async function callAI(supabase: SupabaseClient<any>, messages: unknown[], json = true): Promise<string> {
  const key = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) throw new Error("AI is not configured yet. Set AI_API_KEY on the server.");

  const { data: allowed, error } = await supabase.rpc("consume_ai_quota");
  if (error) throw new Error("Could not verify your AI usage limit.");
  if (!allowed) throw new Error("Daily AI limit reached. Try again tomorrow.");

  const res = await fetch(process.env.AI_GATEWAY_URL || "https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model: process.env.AI_MODEL || "gpt-4o-mini",
      max_tokens: 900,
      messages,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) {
    console.error("[CarbsFit AI] upstream status", res.status);
    throw new Error("AI service is unavailable. Please try again.");
  }
  const out = (await res.json())?.choices?.[0]?.message?.content;
  if (typeof out !== "string" || !out) throw new Error("AI returned an empty answer.");
  return out;
}
