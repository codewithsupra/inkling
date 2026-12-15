import { expect, test } from "vitest";
import { parseBlocks } from "./parseBlocks";

const ids = () => {
  let i = 0;
  return () => `id${++i}`;
};

test("headings, list items and text map to node types", () => {
  expect(parseBlocks("# Title\n- a\n- b\n\nplain", ids())).toEqual([
    { id: "id1", type: "heading1", value: "Title" },
    { id: "id2", type: "list", value: "a" },
    { id: "id3", type: "list", value: "b" },
    { id: "id4", type: "text", value: "plain" },
  ]);
});

test("## and ### give heading2 and heading3; * also starts a list item", () => {
  expect(
    parseBlocks("## Two\n### Three\n* x", ids()).map((n) => n.type),
  ).toEqual(["heading2", "heading3", "list"]);
});

test("HTML stays inert text in a single text node", () => {
  expect(parseBlocks("<script>alert(1)</script>", ids())).toEqual([
    { id: "id1", type: "text", value: "<script>alert(1)</script>" },
  ]);
});

test("a markdown table row becomes a text node", () => {
  expect(parseBlocks("| a | b |", ids())[0]).toMatchObject({
    type: "text",
    value: "| a | b |",
  });
});

test("empty input and empty list items produce no blocks", () => {
  expect(parseBlocks("", ids())).toEqual([]);
  expect(parseBlocks("- ", ids())).toEqual([]);
  expect(parseBlocks("   \n\n  ", ids())).toEqual([]);
});

test("never produces an image node", () => {
  expect(parseBlocks("![x](http://a/b.png)", ids())[0].type).toBe("text");
});
