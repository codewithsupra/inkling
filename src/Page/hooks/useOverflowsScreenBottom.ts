import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/**
 * Tells you whether an element that is placed directly below its parent
 * (e.g. a dropdown with `top-full`) would run past the bottom of the viewport.
 *
 * It measures the parent's bottom edge + the element's height, not the
 * element's own position, so the answer stays the same after you flip the
 * element above its parent (no flip-flopping).
 */
export const useOverflowsScreenBottom = <T extends HTMLElement>(): [
  RefObject<T | null>,
  boolean,
] => {
  const ref = useRef<T>(null);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const element = ref.current;
      const anchor = element?.parentElement;
      if (!element || !anchor) return;
      const bottom =
        anchor.getBoundingClientRect().bottom + element.offsetHeight;
      setOverflows(bottom > window.innerHeight);
    };

    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  });

  return [ref, overflows];
};
