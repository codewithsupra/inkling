// Deno Edge Function: streams a writing-assistant completion as SSE.
import { corsHeaders, errorResponse, guardRequest } from "../_shared/guard.ts";
import {
  assertInputSize,
  CAPS,
  InputTooLarge,
  InvalidInput,
} from "../_shared/limits.ts";
import { createGeminiProvider } from "../_shared/gemini.ts";
import { buildAssistPrompt, type AssistAction } from "../_shared/prompts.ts";
import {
  ProviderError,
  withRetryOnce,
  type CompletionChunk,
} from "../_shared/provider.ts";
import { sseResponse, type SseEvent } from "../_shared/sse.ts";

const ACTIONS: AssistAction[] = [
  "continue",
  "summarize",
  "improve",
  "list",
  "custom",
];
const TIMEOUT_MS = 25_000;
const MAX_OUTPUT_TOKENS = 700;

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST")
    return errorResponse(405, { code: "method", message: "POST only" }, cors);

  let body: {
    action?: AssistAction;
    instruction?: string;
    selection?: string;
    context?: string;
  };
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, { code: "input", message: "Invalid JSON" }, cors);
  }
  if (
    !body.action ||
    !ACTIONS.includes(body.action) ||
    typeof body.selection !== "string"
  ) {
    return errorResponse(
      400,
      { code: "input", message: "Invalid request" },
      cors,
    );
  }
  const { action, selection } = body;
  const instruction = body.instruction ?? "";
  const context = body.context ?? "";

  // Size check first so oversized requests never consume quota.
  try {
    assertInputSize({ instruction, selection, context }, CAPS);
  } catch (e) {
    if (e instanceof InputTooLarge) {
      return errorResponse(
        413,
        { code: "too_large", message: `${e.field} is too long` },
        cors,
      );
    }
    throw e;
  }

  const userKey = req.headers.get("x-user-llm-key");
  const guard = await guardRequest(req, "assist", { byok: !!userKey });
  if (!guard.ok) return guard.response;

  const apiKey = userKey ?? Deno.env.get("GEMINI_API_KEY");
  const model = Deno.env.get("GEMINI_MODEL");
  if (!apiKey || !model) {
    return errorResponse(
      500,
      { code: "provider", message: "AI is not configured" },
      cors,
    );
  }
  const provider = createGeminiProvider({ apiKey, model });
  const { system, user } = buildAssistPrompt({
    action,
    instruction,
    selection,
    context,
  });

  const started = Date.now();
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const signal = AbortSignal.any([req.signal, timeout]);

  async function* run(): AsyncGenerator<SseEvent> {
    let tokensIn = 0;
    let tokensOut = 0;
    let outcome = "ok";
    try {
      const chunks = await withRetryOnce(async () => {
        const out: AsyncIterator<CompletionChunk> = provider
          .streamCompletion({
            system,
            user,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            signal,
          })
          [Symbol.asyncIterator]();
        // Pull the first chunk inside the retry so a 429 on connect is retried once.
        const first = await out.next();
        return { out, first };
      });
      let next = chunks.first;
      while (!next.done) {
        const c = next.value;
        if ("text" in c) yield { event: "delta", data: { text: c.text } };
        else {
          tokensIn = c.tokensIn;
          tokensOut = c.tokensOut;
        }
        next = await chunks.out.next();
      }
      yield { event: "done", data: { remaining: guard.remaining } };
    } catch (e) {
      if (req.signal.aborted) {
        outcome = "aborted";
        return;
      }
      outcome = "error";
      const timedOut = timeout.aborted;
      yield {
        event: "error",
        data: {
          code: timedOut ? "timeout" : "provider",
          message: timedOut
            ? "The AI took too long. Your page wasn't changed."
            : e instanceof ProviderError
              ? "The AI service is unavailable. Your page wasn't changed."
              : "Something went wrong. Your page wasn't changed.",
        },
      };
    } finally {
      await guard.supabase.rpc("record_usage", {
        p_kind: "assist",
        p_tokens_in: tokensIn,
        p_tokens_out: tokensOut,
        p_latency_ms: Date.now() - started,
        p_outcome: outcome,
      });
    }
  }

  return sseResponse(run(), guard.cors);
});
