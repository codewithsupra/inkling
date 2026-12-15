import { expect, test } from "vitest";
import { diffChunks } from "./diffChunks.ts";
import type { Chunk } from "./chunker.ts";

const c = (position: number, hash: string): Chunk => ({
  position,
  blockIds: [`b${position}`],
  content: `content ${position}`,
  contentHash: hash,
});

test("identical input embeds and deletes nothing", () => {
  const d = diffChunks(
    [
      { position: 0, contentHash: "a" },
      { position: 1, contentHash: "b" },
    ],
    [c(0, "a"), c(1, "b")],
  );
  expect(d.toEmbed).toEqual([]);
  expect(d.deletePositions).toEqual([]);
  expect(d.keep).toEqual([0, 1]);
});

test("one changed chunk is the only one embedded, and its old row is replaced", () => {
  const d = diffChunks(
    [
      { position: 0, contentHash: "a" },
      { position: 1, contentHash: "b" },
    ],
    [c(0, "a"), c(1, "B2")],
  );
  expect(d.toEmbed.map((x) => x.position)).toEqual([1]);
  expect(d.deletePositions).toContain(1);
  expect(d.keep).toEqual([0]);
});

test("fewer chunks than before deletes the trailing positions", () => {
  const d = diffChunks(
    [
      { position: 0, contentHash: "a" },
      { position: 1, contentHash: "b" },
      { position: 2, contentHash: "c" },
    ],
    [c(0, "a")],
  );
  expect(d.deletePositions).toEqual([1, 2]);
  expect(d.toEmbed).toEqual([]);
});

test("empty next deletes everything and embeds nothing", () => {
  const d = diffChunks(
    [
      { position: 0, contentHash: "a" },
      { position: 1, contentHash: "b" },
      { position: 2, contentHash: "c" },
    ],
    [],
  );
  expect(d.deletePositions).toEqual([0, 1, 2]);
  expect(d.toEmbed).toEqual([]);
  expect(d.keep).toEqual([]);
});

test("more chunks than before embeds the new tail", () => {
  const d = diffChunks(
    [{ position: 0, contentHash: "a" }],
    [c(0, "a"), c(1, "x")],
  );
  expect(d.toEmbed.map((x) => x.position)).toEqual([1]);
  expect(d.deletePositions).toEqual([]);
});
