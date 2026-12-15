// @vitest-environment jsdom
import { beforeEach, expect, test } from "vitest";
import { clearKey, getKey, setKey } from "./byokStore";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

test("setKey then getKey round-trips", () => {
  setKey("AIza-test");
  expect(getKey()).toBe("AIza-test");
});

test("clearKey returns to null", () => {
  setKey("k");
  clearKey();
  expect(getKey()).toBeNull();
});

test("the key is never written to localStorage", () => {
  setKey("secret-key");
  expect(localStorage.length).toBe(0);
  expect(JSON.stringify(Object.entries(localStorage))).not.toContain(
    "secret-key",
  );
});

test("blank keys are ignored", () => {
  setKey("   ");
  expect(getKey()).toBeNull();
});
