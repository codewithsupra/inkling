import { expect, test } from "vitest";
import { signInDestination } from "./signInDestination";

test("a fresh demo visitor always starts at the home route, never a stale page", () => {
  expect(signInDestination({ from: "/hk5WtsxnQF", startedDemo: true })).toBe(
    "/",
  );
});

test("a normal sign-in returns to where the user was headed", () => {
  expect(signInDestination({ from: "/abc", startedDemo: false })).toBe("/abc");
});

test("a normal sign-in with no stored destination goes home", () => {
  expect(signInDestination({ from: undefined, startedDemo: false })).toBe("/");
});
