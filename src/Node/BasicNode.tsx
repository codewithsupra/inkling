import type { NodeData, NodeType } from "../utils/types";
import { NodeTypeSwitcher } from "./NodeTypeSwitcher";
import { AssistHost } from "./AssistHost";
import { filterNodeTypes, type MenuOption } from "./nodeTypes";
import { nanoid } from "nanoid";
import { useAppState } from "../state/AppStateContext";
import {
  useRef,
  useEffect,
  useState,
  type InputEventHandler,
  type KeyboardEventHandler,
} from "react";

type BasicNodeProps = {
  node: NodeData;
  index: number;
};

export const BasicNode = ({ node, index }: BasicNodeProps) => {
  const {
    addNode,
    removeNodeByIndex,
    changeNodeValue,
    changeNodeType,
    focusedNodeIndex,
    setFocusedNodeIndex: updateFocusedIndex,
  } = useAppState();
  const isFocused = focusedNodeIndex === index;
  const nodeRef = useRef<HTMLDivElement>(null);
  const [selectedOption, setSelectedOption] = useState(0);

  const isCommand = node.value.startsWith("/");
  const options = isCommand ? filterNodeTypes(node.value.slice(1)) : [];
  const isMenuOpen = isFocused && isCommand && options.length > 0;
  const activeOption = Math.min(selectedOption, options.length - 1);

  const [assistOpen, setAssistOpen] = useState(false);

  const selectOption = (option: MenuOption) => {
    if (option.kind === "node") changeNodeType(index, option.type);
    changeNodeValue(index, "");
    if (nodeRef.current) nodeRef.current.textContent = "";
    setSelectedOption(0);
    if (option.kind === "ai") setAssistOpen(true);
  };

  useEffect(() => {
    if (isFocused) {
      nodeRef.current?.focus();
    } else {
      nodeRef.current?.blur();
    }
  }, [isFocused]);

  // a block can mount already focused (e.g. after accepting an AI draft); it must still show its text
  useEffect(() => {
    if (nodeRef.current) nodeRef.current.textContent = node.value;
  }, []);

  useEffect(() => {
    if (nodeRef.current && !isFocused) {
      nodeRef.current.textContent = node.value;
    }
  }, [node]);

  const handleInput: InputEventHandler<HTMLDivElement> = ({
    currentTarget,
  }) => {
    const { textContent } = currentTarget;
    changeNodeValue(index, textContent || "");
    setSelectedOption(0);
  };

  const handleClick = () => {
    updateFocusedIndex(index);
  };
  const onKeyDown: KeyboardEventHandler<HTMLDivElement> = (event) => {
    const textContent = event.currentTarget.textContent ?? "";

    if (isMenuOpen && event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedOption((activeOption + 1) % options.length);
    } else if (isMenuOpen && event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedOption((activeOption - 1 + options.length) % options.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (isMenuOpen) {
        selectOption(options[activeOption]);
        return;
      }
      if (textContent.startsWith("/")) return;
      // a heading is followed by a paragraph; lists keep going as lists
      const isHeading = node.type.startsWith("heading");
      addNode(
        { type: isHeading ? "text" : node.type, id: nanoid(), value: "" },
        index + 1,
      );
      updateFocusedIndex(index + 1);
    } else if (event.key === "Backspace" && textContent === "") {
      event.preventDefault();
      removeNodeByIndex(index);
      updateFocusedIndex(Math.max(index - 1, 0));
    }
  };

  const typeClasses: Record<NodeType, string> = {
    text: "text-[17px] leading-7",
    heading1:
      "mt-7 font-display text-4xl font-bold leading-[1.15] tracking-tight",
    heading2:
      "mt-5 font-display text-3xl font-semibold leading-tight tracking-tight",
    heading3: "mt-4 font-display text-2xl font-semibold leading-snug",
    list: "pl-6 text-[17px] leading-7",
    image: "text-[17px] leading-7",
    page: "text-[17px] leading-7",
  };

  // shown only while the node is focused and empty
  const placeholders: Record<NodeType, string> = {
    text: "before:content-['Type_/_for_blocks']",
    heading1: "before:content-['Heading_1']",
    heading2: "before:content-['Heading_2']",
    heading3: "before:content-['Heading_3']",
    list: "before:content-['List_item']",
    image: "",
    page: "",
  };
  const showPlaceholder = isFocused && node.value === "";

  return (
    <div className="relative w-full">
      {node.type === "list" && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1 left-7 text-[17px] leading-7 text-accent"
        >
          •
        </span>
      )}
      <div
        onInput={handleInput}
        onClick={handleClick}
        ref={nodeRef}
        onKeyDown={onKeyDown}
        contentEditable
        className={`relative mx-3 min-h-7 rounded-lg px-3 py-1 text-ink outline-none transition-colors wrap-break-word focus:bg-ink/[0.035] ${typeClasses[node.type]} ${
          showPlaceholder
            ? `before:pointer-events-none before:absolute before:text-faint ${placeholders[node.type]}`
            : ""
        }`}
        suppressContentEditableWarning
      />
      {assistOpen && (
        <AssistHost nodeId={node.id} onClose={() => setAssistOpen(false)} />
      )}
      {isMenuOpen && (
        <NodeTypeSwitcher
          options={options}
          selectedIndex={activeOption}
          onSelect={selectOption}
        />
      )}
    </div>
  );
};
