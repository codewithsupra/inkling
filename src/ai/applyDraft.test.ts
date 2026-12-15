import { expect, test } from "vitest";
import { applyDraft } from "./applyDraft";
import type { NodeData } from "../utils/types";

const n = (id: string, type: NodeData["type"], value: string): NodeData => ({
  id,
  type,
  value,
});
const base = [
  n("a", "heading1", "Title"),
  n("b", "text", "Body"),
  n("cmd", "text", ""),
  n("z", "text", "After"),
];

test("continue inserts after the target and removes the command block, in one result", () => {
  const out = applyDraft(
    base,
    { commandId: "cmd", targetId: "b", action: "continue" },
    [n("d1", "text", "More")],
  );
  expect(out.map((x) => x.id)).toEqual(["a", "b", "d1", "z"]);
});

test("summarize inserts after the target and keeps the original text", () => {
  const out = applyDraft(
    base,
    { commandId: "cmd", targetId: "b", action: "summarize" },
    [n("d1", "text", "Short")],
  );
  expect(out.map((x) => x.value)).toEqual(["Title", "Body", "Short", "After"]);
});

test("list replaces the target with the draft items", () => {
  const out = applyDraft(
    base,
    { commandId: "cmd", targetId: "b", action: "list" },
    [n("d1", "list", "x"), n("d2", "list", "y")],
  );
  expect(out.map((x) => x.id)).toEqual(["a", "d1", "d2", "z"]);
});

test("improve of a heading with a one-line draft keeps the heading type", () => {
  const out = applyDraft(
    base,
    { commandId: "cmd", targetId: "a", action: "improve" },
    [n("d1", "text", "Better title")],
  );
  expect(out[0]).toMatchObject({ type: "heading1", value: "Better title" });
  expect(out).toHaveLength(3);
});

test("no target inserts the draft where the command block was", () => {
  const nodes = [n("cmd", "text", ""), n("z", "text", "After")];
  const out = applyDraft(
    nodes,
    { commandId: "cmd", targetId: null, action: "continue" },
    [n("d1", "text", "Hi")],
  );
  expect(out.map((x) => x.id)).toEqual(["d1", "z"]);
});

test("an empty draft leaves the nodes untouched", () => {
  expect(
    applyDraft(
      base,
      { commandId: "cmd", targetId: "b", action: "continue" },
      [],
    ),
  ).toBe(base);
});

test("a target that no longer exists falls back to the command position", () => {
  const out = applyDraft(
    base,
    { commandId: "cmd", targetId: "gone", action: "continue" },
    [n("d1", "text", "Hi")],
  );
  expect(out.map((x) => x.id)).toEqual(["a", "b", "d1", "z"]);
});
