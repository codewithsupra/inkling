/** Numbers cited as [n] in a model answer, distinct, in first-seen order, limited to 1..max. */
export const extractCitedNumbers = (answer: string, max: number): number[] => {
  const seen: number[] = [];
  for (const m of answer.matchAll(/\[(\d+)\]/g)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= max && !seen.includes(n)) seen.push(n);
  }
  return seen;
};
