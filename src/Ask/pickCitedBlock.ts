/** A chunk's block ids start with its heading; cite the first body block so the jump lands on the content. */
export const pickCitedBlock = (blockIds: string[]): string | undefined =>
  blockIds.length > 1 ? blockIds[1] : blockIds[0];
