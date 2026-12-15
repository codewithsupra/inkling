export type SseEvent = {
  event: "delta" | "citations" | "done" | "error";
  data: unknown;
};

export const encodeSse = (e: SseEvent): string =>
  `event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`;

export const sseResponse = (
  events: AsyncIterable<SseEvent>,
  cors: Record<string, string>,
): Response => {
  const enc = new TextEncoder();
  const it = events[Symbol.asyncIterator]();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await it.next();
        if (done) controller.close();
        else controller.enqueue(enc.encode(encodeSse(value)));
      } catch {
        controller.enqueue(
          enc.encode(
            encodeSse({
              event: "error",
              data: { code: "provider", message: "Stream failed" },
            }),
          ),
        );
        controller.close();
      }
    },
    async cancel() {
      await it.return?.();
    },
  });
  return new Response(body, {
    headers: {
      ...cors,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
    },
  });
};
