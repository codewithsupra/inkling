import type { NodeData } from "../utils/types";
import type { AssistAction } from "../../supabase/functions/_shared/prompts";

type Where = {
  commandId: string;
  targetId: string | null;
  action: AssistAction;
};

const REPLACING: AssistAction[] = ["improve", "list"];

/** Applies an accepted AI draft as ONE new nodes array (so autosave sees a single change). */
export const applyDraft = (
  nodes: NodeData[],
  where: Where,
  draft: NodeData[],
): NodeData[] => {
  if (draft.length === 0) return nodes;

  const commandIndex = nodes.findIndex((x) => x.id === where.commandId);
  const without = nodes.filter((x) => x.id !== where.commandId);
  const targetIndex = where.targetId
    ? without.findIndex((x) => x.id === where.targetId)
    : -1;

  if (targetIndex === -1) {
    const at = commandIndex === -1 ? without.length : commandIndex;
    return [...without.slice(0, at), ...draft, ...without.slice(at)];
  }

  if (REPLACING.includes(where.action)) {
    const target = without[targetIndex];
    const replacement =
      where.action === "improve" &&
      draft.length === 1 &&
      draft[0].type === "text"
        ? [{ ...draft[0], type: target.type }]
        : draft;
    return [
      ...without.slice(0, targetIndex),
      ...replacement,
      ...without.slice(targetIndex + 1),
    ];
  }

  return [
    ...without.slice(0, targetIndex + 1),
    ...draft,
    ...without.slice(targetIndex + 1),
  ];
};
