import { useCallback, useEffect, useRef, useState } from "react";
import type { AssistAction } from "../../supabase/functions/_shared/prompts";
import { AiError, describeAiError } from "./aiErrors";
import { streamAi } from "./streamAi";

export type AssistArgs = {
  instruction?: string;
  selection: string;
  context: string;
};
type State = "idle" | "streaming" | "ready" | "error";

export const useAssist = () => {
  const [state, setState] = useState<State>("idle");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string>();
  const [remaining, setRemaining] = useState<number>();
  const controller = useRef<AbortController | null>(null);
  const last = useRef<{ action: AssistAction; args: AssistArgs } | null>(null);

  const abort = () => {
    controller.current?.abort();
    controller.current = null;
  };
  useEffect(() => abort, []);

  const run = useCallback((action: AssistAction, args: AssistArgs) => {
    abort();
    last.current = { action, args };
    const ctrl = new AbortController();
    controller.current = ctrl;
    setDraft("");
    setError(undefined);
    setState("streaming");
    streamAi({
      fn: "ai-assist",
      body: { action, ...args },
      signal: ctrl.signal,
      onDelta: (t) => setDraft((d) => d + t),
    })
      .then(({ remaining }) => {
        setRemaining(remaining);
        setState("ready");
      })
      .catch((e: unknown) => {
        if ((e as Error).name === "AbortError") return;
        if (e instanceof AiError && e.remaining !== undefined)
          setRemaining(e.remaining);
        setError(
          e instanceof AiError
            ? describeAiError(e)
            : "Something went wrong. Your page wasn't changed.",
        );
        setState("error");
      });
  }, []);

  /** Stop keeps whatever has streamed so far as a reviewable draft. */
  const stop = useCallback(() => {
    abort();
    setState((s) => (s === "streaming" ? "ready" : s));
  }, []);

  const retry = useCallback(() => {
    if (last.current) run(last.current.action, last.current.args);
  }, [run]);

  const discard = useCallback(() => {
    abort();
    setDraft("");
    setError(undefined);
    setState("idle");
  }, []);

  return { state, draft, error, remaining, run, stop, retry, discard };
};
