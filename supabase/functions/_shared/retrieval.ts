/** Chunks scoring below this cosine similarity are dropped before the model is called.
 *  gte-small scores even unrelated text ~0.7, so 0.75 sits between the lowest correct hit (0.789)
 *  and the absent-topic fixture (0.712) in scripts/retrievalCheck.ts. Re-run it after changing models. */
export const SIMILARITY_FLOOR = 0.75;
export const TOP_K = 6;
