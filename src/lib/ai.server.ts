import type { SupabaseClient } from "@supabase/supabase-js";

/** Rate-limits the signed-in user, then calls the configured OpenAI-compatible AI gateway. */
export async function callAI(
  supabase: SupabaseClient<any>,
  messages: unknown[],
  json = true,
): Promise<string> {
  const key = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error(
      "AI features are not configured on the server yet (missing AI_API_KEY). You can still log meals and workouts manually.",
    );
  }

  const { data: allowed, error } = await supabase.rpc("consume_ai_quota");
  if (error) {
    console.error("[CarbsFit AI] quota check failed:", error.message);
    throw new Error("Could not verify your AI usage limit. Please try again shortly.");
  }
  if (!allowed) {
    throw new Error("Daily AI limit reached (30 requests/24h). Try again tomorrow or log manually.");
  }

  let res: Response;
  try {
    res = await fetch(
      process.env.AI_GATEWAY_URL || "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({
          model: process.env.AI_MODEL || "gpt-4o-mini",
          max_tokens: 1000,
          messages,
          ...(json ? { response_format: { type: "json_object" } } : {}),
        }),
      },
    );
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    throw new Error(
      isTimeout
        ? "AI request timed out. Please try again or log manually."
        : "Could not reach the AI service. Please try again later.",
    );
  }

  if (!res.ok) {
    console.error("[CarbsFit AI] upstream status", res.status);
    if (res.status === 429) {
      throw new Error("AI service is busy right now. Please wait a moment and retry.");
    }
    throw new Error("AI service is temporarily unavailable. Please try again or log manually.");
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: unknown } }[];
  };
  const out = data?.choices?.[0]?.message?.content;
  if (typeof out !== "string" || !out.trim()) {
    throw new Error("AI returned an empty response. Please try again.");
  }
  return out;
}
