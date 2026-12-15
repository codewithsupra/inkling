import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  createPage,
  deletePage,
  listPages,
  type PageSummary,
} from "../api/pages";
import { useAuthSession } from "../auth/AuthSessionContext";

type PagesContextValue = {
  pages: PageSummary[];
  status: "loading" | "ready" | "error";
  error: string | null;
  reload: () => void;
  addPage: () => Promise<PageSummary>;
  removePage: (id: string) => Promise<void>;
  setPageTitle: (id: string, title: string) => void;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  closeSidebar: () => void;
};

const PagesContext = createContext<PagesContextValue | null>(null);

const SIDEBAR_KEY = "inkling-sidebar";

const initialSidebarOpen = () => {
  try {
    const stored = localStorage.getItem(SIDEBAR_KEY);
    if (stored !== null) return stored === "open";
  } catch {
    /* storage unavailable: fall through to the default */
  }
  return window.innerWidth >= 768;
};

/** The signed-in user's page list, plus whether the sidebar is open. */
export const PagesProvider = ({ children }: { children: ReactNode }) => {
  const { session } = useAuthSession();
  const userId = session?.user.id;
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [status, setStatus] = useState<PagesContextValue["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(initialSidebarOpen);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    listPages(userId)
      .then((list) => {
        if (cancelled) return;
        setPages(list);
        setStatus("ready");
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  const reload = useCallback(() => {
    setStatus("loading");
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  const addPage = useCallback(async () => {
    if (!userId) throw new Error("Sign in to create a page.");
    const page = await createPage(userId);
    const summary: PageSummary = {
      id: page.id,
      slug: page.slug,
      title: page.title,
    };
    setPages((prev) => [summary, ...prev]);
    return summary;
  }, [userId]);

  const removePage = useCallback(async (id: string) => {
    await deletePage(id);
    setPages((prev) => prev.filter((page) => page.id !== id));
  }, []);

  // keeps the sidebar's title in step with what you type, without refetching
  const setPageTitle = useCallback((id: string, title: string) => {
    setPages((prev) =>
      prev.some((page) => page.id === id && page.title !== title)
        ? prev.map((page) => (page.id === id ? { ...page, title } : page))
        : prev,
    );
  }, []);

  const setOpen = useCallback((open: boolean) => {
    setSidebarOpen(open);
    try {
      localStorage.setItem(SIDEBAR_KEY, open ? "open" : "closed");
    } catch {
      /* the sidebar still works without storage */
    }
  }, []);

  const toggleSidebar = useCallback(
    () => setOpen(!sidebarOpen),
    [setOpen, sidebarOpen],
  );
  const closeSidebar = useCallback(() => setOpen(false), [setOpen]);

  return (
    <PagesContext.Provider
      value={{
        pages,
        status,
        error,
        reload,
        addPage,
        removePage,
        setPageTitle,
        sidebarOpen,
        toggleSidebar,
        closeSidebar,
      }}
    >
      {children}
    </PagesContext.Provider>
  );
};

export const usePages = () => {
  const context = useContext(PagesContext);
  if (!context) {
    throw new Error("usePages must be used within a PagesProvider");
  }
  return context;
};
