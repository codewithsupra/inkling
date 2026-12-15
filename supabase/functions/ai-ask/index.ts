// Deno Edge Function: answers a question from the caller's own pages (RAG) and streams it as SSE.
import { corsHeaders, errorResponse, guardRequest } from "../_shared/guard.ts";
import { assertInputSize, CAPS, InputTooLarge } from "../_shared/limits.ts";
import { createGeminiProvider } from "../_shared/gemini.ts";
import { buildAskPrompt } from "../_shared/prompts.ts";
import {
  withRetryOnce,
  ProviderError,
  type CompletionChunk,
} from "../_shared/provider.ts";
import { SIMILARITY_FLOOR, TOP_K } from "../_shared/retrieval.ts";
import { extractCitedNumbers } from "../_shared/citations.ts";
import { sseResponse, type SseEvent } from "../_shared/sse.ts";

// deno-lint-ignore no-explicit-any
declare const Supabase: any;
const embedder = new Supabase.ai.Session("gte-small");

const TIMEOUT_MS = 30_000;
const MAX_OUTPUT_TOKENS = 700;
const NOT_FOUND = "I couldn't find that in your pages.";

type Match = {
  page_id: number;
  slug: string;
  title: string;
  block_ids: string[];
  content: string;
  similarity: number;
};

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST")
    return errorResponse(405, { code: "method", message: "POST only" }, cors);

  let question: string;
  try {
    const body = await req.json();
    question = typeof body.question === "string" ? body.question.trim() : "";
  } catch {
    return errorResponse(400, { code: "input", message: "Invalid JSON" }, cors);
  }
  if (!question)
    return errorResponse(
      400,
      { code: "input", message: "Ask a question" },
      cors,
    );

  try {
    assertInputSize({ question }, CAPS);
  } catch (e) {
    if (e instanceof InputTooLarge) {
      return errorResponse(
        413,
        { code: "too_large", message: "That question is too long" },
        cors,
      );
    }
    throw e;
  }

  const userKey = req.headers.get("x-user-llm-key");
  const guard = await guardRequest(req, "ask", { byok: !!userKey });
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

  const started = Date.now();
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const signal = AbortSignal.any([req.signal, timeout]);

  async function* run(): AsyncGenerator<SseEvent> {
    let tokensIn = 0;
    let tokensOut = 0;
    let outcome = "ok";
    try {
      const vector = Array.from(
        await embedder.run(question, { mean_pool: true, normalize: true }),
      );
      // Runs as the caller, so RLS on page_chunks/pages limits this to their own content.
      const { data, error } = await guard.supabase.rpc("match_chunks", {
        query_embedding: JSON.stringify(vector),
        match_count: TOP_K,
      });
      if (error) throw error;
      const matches = ((data ?? []) as Match[]).filter(
        (m) => m.similarity >= SIMILARITY_FLOOR,
      );

      if (matches.length === 0) {
        yield { event: "delta", data: { text: NOT_FOUND } };
        yield { event: "citations", data: [] };
        yield { event: "done", data: { remaining: guard.remaining } };
        return;
      }

      const { system, user } = buildAskPrompt({
        question,
        chunks: matches.map((m, i) => ({
          n: i + 1,
          title: m.title,
          content: m.content,
        })),
      });
      const provider = createGeminiProvider({ apiKey, model });
      const { out, first } = await withRetryOnce(async () => {
        const it: AsyncIterator<CompletionChunk> = provider
          .streamCompletion({
            system,
            user,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            signal,
          })
          [Symbol.asyncIterator]();
        return { out: it, first: await it.next() };
      });

      let answer = "";
      let next = first;
      while (!next.done) {
        const c = next.value;
        if ("text" in c) {
          answer += c.text;
          yield { event: "delta", data: { text: c.text } };
        } else {
          tokensIn = c.tokensIn;
          tokensOut = c.tokensOut;
        }
        next = await out.next();
      }

      const cited = extractCitedNumbers(answer, matches.length);
      const used = cited.length ? cited.map((n) => matches[n - 1]) : matches;
      const byPage = new Map<
        string,
        { slug: string; title: string; blockIds: string[] }
      >();
      for (const m of used) {
        const entry = byPage.get(m.slug) ?? {
          slug: m.slug,
          title: m.title,
          blockIds: [],
        };
        for (const id of m.block_ids)
          if (!entry.blockIds.includes(id)) entry.blockIds.push(id);
        byPage.set(m.slug, entry);
      }
      yield { event: "citations", data: [...byPage.values()] };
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
            ? "The AI took too long. Try again."
            : e instanceof ProviderError
              ? "The AI service is unavailable. Try again later."
              : "Something went wrong. Try again.",
        },
      };
    } finally {
      await guard.supabase.rpc("record_usage", {
        p_kind: "ask",
        p_tokens_in: tokensIn,
        p_tokens_out: tokensOut,
        p_latency_ms: Date.now() - started,
        p_outcome: outcome,
      });
    }
  }

  return sseResponse(run(), guard.cors);
});
