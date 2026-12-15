import { expect, test } from "vitest";
import { buildDemoPages } from "./demoPages";

const VALID = new Set(["text", "heading1", "heading2", "heading3", "list"]);

test("the demo workspace has several pages with real content to ask about", () => {
  const pages = buildDemoPages(() => "x");
  expect(pages.length).toBeGreaterThanOrEqual(3);
  for (const p of pages) {
    expect(p.title.trim()).not.toBe("");
    expect(p.nodes.length).toBeGreaterThanOrEqual(4);
  }
});

test("every block has a unique id, a text-like type and a non-empty value", () => {
  let n = 0;
  const pages = buildDemoPages(() => `id${++n}`);
  const ids = pages.flatMap((p) => p.nodes.map((x) => x.id));
  expect(new Set(ids).size).toBe(ids.length);
  for (const node of pages.flatMap((p) => p.nodes)) {
    expect(VALID.has(node.type)).toBe(true);
    expect(node.value.trim()).not.toBe("");
  }
});

test("the first page is the one a visitor lands on and welcomes them", () => {
  const [first] = buildDemoPages(() => "x");
  expect(first.title).toMatch(/welcome/i);
});
