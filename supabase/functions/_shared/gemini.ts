import {
  ProviderError,
  type CompletionChunk,
  type Provider,
} from "./provider.ts";

type GeminiOptions = {
  apiKey: string;
  model: string;
  fetchImpl?: typeof fetch;
};

type GeminiFrame = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
};

export const createGeminiProvider = ({
  apiKey,
  model,
  fetchImpl = fetch,
}: GeminiOptions): Provider => ({
  async *streamCompletion(req) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
    const res = await fetchImpl(url, {
      method: "POST",
      signal: req.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: req.system }] },
        contents: [{ role: "user", parts: [{ text: req.user }] }],
        generationConfig: { maxOutputTokens: req.maxOutputTokens },
      }),
    });
    if (!res.ok || !res.body) {
      throw new ProviderError(`Provider returned ${res.status}`, {
        retryable: res.status === 429 || res.status >= 500,
        status: res.status,
      });
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let tokensIn = 0;
    let tokensOut = 0;

    const parseFrame = (raw: string): CompletionChunk[] => {
      const dataLine = raw
        .split(/\r?\n/)
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trim())
        .join("");
      if (!dataLine) return [];
      let frame: GeminiFrame;
      try {
        frame = JSON.parse(dataLine);
      } catch {
        return [];
      }
      if (frame.usageMetadata) {
        tokensIn = frame.usageMetadata.promptTokenCount ?? tokensIn;
        tokensOut = frame.usageMetadata.candidatesTokenCount ?? tokensOut;
      }
      const text = (frame.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("");
      return text ? [{ text }] : [];
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";
      for (const f of frames) yield* parseFrame(f);
    }
    if (buffer.trim()) yield* parseFrame(buffer);
    yield { done: true, tokensIn, tokensOut };
  },
});
