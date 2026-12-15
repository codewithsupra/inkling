export const HIGHLIGHT_CLASS = "block-highlight";

/** Scrolls to the block with this id and flashes it. Returns false when it isn't on the page. */
export const scrollToBlock = (
  blockId: string,
  root: ParentNode = document,
): boolean => {
  // compare attributes instead of building a selector, so odd ids can't break the query
  const el = Array.from(root.querySelectorAll("[data-block-id]")).find(
    (e) => e.getAttribute("data-block-id") === blockId,
  );
  if (!el) return false;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  el.classList.add(HIGHLIGHT_CLASS);
  window.setTimeout(() => el.classList.remove(HIGHLIGHT_CLASS), 1600);
  return true;
};
