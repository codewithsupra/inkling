import { useEffect, useRef, useState } from "react";
import type { AssistAction } from "../../supabase/functions/_shared/prompts";
import { CAPS } from "../ai/caps";

type Props = {
  onRun(action: AssistAction, instruction?: string): void;
  onClose(): void;
};

const ACTIONS: {
  action: Exclude<AssistAction, "custom">;
  label: string;
  hint: string;
}[] = [
  {
    action: "continue",
    label: "Continue writing",
    hint: "Pick up where the block above stops",
  },
  {
    action: "summarize",
    label: "Summarize",
    hint: "A short summary below the block",
  },
  { action: "improve", label: "Improve", hint: "Clearer, tighter wording" },
  {
    action: "list",
    label: "Turn into a list",
    hint: "Bullets from the block above",
  },
];

export const AssistMenu = ({ onRun, onClose }: Props) => {
  const [instruction, setInstruction] = useState("");
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);

  return (
    <div
      role="menu"
      aria-label="Ask AI"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="mx-3 mt-1 w-72 animate-pop-in rounded-2xl border border-line bg-raised/90 p-1.5 shadow-2xl backdrop-blur-xl"
    >
      {ACTIONS.map((a, i) => (
        <button
          key={a.action}
          ref={i === 0 ? first : undefined}
          role="menuitem"
          type="button"
          onClick={() => onRun(a.action)}
          className="flex w-full cursor-pointer flex-col rounded-xl px-3 py-1.5 text-left transition-colors hover:bg-ink/5 focus:bg-accent-soft focus:outline-none"
        >
          <span className="text-sm font-medium text-ink">{a.label}</span>
          <span className="text-xs text-muted">{a.hint}</span>
        </button>
      ))}
      <form
        className="mt-1 border-t border-line p-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (instruction.trim()) onRun("custom", instruction.trim());
        }}
      >
        <input
          value={instruction}
          maxLength={CAPS.instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Or tell the AI what to do…"
          aria-label="Custom instruction"
          className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none placeholder:text-faint focus:ring-4 focus:ring-accent-soft"
        />
      </form>
    </div>
  );
};
