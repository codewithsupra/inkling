import { useState } from "react";
import { clearKey, getKey, setKey } from "./byokStore";

/** Small footer control for the Ask panel: use your own Gemini key for this tab. */
export const AiSettings = () => {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [active, setActive] = useState(() => getKey() !== null);

  return (
    <div className="mt-2 text-xs text-muted">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="cursor-pointer underline-offset-2 hover:underline focus:outline-none focus-visible:underline"
      >
        {active ? "Using your own key" : "Use your own Gemini key"}
      </button>
      {open && (
        <form
          className="mt-2 animate-node-in space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!value.trim()) return;
            setKey(value);
            setValue("");
            setActive(true);
            setOpen(false);
          }}
        >
          <p>
            Your key stays in this browser tab, is sent only with your AI
            requests, and is never stored on our servers. Your own key skips the
            daily limit.
          </p>
          <input
            type="password"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Gemini API key"
            aria-label="Gemini API key"
            autoComplete="off"
            className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none placeholder:text-faint focus:ring-4 focus:ring-accent-soft"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="h-8 cursor-pointer rounded-lg bg-ink px-3 text-sm font-medium text-canvas hover:opacity-90"
            >
              Use my key
            </button>
            {active && (
              <button
                type="button"
                onClick={() => {
                  clearKey();
                  setActive(false);
                  setOpen(false);
                }}
                className="h-8 cursor-pointer rounded-lg px-3 text-sm text-muted hover:bg-ink/5 hover:text-ink"
              >
                Remove key
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
