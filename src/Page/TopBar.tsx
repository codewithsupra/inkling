import { Link } from "react-router-dom";
import { useAuthSession } from "../auth/AuthSessionContext";
import { supabase } from "../supabaseclient";
import { usePages } from "../state/PagesContext";
import { useAppState } from "../state/AppStateContext";
import type { SaveStatus } from "./hooks/useAutosave";
import { ThemeToggle } from "./ThemeToggle";
import { useAskPanel } from "../Ask/AskContext";

const STATUS_LABEL: Record<SaveStatus, string> = {
  saved: "Saved",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  error: "Couldn't save",
};

const STATUS_DOT: Record<SaveStatus, string> = {
  saved: "bg-emerald-500",
  unsaved: "bg-faint",
  saving: "animate-pulse bg-accent",
  error: "bg-red-500",
};

const SaveIndicator = ({
  status,
  onRetry,
}: {
  status: SaveStatus;
  onRetry: () => void;
}) => (
  <div
    role="status"
    aria-live="polite"
    className="mr-1 flex items-center gap-2 text-xs text-muted"
  >
    <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`} />
    <span className="hidden sm:inline">{STATUS_LABEL[status]}</span>
    {status === "error" && (
      <button
        type="button"
        onClick={onRetry}
        className="cursor-pointer font-medium text-accent hover:underline focus:outline-none focus-visible:underline"
      >
        Retry
      </button>
    )}
  </div>
);

export const TopBar = () => {
  const { title, saveStatus, retrySave } = useAppState();
  const { sidebarOpen, toggleSidebar } = usePages();
  const { session, loading } = useAuthSession();
  const { setOpen: setAskOpen } = useAskPanel();

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/70 backdrop-blur-xl">
      <div className="mx-auto flex h-12 w-full max-w-5xl items-center justify-between gap-4 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
            aria-expanded={sidebarOpen}
            className="-ml-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <svg
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
              <path d="M9.5 4.5v15" />
            </svg>
          </button>
          <div
            aria-hidden
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-ink text-canvas"
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
              <path d="M6 4h12v3h-4.5v10H18v3H6v-3h4.5V7H6z" />
            </svg>
          </div>
          <span className="font-display text-[15px] font-semibold tracking-tight">
            Inkling
          </span>
          <span aria-hidden className="text-faint">
            /
          </span>
          <span className="truncate text-sm text-muted">
            {title || "Untitled"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <SaveIndicator status={saveStatus} onRetry={retrySave} />
          <button
            type="button"
            onClick={() => setAskOpen(true)}
            aria-label="Ask your workspace (Cmd or Ctrl plus K)"
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted transition-colors hover:bg-ink/5 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Ask
            <kbd className="hidden rounded bg-ink/5 px-1 font-sans text-xs ring-1 ring-line sm:inline">
              ⌘K
            </kbd>
          </button>
          {!loading &&
            (session ? (
              <>
                <span className="hidden max-w-40 truncate text-sm text-muted sm:block">
                  {session.user.is_anonymous
                    ? "Demo workspace"
                    : session.user.email}
                </span>
                <button
                  type="button"
                  onClick={() => supabase.auth.signOut()}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm text-muted transition-colors hover:bg-ink/5 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {session.user.is_anonymous ? "Leave demo" : "Sign out"}
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                className="rounded-lg px-2.5 py-1.5 text-sm text-muted transition-colors hover:bg-ink/5 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Sign in
              </Link>
            ))}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
};
