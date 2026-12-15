import { useCallback, useEffect, useRef, useState } from "react";
import { savePage, type PagePatch } from "../../api/pages";
import type { Page } from "../../utils/types";

export type SaveStatus = "saved" | "unsaved" | "saving" | "error";

const DEBOUNCE_MS = 800;

type Snapshot = Pick<Page, "title" | "cover" | "nodes">;

const pick = ({ title, cover, nodes }: Page): Snapshot => ({
  title,
  cover,
  nodes,
});

// Immer keeps untouched parts of the page referentially equal, so comparing
// references is enough to know what changed (no expensive deep compare).
const changes = (saved: Snapshot, page: Page): PagePatch | null => {
  const patch: PagePatch = {};
  if (saved.title !== page.title) patch.title = page.title;
  if (saved.cover !== page.cover) patch.cover = page.cover;
  if (saved.nodes !== page.nodes) patch.nodes = page.nodes;
  return Object.keys(patch).length > 0 ? patch : null;
};

export const useAutosave = (page: Page) => {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const latest = useRef(page);
  const saved = useRef<Snapshot>(pick(page));
  const timer = useRef<number | undefined>(undefined);
  const inFlight = useRef(false);

  const flush = useCallback(async function run() {
    window.clearTimeout(timer.current);
    // one request at a time; when it ends it reschedules if more changed
    if (inFlight.current) return;
    const patch = changes(saved.current, latest.current);
    if (!patch) return;

    inFlight.current = true;
    setStatus("saving");
    let failed = false;
    try {
      await savePage(latest.current.id, patch);
      saved.current = { ...saved.current, ...patch };
    } catch (error) {
      failed = true;
      console.error("Could not save page", error);
    } finally {
      inFlight.current = false;
    }

    if (failed) {
      setStatus("error");
    } else if (changes(saved.current, latest.current)) {
      setStatus("unsaved");
      timer.current = window.setTimeout(run, DEBOUNCE_MS);
    } else {
      setStatus("saved");
    }
  }, []);

  // debounce: wait for a pause in editing, then save
  useEffect(() => {
    latest.current = page;
    if (!changes(saved.current, page)) return;
    setStatus((current) => (current === "saving" ? current : "unsaved"));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, DEBOUNCE_MS);
  }, [page, flush]);

  // save straight away when leaving the page or hiding the tab
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (changes(saved.current, latest.current) || inFlight.current) {
        void flush();
        event.preventDefault();
      }
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.clearTimeout(timer.current);
      void flush();
    };
  }, [flush]);

  return { saveStatus: status, retrySave: flush };
};
