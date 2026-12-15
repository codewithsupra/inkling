import { useLocation, useNavigate } from "react-router-dom";
import type { Citation } from "../ai/streamAi";
import { pickCitedBlock } from "./pickCitedBlock";
import { scrollToBlock } from "./scrollToBlock";

export const CitationLink = ({
  citation,
  onNavigate,
}: {
  citation: Citation;
  onNavigate?(): void;
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const blockId = pickCitedBlock(citation.blockIds);

  const go = () => {
    onNavigate?.();
    if (location.pathname === `/${citation.slug}`) {
      if (blockId) scrollToBlock(blockId);
      return;
    }
    navigate(
      `/${citation.slug}${blockId ? `?block=${encodeURIComponent(blockId)}` : ""}`,
    );
  };

  return (
    <button
      type="button"
      onClick={go}
      className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1 text-xs font-medium text-ink transition hover:border-accent/50 hover:bg-accent-soft focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft"
    >
      <svg
        viewBox="0 0 24 24"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5" />
      </svg>
      <span className="truncate">{citation.title || "Untitled"}</span>
    </button>
  );
};
