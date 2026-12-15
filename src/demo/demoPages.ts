import { nanoid } from "nanoid";
import { createPage } from "../api/pages";
import type { NodeData, NodeType } from "../utils/types";

export type DemoPage = { title: string; nodes: NodeData[] };

type Spec = [NodeType, string];

const page = (
  title: string,
  specs: Spec[],
  makeId: () => string,
): DemoPage => ({
  title,
  nodes: specs.map(([type, value]) => ({ id: makeId(), type, value })),
});

/** Sample notes for a visitor's private demo workspace. The first entry is the landing page. */
export const buildDemoPages = (makeId: () => string = nanoid): DemoPage[] => [
  page(
    "Welcome to Inkling",
    [
      ["heading1", "Things to try"],
      [
        "text",
        "This is your own private demo workspace. Edit anything; nobody else can see it.",
      ],
      ["heading2", "Ask your notes"],
      [
        "list",
        "Press Cmd+K (Ctrl+K on Windows) and ask: When do we fly to Lisbon?",
      ],
      [
        "list",
        "Try: Why was the mobile app launch delayed? or Which book did Dana recommend?",
      ],
      [
        "list",
        "Click a source under the answer to jump to the exact block it came from.",
      ],
      ["heading2", "Write with AI"],
      [
        "list",
        "Click an empty line, type /ai, and choose Summarize, Improve or Continue writing.",
      ],
      [
        "list",
        "The result appears as a draft. Nothing changes until you press Accept.",
      ],
      ["heading2", "The editor"],
      [
        "list",
        "Type / for headings, lists and images. Drag the grip on the left to reorder blocks.",
      ],
    ],
    makeId,
  ),
  page(
    "Lisbon trip",
    [
      ["heading1", "Flights and stay"],
      [
        "text",
        "We fly to Lisbon on May 14 and stay in a small apartment in Alfama for five nights.",
      ],
      ["list", "Book the tram 28 ride early in the morning to avoid the queue"],
      ["list", "Ask the host about late check-in, our flight lands after 10pm"],
      ["heading2", "Food to try"],
      [
        "text",
        "Pastel de nata at the bakery in Belem, grilled sardines, and bacalhau.",
      ],
    ],
    makeId,
  ),
  page(
    "Weekly product meeting",
    [
      ["heading1", "Decisions"],
      [
        "text",
        "We agreed to postpone the mobile app launch to September because the payments integration is not finished.",
      ],
      ["list", "Priya owns the payments integration"],
      ["list", "Marcus will draft the new onboarding emails"],
      ["heading2", "Open questions"],
      [
        "text",
        "Do we offer a free tier at launch, or only a 14 day trial? Revisit next Tuesday.",
      ],
    ],
    makeId,
  ),
  page(
    "Reading list",
    [
      ["heading1", "Books"],
      ["list", "Designing Data-Intensive Applications by Martin Kleppmann"],
      ["list", "The Pragmatic Programmer, to finish before summer"],
      [
        "text",
        "Next novel: a long science fiction book about a generation ship, recommended by Dana.",
      ],
    ],
    makeId,
  ),
];

/**
 * Creates the demo pages in the visitor's own account and returns the landing page's slug.
 * Created back to front so the welcome page is the newest, which is what the app opens.
 */
export const seedDemoWorkspace = async (userId: string): Promise<string> => {
  const pages = buildDemoPages();
  let landing = "";
  for (const demo of [...pages].reverse()) {
    landing = (await createPage(userId, demo)).slug;
  }
  return landing;
};
