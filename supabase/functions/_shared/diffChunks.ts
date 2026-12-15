import type { Chunk } from "./chunker.ts";

export type Diff = {
  toEmbed: Chunk[];
  keep: number[];
  deletePositions: number[];
};

/** A chunk is kept when the same hash sits at the same position; everything else is re-embedded. */
export const diffChunks = (
  existing: { position: number; contentHash: string }[],
  next: Chunk[],
): Diff => {
  const existingHash = new Map(
    existing.map((e) => [e.position, e.contentHash]),
  );
  const keep: number[] = [];
  const toEmbed: Chunk[] = [];
  for (const chunk of next) {
    if (existingHash.get(chunk.position) === chunk.contentHash)
      keep.push(chunk.position);
    else toEmbed.push(chunk);
  }
  const kept = new Set(keep);
  const deletePositions = existing
    .map((e) => e.position)
    .filter((p) => !kept.has(p))
    .sort((a, b) => a - b);
  return { toEmbed, keep, deletePositions };
};
