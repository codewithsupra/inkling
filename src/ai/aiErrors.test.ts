import { expect, test } from "vitest";
import { AiError, describeAiError } from "./aiErrors";

test("quota message names the local reset time", () => {
  const resetAt = new Date(2026, 11, 15, 0, 0, 0).toISOString();
  const msg = describeAiError(new AiError("quota", "x", { resetAt }));
  expect(msg).toMatch(/^You've used today's AI requests\. More at .+\.$/);
});

test("capacity message", () => {
  expect(describeAiError(new AiError("capacity", "x"))).toBe(
    "AI capacity for today is used up. Try again tomorrow.",
  );
});

test("provider, timeout and network messages leave the page untouched", () => {
  expect(describeAiError(new AiError("provider", "x"))).toBe(
    "The AI service is unavailable. Your page wasn't changed.",
  );
  expect(describeAiError(new AiError("timeout", "x"))).toBe(
    "The AI took too long. Your page wasn't changed.",
  );
  expect(describeAiError(new AiError("network", "x"))).toBe(
    "Couldn't reach the AI service. Your page wasn't changed.",
  );
});

test("consent message", () => {
  expect(describeAiError(new AiError("consent", "x"))).toBe(
    "Turn on AI to use this feature.",
  );
});
