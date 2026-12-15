import { expect, test } from "vitest";
import { extractCitedNumbers } from "./citations.ts";

test("collects distinct cited numbers in first-seen order", () => {
  expect(extractCitedNumbers("See [1] and [3], also [1]", 3)).toEqual([1, 3]);
});

test("ignores out-of-range, zero and empty brackets", () => {
  expect(extractCitedNumbers("[0] [99] []", 3)).toEqual([]);
});

test("handles adjacent and grouped citations", () => {
  expect(extractCitedNumbers("yes[2][1]", 3)).toEqual([2, 1]);
});

test("returns nothing for text without citations", () => {
  expect(extractCitedNumbers("plain answer", 3)).toEqual([]);
});
