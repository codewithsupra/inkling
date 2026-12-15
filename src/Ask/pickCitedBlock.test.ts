import { expect, test } from "vitest";
import { pickCitedBlock } from "./pickCitedBlock";

test("skips the leading heading id and points at the first body block", () => {
  expect(pickCitedBlock(["heading", "body1", "body2"])).toBe("body1");
});

test("a lone block id is used as is", () => {
  expect(pickCitedBlock(["only"])).toBe("only");
});

test("no ids gives undefined", () => {
  expect(pickCitedBlock([])).toBeUndefined();
});
