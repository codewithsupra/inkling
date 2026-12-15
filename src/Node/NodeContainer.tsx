import { useSortable } from "@dnd-kit/sortable";
import type { CSSProperties, ReactNode } from "react";

type NodeContainerProps = {
  id: string;
  children: ReactNode;
};

export const NodeContainer = ({ id, children }: NodeContainerProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: CSSProperties = {
    transform: transform
      ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
      : undefined,
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      data-block-id={id}
      style={style}
      className={`group/node relative w-full animate-node-in rounded-xl transition-shadow ${
        isDragging ? "scale-[1.015] bg-raised shadow-2xl ring-1 ring-line" : ""
      }`}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label="Drag to reorder"
        {...attributes}
        {...listeners}
        className="absolute top-1.5 left-0.5 z-10 flex h-6 w-5 cursor-grab touch-none items-center justify-center rounded-md text-faint opacity-0 transition hover:bg-ink/5 hover:text-ink focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none active:cursor-grabbing group-hover/node:opacity-100"
      >
        <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor">
          <circle cx="2" cy="2" r="1.4" />
          <circle cx="8" cy="2" r="1.4" />
          <circle cx="2" cy="7" r="1.4" />
          <circle cx="8" cy="7" r="1.4" />
          <circle cx="2" cy="12" r="1.4" />
          <circle cx="8" cy="12" r="1.4" />
        </svg>
      </button>
      {children}
    </div>
  );
};
