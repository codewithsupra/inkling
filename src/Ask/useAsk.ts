import { useCallback, useEffect, useRef, useState } from "react";
import { AiError, describeAiError } from "../ai/aiErrors";
import { streamAi, type Citation } from "../ai/streamAi";

export type AskMessage = {
  role: "user" | "assistant";
  text: string;
  citations?: Citation[];
};

/** Per-session chat state only; nothing is persisted. */
export const useAsk = () => {
  const [messages, setMessages] = useState<AskMessage[]>([]);
  const [state, setState] = useState<"idle" | "streaming" | "error">("idle");
  const [error, setError] = useState<string>();
  const [remaining, setRemaining] = useState<number>();
  const controller = useRef<AbortController | null>(null);
  const lastQuestion = useRef("");

  const abort = () => {
    controller.current?.abort();
    controller.current = null;
  };
  useEffect(() => abort, []);

  const patchLast = (fn: (m: AskMessage) => AskMessage) =>
    setMessages((all) => all.map((m, i) => (i === all.length - 1 ? fn(m) : m)));

  const send = useCallback((question: string, keepUserMessage: boolean) => {
    abort();
    lastQuestion.current = question;
    const ctrl = new AbortController();
    controller.current = ctrl;
    setError(undefined);
    setState("streaming");
    setMessages((all) => [
      ...all,
      ...(keepUserMessage ? [] : [{ role: "user" as const, text: question }]),
      { role: "assistant", text: "" },
    ]);
    streamAi({
      fn: "ai-ask",
      body: { question },
      signal: ctrl.signal,
      onDelta: (t) => patchLast((m) => ({ ...m, text: m.text + t })),
      onCitations: (c) => patchLast((m) => ({ ...m, citations: c })),
    })
      .then(({ remaining }) => {
        setRemaining(remaining);
        setState("idle");
      })
      .catch((e: unknown) => {
        if ((e as Error).name === "AbortError") return;
        if (e instanceof AiError && e.remaining !== undefined)
          setRemaining(e.remaining);
        setError(
          e instanceof AiError
            ? describeAiError(e)
            : "Something went wrong. Try again.",
        );
        setState("error");
        // drop the empty assistant bubble from the failed attempt
        setMessages((all) =>
          all.length &&
          all[all.length - 1].role === "assistant" &&
          !all[all.length - 1].text
            ? all.slice(0, -1)
            : all,
        );
      });
  }, []);

  const ask = useCallback(
    (question: string) => send(question.trim(), false),
    [send],
  );
  const retry = useCallback(() => {
    if (lastQuestion.current) send(lastQuestion.current, true);
  }, [send]);
  const stop = useCallback(() => {
    abort();
    setState("idle");
  }, []);

  return { messages, state, error, remaining, ask, stop, retry };
};
