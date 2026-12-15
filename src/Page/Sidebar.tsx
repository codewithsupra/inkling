import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { usePages } from "../state/PagesContext";

const icon = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const rowBase =
  "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors";

export const Sidebar = () => {
  const {
    pages,
    status,
    error,
    reload,
    addPage,
    removePage,
    sidebarOpen,
    closeSidebar,
  } = usePages();
  const { slug: currentSlug } = useParams();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // on small screens the sidebar is a drawer, so close it after navigating
  const closeOnMobile = () => {
    if (window.innerWidth < 768) closeSidebar();
  };

  const onNewPage = async () => {
    setCreating(true);
    setActionError(null);
    try {
      const page = await addPage();
      navigate(`/${page.slug}`);
      closeOnMobile();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Couldn't create a page.",
      );
    } finally {
      setCreating(false);
    }
  };

  const onDelete = async (id: string, slug: string) => {
    setActionError(null);
    try {
      await removePage(id);
      setConfirmingId(null);
      if (slug === currentSlug) {
        // land on another page, or "/" which creates a fresh one if none are left
        const next = pages.find((page) => page.id !== id);
        navigate(next ? `/${next.slug}` : "/", { replace: true });
      }
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Couldn't delete the page.",
      );
    }
  };

  return (
    <>
      {sidebarOpen && (
        <div
          aria-hidden
          onClick={closeSidebar}
          className="fixed inset-0 z-30 animate-pop-in bg-black/40 md:hidden"
        />
      )}
      <aside
        inert={!sidebarOpen}
        aria-label="Pages"
        className={`fixed inset-y-0 left-0 z-40 w-64 overflow-hidden border-r border-line bg-surface transition-transform duration-300 ease-out md:sticky md:top-0 md:h-screen md:shrink-0 md:translate-x-0 md:transition-[width] ${
          sidebarOpen
            ? "translate-x-0 md:w-64"
            : "-translate-x-full md:w-0 md:border-r-0"
        }`}
      >
        <div className="flex h-full w-64 flex-col">
          <div className="flex h-12 shrink-0 items-center justify-between px-4">
            <span className="font-display text-[15px] font-semibold tracking-tight">
              Pages
            </span>
            <button
              type="button"
              onClick={onNewPage}
              disabled={creating}
              aria-label="New page"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-ink/5 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
            >
              <svg {...icon} width="16" height="16">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-2 pb-4">
            {status === "loading" && (
              <div className="space-y-1.5 px-1 pt-1" aria-label="Loading pages">
                {[70, 55, 80].map((w) => (
                  <div
                    key={w}
                    style={{ width: `${w}%` }}
                    className="h-7 animate-pulse rounded-lg bg-ink/5"
                  />
                ))}
              </div>
            )}

            {status === "error" && (
              <div className="px-2.5 pt-1 text-sm text-muted">
                <p>Couldn't load your pages.</p>
                <p className="mt-1 text-xs text-faint">{error}</p>
                <button
                  type="button"
                  onClick={reload}
                  className="mt-2 cursor-pointer font-medium text-accent hover:underline"
                >
                  Try again
                </button>
              </div>
            )}

            {status === "ready" && pages.length === 0 && (
              <p className="px-2.5 pt-1 text-sm text-muted">
                No pages yet. Press + to create one.
              </p>
            )}

            <ul className="space-y-0.5">
              {pages.map((page) => {
                const active = page.slug === currentSlug;
                const label = page.title.trim() || "Untitled";

                if (confirmingId === page.id) {
                  return (
                    <li
                      key={page.id}
                      className={`${rowBase} animate-pop-in justify-between bg-red-500/10`}
                    >
                      <span className="truncate text-red-600 dark:text-red-400">
                        Delete this page?
                      </span>
                      <span className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => onDelete(page.id, page.slug)}
                          className="cursor-pointer rounded-md bg-red-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(null)}
                          className="cursor-pointer rounded-md px-2 py-0.5 text-xs text-muted hover:bg-ink/5 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          Cancel
                        </button>
                      </span>
                    </li>
                  );
                }

                return (
                  <li key={page.id} className="group relative animate-node-in">
                    <Link
                      to={`/${page.slug}`}
                      onClick={closeOnMobile}
                      aria-current={active ? "page" : undefined}
                      className={`${rowBase} pr-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        active
                          ? "bg-accent-soft font-medium text-ink"
                          : "text-muted hover:bg-ink/5 hover:text-ink"
                      }`}
                    >
                      <svg
                        {...icon}
                        width="15"
                        height="15"
                        className={`shrink-0 ${active ? "text-accent" : "text-faint"}`}
                      >
                        <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5zM14 3.5V8h4" />
                      </svg>
                      <span className="truncate">{label}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(page.id)}
                      aria-label={`Delete ${label}`}
                      className="absolute top-1/2 right-1.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-faint transition hover:bg-red-500/10 hover:text-red-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                    >
                      <svg {...icon} width="14" height="14">
                        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1.5 1.5 0 0 0 1.5 1.4h7A1.5 1.5 0 0 0 17 19l1-12M9 7V4.5h6V7" />
                      </svg>
                    </button>
                  </li>
                );
              })}
            </ul>

            {actionError && (
              <p
                role="alert"
                className="mt-2 animate-node-in rounded-lg bg-red-500/10 px-2.5 py-2 text-xs text-red-600 dark:text-red-400"
              >
                {actionError}
              </p>
            )}
          </nav>
        </div>
      </aside>
    </>
  );
};
