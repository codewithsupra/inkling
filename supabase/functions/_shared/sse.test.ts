import { expect, test } from "vitest";
import { encodeSse } from "./sse.ts";

test("encodeSse frames an event with JSON data on one line", () => {
  expect(encodeSse({ event: "delta", data: { text: "a\nb" } })).toBe(
    'event: delta\ndata: {"text":"a\\nb"}\n\n',
  );
});
