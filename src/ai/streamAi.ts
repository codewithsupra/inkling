import { supabase } from "../supabaseclient";
import { AiError, type AiErrorCode } from "./aiErrors";
import { getKey } from "./byokStore";

export type Citation = { slug: string; title: string; blockIds: string[] };

type StreamArgs = {
  fn: "ai-assist" | "ai-ask";
  body: unknown;
  signal: AbortSignal;
  onDelta(text: string): void;
  onCitations?(c: Citation[]): void;
};

const KNOWN: AiErrorCode[] = [
  "consent",
  "quota",
  "capacity",
  "provider",
  "timeout",
  "network",
];
const asCode = (c: unknown): AiErrorCode =>
  KNOWN.includes(c as AiErrorCode) ? (c as AiErrorCode) : "provider";

export const streamAi = async ({
  fn,
  body,
  signal,
  onDelta,
  onCitations,
}: StreamArgs): Promise<{ remaining: number }> => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${fn}`;

  const userKey = getKey();
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token ?? ""}`,
        apikey: import.meta.env.VITE_SUPABASE_API_KEY ?? "",
        ...(userKey ? { "x-user-llm-key": userKey } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new AiError("network", "Network error");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new AiError(
      asCode(err.code),
      err.message ?? `Request failed (${res.status})`,
      {
        remaining: err.remaining,
        resetAt: err.resetAt,
      },
    );
  }
  if (!res.body) throw new AiError("provider", "Empty response");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let remaining = 0;
  let sawDone = false;

  const handle = (frame: string) => {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of frame.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) return;
    const data = JSON.parse(dataLines.join("\n"));
    if (event === "delta") onDelta(data.text);
    else if (event === "citations") onCitations?.(data);
    else if (event === "done") {
      remaining = data.remaining ?? 0;
      sawDone = true;
    } else if (event === "error")
      throw new AiError(asCode(data.code), data.message ?? "AI error");
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split(/\r?\n\r?\n/);
    buffer = frames.pop() ?? "";
    for (const f of frames) handle(f);
  }
  if (buffer.trim()) handle(buffer);
  // a cut connection must not look like a finished answer
  if (!sawDone) throw new AiError("network", "The response was cut off");
  return { remaining };
};
