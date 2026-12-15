// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from "vitest";
import { HIGHLIGHT_CLASS, scrollToBlock } from "./scrollToBlock";

beforeEach(() => {
  document.body.innerHTML = `<div data-block-id="b1">one</div><div data-block-id='a"b'>quote</div>`;
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
  })) as unknown as typeof window.matchMedia;
});

test("an existing block is scrolled to and highlighted", () => {
  expect(scrollToBlock("b1")).toBe(true);
  const el = document.querySelector('[data-block-id="b1"]')!;
  expect(el.classList.contains(HIGHLIGHT_CLASS)).toBe(true);
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
});

test("a missing block returns false and does nothing", () => {
  expect(scrollToBlock("nope")).toBe(false);
  expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
});

test("an id containing quotes does not throw", () => {
  expect(() => scrollToBlock('a"b')).not.toThrow();
  expect(scrollToBlock('a"b')).toBe(true);
});

test("reduced motion scrolls without smooth behaviour", () => {
  window.matchMedia = ((q: string) => ({
    matches: true,
    media: q,
  })) as unknown as typeof window.matchMedia;
  scrollToBlock("b1");
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
    behavior: "auto",
    block: "center",
  });
});
