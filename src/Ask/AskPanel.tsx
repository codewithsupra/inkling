import { useEffect, useRef, useState, type FormEvent } from "react";
import { CAPS } from "../ai/caps";
import { AiConsentDialog } from "../ai/AiConsentDialog";
import { AiSettings } from "../ai/AiSettings";
import { useAiConsent } from "../ai/useAiConsent";
import { useAskPanel } from "./AskContext";
import { CitationLink } from "./CitationLink";
import { stripCitationMarkers } from "./stripCitationMarkers";
import { useAsk } from "./useAsk";
import { useIndexingStatus } from "./useIndexingStatus";

export const AskPanel = () => {
  const { open, setOpen } = useAskPanel();
  const consent = useAiConsent();
  const ask = useAsk();
  const indexing = useIndexingStatus(open);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const opener = useRef<Element | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      opener.current = document.activeElement;
      inputRef.current?.focus();
    } else if (opener.current instanceof HTMLElement) {
      opener.current.focus();
    }
  }, [open]);

  // closing the panel must cancel an in-flight request, not just hide it
  const { stop } = ask;
  useEffect(() => {
    if (!open) stop();
  }, [open, stop]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [ask.messages]);

  if (!open) return null;

  if (consent.status === "needed") {
    return (
      <AiConsentDialog
        onAccept={consent.grant}
        onDecline={() => setOpen(false)}
      />
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || ask.state === "streaming") return;
    setInput("");
    ask.ask(q);
  };

  const hint =
    indexing === "indexing"
      ? "Indexing your pages… answers may be incomplete for a moment."
      : indexing === "empty"
        ? "Write a few notes, then ask about them."
        : null;

  return (
    <aside
      role="dialog"
      aria-label="Ask your workspace"
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      className="fixed top-0 right-0 z-40 flex h-full w-full max-w-md animate-pop-in flex-col border-l border-line bg-raised/95 shadow-2xl backdrop-blur-xl"
    >
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-line px-4">
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">
          Ask your workspace
        </h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-ink/5 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          ✕
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {ask.messages.length === 0 && (
          <p className="text-sm text-muted">
            Ask a question and I'll answer from your own pages, with links to
            where it came from.
          </p>
        )}
        {ask.messages.map((m, i) =>
          m.role === "user" ? (
            <p
              key={i}
              className="ml-8 rounded-2xl bg-ink px-3.5 py-2 text-sm text-canvas"
            >
              {m.text}
            </p>
          ) : (
            <div key={i} className="mr-4">
              {/* Model output is plain text: React escapes it; CSS keeps the line breaks. */}
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink">
                {stripCitationMarkers(m.text) || (
                  <span className="text-faint">Thinking…</span>
                )}
              </p>
              {m.citations && m.citations.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.citations.map((c) => (
                    <CitationLink
                      key={c.slug}
                      citation={c}
                      onNavigate={() =>
                        window.innerWidth < 768 && setOpen(false)
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        {ask.error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {ask.error}{" "}
            <button
              type="button"
              onClick={ask.retry}
              className="cursor-pointer font-medium underline"
            >
              Retry
            </button>
          </p>
        )}
        <div ref={bottom} />
      </div>

      <form
        onSubmit={submit}
        className="shrink-0 border-t border-line p-3 pb-16"
      >
        {hint && <p className="mb-2 text-xs text-muted">{hint}</p>}
        <div className="flex gap-2">
          <input
            ref={inputRef}
            value={input}
            maxLength={CAPS.question}
            onChange={(e) => setInput(e.target.value)}
            placeholder="What did I decide about…"
            aria-label="Your question"
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none placeholder:text-faint focus:ring-4 focus:ring-accent-soft"
          />
          {ask.state === "streaming" ? (
            <button
              type="button"
              onClick={ask.stop}
              className="h-10 cursor-pointer rounded-xl bg-ink/5 px-4 text-sm font-medium text-ink hover:bg-ink/10"
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="h-10 cursor-pointer rounded-xl bg-ink px-4 text-sm font-medium text-canvas transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Ask
            </button>
          )}
        </div>
        {ask.remaining !== undefined && (
          <p className="mt-2 text-xs text-faint">
            {ask.remaining} AI requests left today
          </p>
        )}
        <AiSettings />
      </form>
    </aside>
  );
};
