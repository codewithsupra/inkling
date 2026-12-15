import { useEffect, useRef } from "react";

type Props = { onAccept(): void; onDecline(): void };

export const AiConsentDialog = ({ onAccept, onDecline }: Props) => {
  const accept = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    accept.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onDecline();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDecline]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 px-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onDecline()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-consent-title"
        className="w-full max-w-md animate-pop-in rounded-2xl border border-line bg-raised p-6 shadow-2xl"
      >
        <h2
          id="ai-consent-title"
          className="font-display text-xl font-bold tracking-tight text-ink"
        >
          Turn on AI features?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          When you use AI, the text you select and, for Ask, short excerpts from
          your pages are sent to Google Gemini to generate a reply. Nothing is
          sent until you use an AI feature, and AI never changes your page
          without you accepting.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Google handles that text under its Gemini API terms. Avoid putting
          passwords or other secrets in notes you use with AI.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onDecline}
            className="h-10 cursor-pointer rounded-xl px-4 text-sm font-medium text-muted transition hover:bg-accent-soft hover:text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft"
          >
            Not now
          </button>
          <button
            ref={accept}
            type="button"
            onClick={onAccept}
            className="h-10 cursor-pointer rounded-xl bg-ink px-4 text-sm font-medium text-canvas transition hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft active:scale-[0.99]"
          >
            Turn on AI
          </button>
        </div>
      </div>
    </div>
  );
};
