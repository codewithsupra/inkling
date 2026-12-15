import { expect, test } from "vitest";
import { stripCitationMarkers } from "./stripCitationMarkers";

test("removes a marker and the space before it", () => {
  expect(stripCitationMarkers("We fly on May 14 [1].")).toBe(
    "We fly on May 14.",
  );
});

test("removes adjacent and repeated markers", () => {
  expect(stripCitationMarkers("Yes [1][2] and also [3].")).toBe(
    "Yes and also.",
  );
});

test("keeps brackets that are not citations", () => {
  expect(stripCitationMarkers("Use arr[0] and [note] here")).toBe(
    "Use arr[0] and [note] here",
  );
});

test("hides a half-streamed marker at the end", () => {
  expect(stripCitationMarkers("It is delayed [")).toBe("It is delayed");
  expect(stripCitationMarkers("It is delayed [1")).toBe("It is delayed");
});

test("leaves plain text and empty strings alone", () => {
  expect(stripCitationMarkers("plain")).toBe("plain");
  expect(stripCitationMarkers("")).toBe("");
});
