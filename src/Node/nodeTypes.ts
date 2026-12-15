import type { NodeType } from "../utils/types";

export type NodeTypeOption = {
  kind: "node";
  type: NodeType;
  label: string;
  hint: string;
  keywords: string;
};

export const NODE_TYPE_OPTIONS: NodeTypeOption[] = [
  {
    kind: "node",
    type: "text",
    label: "Text",
    hint: "Plain paragraph",
    keywords: "text paragraph p",
  },
  {
    kind: "node",
    type: "heading1",
    label: "Heading 1",
    hint: "Big section heading",
    keywords: "heading1 h1 title",
  },
  {
    kind: "node",
    type: "heading2",
    label: "Heading 2",
    hint: "Medium section heading",
    keywords: "heading2 h2",
  },
  {
    kind: "node",
    type: "heading3",
    label: "Heading 3",
    hint: "Small section heading",
    keywords: "heading3 h3",
  },
  {
    kind: "node",
    type: "list",
    label: "Bulleted list",
    hint: "Simple bullet item",
    keywords: "list bullet ul",
  },
  {
    kind: "node",
    type: "image",
    label: "Image",
    hint: "Upload an image",
    keywords: "image img picture photo",
  },
];

/** Not a block type: opens the writing assistant instead of changing the block. */
export type AiMenuOption = {
  kind: "ai";
  label: string;
  hint: string;
  keywords: string;
};

export const AI_OPTION: AiMenuOption = {
  kind: "ai",
  label: "Ask AI",
  hint: "Continue, summarize or improve text",
  keywords: "ai ask assistant write gemini",
};

export type MenuOption = NodeTypeOption | AiMenuOption;

export const filterNodeTypes = (query: string): MenuOption[] => {
  const q = query.trim().toLowerCase();
  const all: MenuOption[] = [...NODE_TYPE_OPTIONS, AI_OPTION];
  if (!q) return all;
  return all.filter(
    (option) =>
      option.label.toLowerCase().includes(q) || option.keywords.includes(q),
  );
};
