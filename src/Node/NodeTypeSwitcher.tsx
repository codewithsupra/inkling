import { useOverflowsScreenBottom } from "../Page/hooks/useOverflowsScreenBottom";
import type { MenuOption } from "./nodeTypes";
import type { NodeType } from "../utils/types";

type NodeTypeSwitcherProps = {
  options: MenuOption[];
  selectedIndex: number;
  onSelect(option: MenuOption): void;
};

const iconProps = {
  viewBox: "0 0 24 24",
  width: 18,
  height: 18,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const ICONS: Partial<Record<NodeType, React.ReactNode>> = {
  text: (
    <svg {...iconProps}>
      <path d="M5 7V5h14v2M12 5v14M9 19h6" />
    </svg>
  ),
  heading1: (
    <svg {...iconProps}>
      <path d="M4 6v12M12 6v12M4 12h8M17 10l3-2v10" />
    </svg>
  ),
  heading2: (
    <svg {...iconProps}>
      <path d="M4 6v12M12 6v12M4 12h8M16 10a2.5 2.5 0 0 1 4.5 1.5c0 2-4.5 4-4.5 6.5h4.5" />
    </svg>
  ),
  heading3: (
    <svg {...iconProps}>
      <path d="M4 6v12M12 6v12M4 12h8M16 9.5h4l-2 3a2.5 2.5 0 1 1-2 3.8" />
    </svg>
  ),
  list: (
    <svg {...iconProps}>
      <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
    </svg>
  ),
  image: (
    <svg {...iconProps}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M20.5 16l-5-5-8 8" />
    </svg>
  ),
};

const AI_ICON = (
  <svg {...iconProps}>
    <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8L18 15z" />
  </svg>
);

export const NodeTypeSwitcher = ({
  options,
  selectedIndex,
  onSelect,
}: NodeTypeSwitcherProps) => {
  const [listRef, overflowsBottom] = useOverflowsScreenBottom<HTMLDivElement>();

  return (
    <div
      ref={listRef}
      className={`absolute left-6 z-20 w-72 animate-pop-in rounded-2xl border border-line bg-raised/90 p-1.5 shadow-2xl backdrop-blur-xl ${
        overflowsBottom
          ? "bottom-full mb-1 origin-bottom-left"
          : "top-full mt-1 origin-top-left"
      }`}
    >
      <ul role="listbox">
        {options.map((option, i) => {
          const selected = i === selectedIndex;
          return (
            <li
              key={option.kind === "node" ? option.type : "ai"}
              role="option"
              aria-selected={selected}
              // mouseDown (not click) with preventDefault keeps the caret in the node
              onMouseDown={(event) => {
                event.preventDefault();
                onSelect(option);
              }}
              className={`flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 transition-colors ${
                selected ? "bg-accent-soft" : "hover:bg-ink/5"
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 transition-colors ${
                  selected
                    ? "bg-surface text-accent ring-accent/40"
                    : "bg-surface text-muted ring-line"
                }`}
              >
                {option.kind === "node" ? ICONS[option.type] : AI_ICON}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-ink">
                  {option.label}
                </span>
                <span className="truncate text-xs text-muted">
                  {option.hint}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-1 flex items-center gap-3 border-t border-line px-2 pt-1.5 pb-0.5 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <kbd className="rounded bg-ink/5 px-1 font-sans ring-1 ring-line">
            ↑↓
          </kbd>
          move
        </span>
        <span className="flex items-center gap-1.5">
          <kbd className="rounded bg-ink/5 px-1 font-sans ring-1 ring-line">
            ↵
          </kbd>
          choose
        </span>
      </div>
    </div>
  );
};
