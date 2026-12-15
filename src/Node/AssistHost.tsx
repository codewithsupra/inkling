import { useState } from "react";
import { nanoid } from "nanoid";
import type { AssistAction } from "../../supabase/functions/_shared/prompts";
import { useAppState } from "../state/AppStateContext";
import { applyDraft } from "../ai/applyDraft";
import { CAPS } from "../ai/caps";
import { parseBlocks } from "../ai/parseBlocks";
import { useAssist } from "../ai/useAssist";
import { useAiConsent } from "../ai/useAiConsent";
import { AiConsentDialog } from "../ai/AiConsentDialog";
import { AssistMenu } from "./AssistMenu";
import { DraftCard } from "./DraftCard";

type Props = { nodeId: string; onClose(): void };

const TEXTUAL = new Set(["text", "heading1", "heading2", "heading3", "list"]);

export const AssistHost = ({ nodeId, onClose }: Props) => {
  const { nodes, setNodes } = useAppState();
  const assist = useAssist();
  const consent = useAiConsent();
  const [localError, setLocalError] = useState<string>();
  const [target, setTarget] = useState<{
    id: string | null;
    action: AssistAction;
  }>();

  const close = () => {
    assist.discard();
    onClose();
  };

  const run = (action: AssistAction, instruction?: string) => {
    const at = nodes.findIndex((n) => n.id === nodeId);
    let j = at - 1;
    while (j >= 0 && !(TEXTUAL.has(nodes[j].type) && nodes[j].value.trim()))
      j--;
    const selection = j >= 0 ? nodes[j].value : "";
    if (
      !selection &&
      (action === "summarize" || action === "improve" || action === "list")
    ) {
      setLocalError(
        "Write something above first, then ask the AI to work on it.",
      );
      return;
    }
    if (selection.length > CAPS.selection) {
      setLocalError(
        `That block is too long for AI (max ${CAPS.selection} characters).`,
      );
      return;
    }
    const context = nodes
      .slice(Math.max(0, j - 5), Math.max(j, 0))
      .filter((n) => TEXTUAL.has(n.type) && n.value.trim())
      .map((n) => n.value)
      .join("\n")
      .slice(-CAPS.context);
    setLocalError(undefined);
    setTarget({ id: j >= 0 ? nodes[j].id : null, action });
    assist.run(action, { instruction, selection, context });
  };

  const accept = () => {
    if (!target) return;
    const drafted = parseBlocks(assist.draft, nanoid);
    setNodes(
      applyDraft(
        nodes,
        { commandId: nodeId, targetId: target.id, action: target.action },
        drafted,
      ),
    );
    onClose();
  };

  if (consent.status === "needed") {
    return <AiConsentDialog onAccept={consent.grant} onDecline={close} />;
  }

  if (localError) {
    return (
      <p
        role="alert"
        className="mx-3 mt-1 text-sm text-red-600 dark:text-red-400"
      >
        {localError}{" "}
        <button
          type="button"
          onClick={close}
          className="cursor-pointer underline"
        >
          Dismiss
        </button>
      </p>
    );
  }

  if (assist.state === "idle")
    return <AssistMenu onRun={run} onClose={close} />;

  return (
    <DraftCard
      state={assist.state}
      draft={assist.draft}
      error={assist.error}
      remaining={assist.remaining}
      onStop={assist.stop}
      onAccept={accept}
      onDiscard={close}
      onRetry={assist.retry}
    />
  );
};
