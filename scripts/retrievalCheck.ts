// Run with `npm run check:retrieval`. Embeds fixtures with the same model as production (gte-small)
// and asserts the expected chunk lands in the top 3 of the top-k.
import { pipeline } from "@huggingface/transformers";
import pages from "./fixtures/pages.json" with { type: "json" };
import questions from "./fixtures/questions.json" with { type: "json" };
import { chunkPage } from "../supabase/functions/_shared/chunker.ts";
import {
  SIMILARITY_FLOOR,
  TOP_K,
} from "../supabase/functions/_shared/retrieval.ts";

const extractor = await pipeline("feature-extraction", "Supabase/gte-small");
const embed = async (text: string): Promise<number[]> =>
  Array.from(
    (await extractor(text, { pooling: "mean", normalize: true }))
      .data as Float32Array,
  );
const dot = (a: number[], b: number[]) =>
  a.reduce((s, x, i) => s + x * b[i], 0);

const indexed: { slug: string; blockIds: string[]; vec: number[] }[] = [];
for (const p of pages) {
  for (const c of await chunkPage(p)) {
    indexed.push({
      slug: p.slug,
      blockIds: c.blockIds,
      vec: await embed(c.content),
    });
  }
}

let misses = 0;
const hitScores: number[] = [];
let absentTop = 0;
console.log("question".padEnd(52), "rank", "top-sim");
for (const q of questions) {
  const qv = await embed(q.q);
  const ranked = indexed
    .map((c) => ({ ...c, sim: dot(qv, c.vec) }))
    .sort((a, b) => b.sim - a.sim)
    .slice(0, TOP_K);
  if (q.page === null) {
    absentTop = ranked[0].sim;
    console.log(
      q.q.padEnd(52),
      "n/a ",
      ranked[0].sim.toFixed(3),
      "(absent topic)",
    );
    continue;
  }
  const rank = ranked.findIndex(
    (r) => r.slug === q.page && r.blockIds.includes(q.block!),
  );
  const ok = rank !== -1 && rank < 3;
  if (rank !== -1) hitScores.push(ranked[rank].sim);
  if (!ok) misses++;
  console.log(
    q.q.padEnd(52),
    String(rank + 1).padEnd(4),
    ranked[0].sim.toFixed(3),
    ok ? "" : "MISS",
  );
}

const minHit = Math.min(...hitScores);
console.log(
  `\nlowest similarity of a correct hit: ${minHit.toFixed(3)}; best similarity for the absent topic: ${absentTop.toFixed(3)}; floor: ${SIMILARITY_FLOOR}`,
);
if (minHit < SIMILARITY_FLOOR) {
  console.log("FLOOR TOO HIGH: drops a correct hit");
  misses++;
}
if (absentTop >= SIMILARITY_FLOOR) {
  console.log("FLOOR TOO LOW: absent topic would reach the model");
  misses++;
}
process.exit(misses ? 1 : 0);
