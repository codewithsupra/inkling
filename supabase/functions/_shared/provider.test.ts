import { describe, expect, test } from "vitest";
import {
  ProviderError,
  withRetryOnce,
  type CompletionChunk,
} from "./provider.ts";
import { createGeminiProvider } from "./gemini.ts";

describe("withRetryOnce", () => {
  test("retries a retryable error once and succeeds", async () => {
    let calls = 0;
    const result = await withRetryOnce(async () => {
      calls++;
      if (calls === 1) throw new ProviderError("busy", { retryable: true });
      return "ok";
    }, 0);
    expect(result).toBe("ok");
    expect(calls).toBe(2);
  });

  test("does not retry a non-retryable error", async () => {
    let calls = 0;
    await expect(
      withRetryOnce(async () => {
        calls++;
        throw new ProviderError("bad", { retryable: false });
      }, 0),
    ).rejects.toThrow("bad");
    expect(calls).toBe(1);
  });

  test("rethrows after the second failure", async () => {
    let calls = 0;
    await expect(
      withRetryOnce(async () => {
        calls++;
        throw new ProviderError("busy", { retryable: true });
      }, 0),
    ).rejects.toThrow("busy");
    expect(calls).toBe(2);
  });
});

const sseBody = (frames: object[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      const enc = new TextEncoder();
      for (const f of frames)
        c.enqueue(enc.encode(`data: ${JSON.stringify(f)}\r\n\r\n`));
      c.close();
    },
  });

describe("gemini adapter", () => {
  test("yields text chunks then a done chunk with token counts", async () => {
    let seenUrl = "";
    let seenKey = "";
    const fetchImpl = (async (url: string, init: RequestInit) => {
      seenUrl = url;
      seenKey = new Headers(init.headers).get("x-goog-api-key") ?? "";
      return new Response(
        sseBody([
          { candidates: [{ content: { parts: [{ text: "Hel" }] } }] },
          {
            candidates: [{ content: { parts: [{ text: "lo" }] } }],
            usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 2 },
          },
        ]),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    const p = createGeminiProvider({ apiKey: "k1", model: "m1", fetchImpl });
    const out: CompletionChunk[] = [];
    for await (const c of p.streamCompletion({
      system: "s",
      user: "u",
      maxOutputTokens: 100,
    }))
      out.push(c);
    expect(out).toEqual([
      { text: "Hel" },
      { text: "lo" },
      { done: true, tokensIn: 7, tokensOut: 2 },
    ]);
    expect(seenUrl).toContain("models/m1:streamGenerateContent?alt=sse");
    expect(seenKey).toBe("k1");
  });

  test("maps a 429 to a retryable ProviderError that never includes the key", async () => {
    const fetchImpl = (async () =>
      new Response("quota", { status: 429 })) as unknown as typeof fetch;
    const p = createGeminiProvider({
      apiKey: "SECRETKEY",
      model: "m",
      fetchImpl,
    });
    const run = async () => {
      for await (const _ of p.streamCompletion({
        system: "s",
        user: "u",
        maxOutputTokens: 1,
      }))
        void _;
    };
    await expect(run()).rejects.toMatchObject({ retryable: true, status: 429 });
    await expect(run()).rejects.toSatisfy(
      (e: Error) => !e.message.includes("SECRETKEY"),
    );
  });
});
