import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("../supabaseclient", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { access_token: "tok" } } }),
    },
  },
}));

import { streamAi } from "./streamAi";
import { AiError } from "./aiErrors";

const streamOf = (parts: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      const enc = new TextEncoder();
      for (const p of parts) c.enqueue(enc.encode(p));
      c.close();
    },
  });

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://x.supabase.co");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const run = (extra: Partial<Parameters<typeof streamAi>[0]> = {}) => {
  const deltas: string[] = [];
  const promise = streamAi({
    fn: "ai-assist",
    body: {},
    signal: new AbortController().signal,
    onDelta: (t) => deltas.push(t),
    ...extra,
  });
  return { deltas, promise };
};

test("frames split mid-line across chunks still yield exact deltas in order", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(
        streamOf([
          'event: delta\ndata: {"text":"Hel',
          'lo"}\n\nevent: delta\ndata: {"text":" world"}\n\n',
          'event: done\ndata: {"remaining":4}\n\n',
        ]),
        { status: 200 },
      ),
  );
  const { deltas, promise } = run();
  await expect(promise).resolves.toEqual({ remaining: 4 });
  expect(deltas).toEqual(["Hello", " world"]);
});

test("citations event reaches onCitations", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(
        streamOf([
          'event: citations\ndata: [{"slug":"a","title":"A","blockIds":["b1"]}]\n\n',
          'event: done\ndata: {"remaining":1}\n\n',
        ]),
        { status: 200 },
      ),
  );
  const seen: unknown[] = [];
  await run({ onCitations: (c) => seen.push(...c) }).promise;
  expect(seen).toEqual([{ slug: "a", title: "A", blockIds: ["b1"] }]);
});

test("a 429 capacity body throws AiError capacity", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(JSON.stringify({ code: "capacity", message: "m" }), {
        status: 429,
      }),
  );
  await expect(run().promise).rejects.toMatchObject({ code: "capacity" });
});

test("a 429 quota body carries remaining and resetAt", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(
        JSON.stringify({
          code: "quota",
          remaining: 0,
          resetAt: "2026-12-15T00:00:00Z",
        }),
        {
          status: 429,
        },
      ),
  );
  await expect(run().promise).rejects.toMatchObject({
    code: "quota",
    remaining: 0,
    resetAt: "2026-12-15T00:00:00Z",
  });
});

test("an error event in the stream throws AiError with its code", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(
        streamOf(['event: error\ndata: {"code":"timeout","message":"m"}\n\n']),
        {
          status: 200,
        },
      ),
  );
  await expect(run().promise).rejects.toMatchObject({ code: "timeout" });
});

test("a network failure becomes AiError network", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("failed to fetch");
  });
  const err = await run().promise.catch((e) => e);
  expect(err).toBeInstanceOf(AiError);
  expect(err.code).toBe("network");
});

test("aborting rejects with AbortError and no delta arrives afterwards", async () => {
  const ctrl = new AbortController();
  vi.stubGlobal("fetch", async (_u: string, init: RequestInit) => {
    return await new Promise<Response>((_res, rej) => {
      if (init.signal?.aborted)
        return rej(new DOMException("aborted", "AbortError"));
      init.signal?.addEventListener("abort", () =>
        rej(new DOMException("aborted", "AbortError")),
      );
    });
  });
  const { deltas, promise } = run({ signal: ctrl.signal });
  ctrl.abort();
  await expect(promise).rejects.toMatchObject({ name: "AbortError" });
  expect(deltas).toEqual([]);
});

test("a stream that ends without a done event is a network error, not success", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(streamOf(['event: delta\ndata: {"text":"partial"}\n\n']), {
        status: 200,
      }),
  );
  await expect(run().promise).rejects.toMatchObject({ code: "network" });
});
