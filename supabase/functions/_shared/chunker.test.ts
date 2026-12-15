import { describe, expect, test } from "vitest";
import { chunkPage, contentHash } from "./chunker.ts";

const n = (id: string, type: string, value: string) => ({ id, type, value });

describe("chunkPage", () => {
  test("empty pages and image-only pages produce no chunks", async () => {
    expect(await chunkPage({ title: "T", nodes: [] })).toEqual([]);
    expect(
      await chunkPage({
        title: "T",
        nodes: [n("i", "image", "http://x/y.png"), n("b", "text", "   ")],
      }),
    ).toEqual([]);
  });

  test("blocks group under their nearest heading and remember block ids", async () => {
    const chunks = await chunkPage({
      title: "Trip",
      nodes: [
        n("h1", "heading1", "Plan"),
        n("a", "text", "Fly to Lisbon"),
        n("b", "list", "Pack bags"),
        n("h2", "heading2", "Food"),
        n("c", "text", "Pastel de nata"),
      ],
    });
    expect(chunks).toHaveLength(2);
    expect(chunks[0].blockIds).toEqual(["h1", "a", "b"]);
    expect(chunks[0].content).toBe("Trip > Plan\nFly to Lisbon\n- Pack bags");
    expect(chunks[1].blockIds).toEqual(["h2", "c"]);
    expect(chunks[1].content.startsWith("Trip > Food\n")).toBe(true);
  });

  test("text before any heading is prefixed with the title only", async () => {
    const [c] = await chunkPage({
      title: "Notes",
      nodes: [n("a", "text", "hello")],
    });
    expect(c.content).toBe("Notes\nhello");
  });

  test("a 3000 character block splits into chunks within maxChars that all cite the block", async () => {
    const big = "word ".repeat(600).trim();
    const chunks = await chunkPage(
      { title: "T", nodes: [n("big", "text", big)] },
      { maxChars: 1200 },
    );
    expect(chunks.length).toBeGreaterThanOrEqual(3);
    for (const c of chunks) {
      expect(c.content.length).toBeLessThanOrEqual(1200);
      expect(c.blockIds).toEqual(["big"]);
    }
  });

  test("a new chunk starts when adding a block would exceed maxChars", async () => {
    const chunks = await chunkPage(
      {
        title: "T",
        nodes: [n("a", "text", "a".repeat(60)), n("b", "text", "b".repeat(60))],
      },
      { maxChars: 100 },
    );
    expect(chunks.map((c) => c.blockIds)).toEqual([["a"], ["b"]]);
  });

  test("positions are 0-based and contiguous", async () => {
    const chunks = await chunkPage({
      title: "T",
      nodes: [
        n("h", "heading1", "A"),
        n("a", "text", "x"),
        n("h2", "heading1", "B"),
        n("b", "text", "y"),
      ],
    });
    expect(chunks.map((c) => c.position)).toEqual([0, 1]);
  });

  test("emoji and combining characters survive and hash identically across calls", async () => {
    const text = "Café 👩🏽‍💻 é done";
    const page = { title: "T", nodes: [n("a", "text", text)] };
    const [c1] = await chunkPage(page);
    const [c2] = await chunkPage(page);
    expect(c1.content).toContain(text);
    expect(c1.contentHash).toBe(c2.contentHash);
  });

  test("a long run of emoji is never cut in the middle of a surrogate pair", async () => {
    const chunks = await chunkPage(
      { title: "T", nodes: [n("a", "text", "😀".repeat(900))] },
      { maxChars: 1200 },
    );
    for (const c of chunks)
      expect(c.content).not.toMatch(
        /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/,
      );
  });
});

describe("contentHash", () => {
  test("same input same hash, one changed character different hash", async () => {
    expect(await contentHash("abc")).toBe(await contentHash("abc"));
    expect(await contentHash("abc")).not.toBe(await contentHash("abd"));
    expect(await contentHash("abc")).toMatch(/^[0-9a-f]{64}$/);
  });
});
