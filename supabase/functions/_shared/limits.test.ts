import { expect, test } from "vitest";
import {
  assertInputSize,
  CAPS,
  InputTooLarge,
  InvalidInput,
} from "./limits.ts";

test("selection one char over the cap throws InputTooLarge naming the field", () => {
  const fn = () =>
    assertInputSize({ selection: "x".repeat(CAPS.selection + 1) }, CAPS);
  expect(fn).toThrow(InputTooLarge);
  try {
    fn();
  } catch (e) {
    expect((e as InputTooLarge).field).toBe("selection");
  }
});

test("selection exactly at the cap passes", () => {
  expect(() =>
    assertInputSize({ selection: "x".repeat(CAPS.selection) }, CAPS),
  ).not.toThrow();
});

test("caps match the spec values", () => {
  expect(CAPS).toEqual({
    instruction: 500,
    selection: 8000,
    context: 6000,
    question: 1000,
  });
});

test("a non-string field (e.g. an array whose length slips under the cap) is rejected as invalid", () => {
  const evil = { instruction: ["x".repeat(1_000_000)] } as unknown as Record<
    string,
    string
  >;
  expect(() => assertInputSize(evil, CAPS)).toThrow(InvalidInput);
});

test("undefined fields are allowed", () => {
  expect(() => assertInputSize({ instruction: undefined }, CAPS)).not.toThrow();
});
