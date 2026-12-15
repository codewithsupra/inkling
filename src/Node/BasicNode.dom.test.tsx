// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

vi.mock("../state/AppStateContext", () => ({
  useAppState: () => ({
    addNode: vi.fn(),
    removeNodeByIndex: vi.fn(),
    changeNodeValue: vi.fn(),
    changeNodeType: vi.fn(),
    focusedNodeIndex: 0, // this block is focused when it mounts, as after accepting an AI draft
    setFocusedNodeIndex: vi.fn(),
  }),
}));

import { BasicNode } from "./BasicNode";

afterEach(cleanup);

test("a block that mounts already focused still shows its text", () => {
  const { container } = render(
    <BasicNode
      node={{ id: "n1", type: "text", value: "AI wrote this" }}
      index={0}
    />,
  );
  expect(container.querySelector("[contenteditable]")?.textContent).toBe(
    "AI wrote this",
  );
});
