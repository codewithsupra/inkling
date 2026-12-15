import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { scrollToBlock } from "./scrollToBlock";

/** After a page loads from a citation link (`?block=<id>`), scroll to and flash that block. */
export const useScrollToQueryBlock = () => {
  const [params] = useSearchParams();
  const blockId = params.get("block");
  useEffect(() => {
    if (!blockId) return;
    // blocks fill their text in an effect after mount, so try a few times
    let tries = 0;
    const id = window.setInterval(() => {
      if (scrollToBlock(blockId) || ++tries > 10) window.clearInterval(id);
    }, 100);
    return () => window.clearInterval(id);
  }, [blockId]);
};
