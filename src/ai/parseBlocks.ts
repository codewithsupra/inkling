import type { NodeData, NodeType } from "../utils/types";

const HEADINGS: [string, NodeType][] = [
  ["### ", "heading3"],
  ["## ", "heading2"],
  ["# ", "heading1"],
];

/** Plain-text model output -> page blocks. Never interprets HTML; never creates images. */
export const parseBlocks = (text: string, makeId: () => string): NodeData[] => {
  const nodes: NodeData[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    const heading = HEADINGS.find(([prefix]) => line.startsWith(prefix));
    let type: NodeType = "text";
    let value = line;
    if (heading) {
      type = heading[1];
      value = line.slice(heading[0].length).trim();
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      type = "list";
      value = line.slice(2).trim();
    } else if (line === "-" || line === "*") {
      continue;
    }
    if (value) nodes.push({ id: makeId(), type, value });
  }
  return nodes;
};
