// Deno runtime only (Supabase Edge Functions). Excluded from the Node tsc project.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const corsHeaders = (origin: string | null): Record<string, string> => {
  const allowed = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const ok = origin !== null && allowed.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin : (allowed[0] ?? "null"),
    "Access-Control-Allow-Headers":
      "authorization, content-type, x-client-info, apikey, x-user-llm-key",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
};

const json = (status: number, body: unknown, cors: Record<string, string>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

export type GuardResult =
  | {
      ok: true;
      userId: string;
      supabase: SupabaseClient;
      remaining: number;
      resetAt: string;
      cors: Record<string, string>;
    }
  | { ok: false; response: Response };

export const guardRequest = async (
  req: Request,
  kind: "assist" | "ask",
  opts: { byok?: boolean } = {},
): Promise<GuardResult> => {
  const cors = corsHeaders(req.headers.get("origin"));
  const origin = req.headers.get("origin");
  const allowed = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim());
  if (origin && !allowed.includes(origin)) {
    return {
      ok: false,
      response: json(
        403,
        { code: "origin", message: "Origin not allowed" },
        cors,
      ),
    };
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return {
      ok: false,
      response: json(401, { code: "auth", message: "Sign in required" }, cors),
    };
  }
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      response: json(401, { code: "auth", message: "Sign in required" }, cors),
    };
  }

  const { data, error } = await supabase.rpc("consume_quota", {
    p_kind: kind,
    p_byok: opts.byok ?? false,
  });
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) {
    return {
      ok: false,
      response: json(
        500,
        { code: "provider", message: "Could not check quota" },
        cors,
      ),
    };
  }
  if (!row.allowed) {
    const body = { remaining: row.remaining, resetAt: row.reset_at };
    switch (row.reason) {
      case "no_consent":
        return {
          ok: false,
          response: json(
            403,
            { code: "consent", message: "Turn on AI first", ...body },
            cors,
          ),
        };
      case "capacity":
        return {
          ok: false,
          response: json(
            429,
            {
              code: "capacity",
              message: "AI capacity for today is used up",
              ...body,
            },
            cors,
          ),
        };
      default:
        return {
          ok: false,
          response: json(
            429,
            { code: "quota", message: "AI request limit reached", ...body },
            cors,
          ),
        };
    }
  }
  return {
    ok: true,
    userId: userData.user.id,
    supabase,
    remaining: row.remaining,
    resetAt: row.reset_at,
    cors,
  };
};

export const errorResponse = json;
