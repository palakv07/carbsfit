import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  CoachInputSchema,
  ScanInputSchema,
  WorkoutInputSchema,
  runAnalyzeMeal,
  runAskCoach,
  runGenerateWorkout,
} from "./api-handlers.server";

function getAllowedOrigins(): Set<string> {
  const defaults = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:4173",
    "http://localhost",
    "https://localhost",
  ];
  const extra = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set([...defaults, ...extra]);
}

function corsHeaders(request: Request): HeadersInit {
  const origin = request.headers.get("origin");
  if (origin && getAllowedOrigins().has(origin)) {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
  }
  return {};
}

function jsonResponse(request: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(request),
    },
  });
}

async function authenticateBearer(request: Request) {
  const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const SUPABASE_PUBLISHABLE_KEY =
    process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw Object.assign(new Error("Server authentication is not configured."), { status: 503 });
  }

  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    throw Object.assign(new Error("Sign in required."), { status: 401 });
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw Object.assign(new Error("Missing access token."), { status: 401 });
  }

  const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims?.sub) {
    throw Object.assign(new Error("Session expired. Please sign in again."), { status: 401 });
  }

  return { supabase, userId: data.claims.sub };
}

export async function handleApiRequest(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) return null;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  if (url.pathname === "/api/health" && request.method === "GET") {
    return jsonResponse(request, { ok: true, service: "carbsfit-api" });
  }

  try {
    if (request.method !== "POST") {
      return jsonResponse(request, { error: "Method not allowed" }, 405);
    }

    const { supabase, userId } = await authenticateBearer(request);

    if (url.pathname === "/api/account/delete") {
      if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
        return jsonResponse(
          request,
          {
            error:
              "Account deletion requires SUPABASE_SERVICE_ROLE_KEY on the server. Contact support or configure the backend.",
          },
          503,
        );
      }
      const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (error) {
        console.error("[CarbsFit] account deletion failed:", error.message);
        return jsonResponse(request, { error: "Could not delete account. Please try again." }, 500);
      }
      return jsonResponse(request, { deleted: true });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(request, { error: "Invalid JSON request body." }, 400);
    }

    if (url.pathname === "/api/ai/scan") {
      const input = ScanInputSchema.parse(body);
      const result = await runAnalyzeMeal(supabase, input);
      return jsonResponse(request, result);
    }

    if (url.pathname === "/api/ai/workout") {
      const input = WorkoutInputSchema.parse(body);
      const plan = await runGenerateWorkout(supabase, userId, input);
      return jsonResponse(request, plan);
    }

    if (url.pathname === "/api/ai/coach") {
      const input = CoachInputSchema.parse(body);
      const reply = await runAskCoach(supabase, input);
      return jsonResponse(request, reply);
    }

    return jsonResponse(request, { error: "Endpoint not found" }, 404);
  } catch (err) {
    const status =
      typeof err === "object" && err !== null && "status" in err && typeof err.status === "number"
        ? err.status
        : err instanceof Error && err.name === "ZodError"
          ? 400
          : 500;
    const message =
      status === 400
        ? "Please check your input and try again."
        : err instanceof Error
          ? err.message
          : "Something went wrong on the server.";
    if (status >= 500) console.error("[CarbsFit API]", url.pathname, err);
    return jsonResponse(request, { error: message }, status);
  }
}
