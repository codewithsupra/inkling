import { useEffect, useState } from "react";
import { supabase } from "../supabaseclient";
import { usePages } from "../state/PagesContext";

const POLL_MS = 5000;
const GIVE_UP_MS = 60_000;

/**
 * "indexing" while the user has pages but none has chunks yet (polled for up to a minute),
 * "empty" when there are no pages or indexing never produced chunks, "ready" otherwise.
 */
export const useIndexingStatus = (
  active: boolean,
): "indexing" | "ready" | "empty" => {
  const { pages } = usePages();
  const [result, setResult] = useState<"checking" | "ready" | "gave-up">(
    "checking",
  );
  const pageCount = pages.length;

  useEffect(() => {
    if (!active || pageCount === 0) return;
    let cancelled = false;
    const started = Date.now();
    let id = 0;
    const check = async () => {
      const { count } = await supabase
        .from("page_chunks")
        .select("id", { count: "exact", head: true });
      if (cancelled) return;
      if ((count ?? 0) > 0) {
        setResult("ready");
        window.clearInterval(id);
      } else if (Date.now() - started > GIVE_UP_MS) {
        setResult("gave-up");
        window.clearInterval(id);
      }
    };
    id = window.setInterval(check, POLL_MS);
    void check();
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [active, pageCount]);

  if (pageCount === 0) return "empty";
  if (result === "ready") return "ready";
  return result === "gave-up" ? "empty" : "indexing";
};
