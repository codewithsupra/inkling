type Props = {
  state: "streaming" | "ready" | "error";
  draft: string;
  error?: string;
  remaining?: number;
  onStop(): void;
  onAccept(): void;
  onDiscard(): void;
  onRetry(): void;
};

const button =
  "h-8 cursor-pointer rounded-lg px-3 text-sm font-medium transition focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft";

export const DraftCard = ({
  state,
  draft,
  error,
  remaining,
  onStop,
  onAccept,
  onDiscard,
  onRetry,
}: Props) => (
  <div
    role="region"
    aria-label="AI draft"
    className="mx-3 mt-1 animate-pop-in rounded-2xl border border-accent/30 bg-raised p-3 shadow-lg"
  >
    {state === "error" ? (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        {error}
      </p>
    ) : (
      // Model output is always plain text: React escapes it, whitespace is preserved with CSS.
      <p
        aria-live="polite"
        className="text-[15px] leading-6 whitespace-pre-wrap text-ink"
      >
        {draft || <span className="text-faint">Thinking…</span>}
      </p>
    )}
    <div className="mt-3 flex items-center gap-2">
      {state === "streaming" && (
        <button
          type="button"
          onClick={onStop}
          className={`${button} bg-ink/5 text-ink hover:bg-ink/10`}
        >
          Stop
        </button>
      )}
      {state === "ready" && draft && (
        <button
          type="button"
          onClick={onAccept}
          className={`${button} bg-ink text-canvas hover:opacity-90`}
        >
          Accept
        </button>
      )}
      {state !== "streaming" && (
        <button
          type="button"
          onClick={onRetry}
          className={`${button} text-muted hover:bg-ink/5 hover:text-ink`}
        >
          Retry
        </button>
      )}
      <button
        type="button"
        onClick={onDiscard}
        className={`${button} text-muted hover:bg-ink/5 hover:text-ink`}
      >
        Discard
      </button>
      {remaining !== undefined && (
        <span className="ml-auto text-xs text-faint">
          {remaining} AI requests left today
        </span>
      )}
    </div>
  </div>
);
