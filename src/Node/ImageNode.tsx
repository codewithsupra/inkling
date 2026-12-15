import { nanoid } from "nanoid";
import {
  useEffect,
  useRef,
  type ChangeEventHandler,
  type KeyboardEventHandler,
} from "react";
import { useImageUpload } from "../Page/hooks/useImageUpload";
import { useAppState } from "../state/AppStateContext";
import type { NodeData } from "../utils/types";

type ImageNodeProps = {
  node: NodeData;
  index: number;
};

export const ImageNode = ({ node, index }: ImageNodeProps) => {
  const {
    addNode,
    removeNodeByIndex,
    changeNodeValue,
    focusedNodeIndex,
    setFocusedNodeIndex,
  } = useAppState();
  const isFocused = focusedNodeIndex === index;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { upload, uploading, error } = useImageUpload();

  useEffect(() => {
    if (isFocused) wrapperRef.current?.focus();
  }, [isFocused]);

  const onFileChange: ChangeEventHandler<HTMLInputElement> = async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const url = await upload(file);
    if (url) changeNodeValue(index, url);
  };

  const onKeyDown: KeyboardEventHandler<HTMLDivElement> = (event) => {
    // ignore keys pressed inside the file input / buttons
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter") {
      event.preventDefault();
      addNode({ type: "text", id: nanoid(), value: "" }, index + 1);
      setFocusedNodeIndex(index + 1);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      removeNodeByIndex(index);
      setFocusedNodeIndex(Math.max(index - 1, 0));
    }
  };

  const pickFile = () => fileInputRef.current?.click();

  return (
    <div className="px-6 py-2">
      <div
        ref={wrapperRef}
        tabIndex={0}
        onClick={() => setFocusedNodeIndex(index)}
        onKeyDown={onKeyDown}
        className={`group relative rounded-xl outline-none transition-shadow ${
          isFocused ? "ring-2 ring-accent/60" : ""
        }`}
      >
        {node.value ? (
          <>
            <img
              src={node.value}
              alt=""
              className={`max-h-128 w-full rounded-xl object-contain ring-1 ring-line transition-opacity ${
                uploading ? "opacity-60" : ""
              }`}
            />
            <button
              onClick={pickFile}
              disabled={uploading}
              className="absolute top-2 right-2 cursor-pointer rounded-lg bg-canvas/75 px-2.5 py-1 text-xs font-medium text-ink ring-1 ring-line backdrop-blur-md transition hover:bg-canvas md:opacity-0 md:group-hover:opacity-100 disabled:md:opacity-100"
            >
              {uploading ? "Uploading…" : "Replace"}
            </button>
          </>
        ) : (
          <button
            onClick={pickFile}
            disabled={uploading}
            className="flex h-28 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-surface text-sm text-muted transition hover:border-faint hover:bg-raised hover:text-ink"
          >
            {uploading ? "Uploading…" : "Add an image"}
          </button>
        )}
        {error && (
          <p
            role="alert"
            className="mt-2 animate-node-in text-sm text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}
        <input
          ref={fileInputRef}
          onChange={onFileChange}
          className="hidden"
          type="file"
          accept="image/*"
        />
      </div>
    </div>
  );
};
