import { useRef, useEffect } from "react";
import { nanoid } from "nanoid";
import { useAppState } from "../state/AppStateContext";

export const Title = () => {
  const { title, changePageTitle, addNode, setFocusedNodeIndex } =
    useAppState();
  const headerRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const isFocused = document.activeElement === headerRef.current;
    if (!isFocused && headerRef.current) {
      headerRef.current.textContent = title;
    }
  }, [title]);
  return (
    <div className="w-full animate-rise px-6 pt-9 pb-3 [animation-delay:90ms]">
      <h1
        ref={headerRef}
        className="font-display text-5xl leading-[1.08] font-bold tracking-tight text-ink outline-none wrap-break-word empty:before:text-faint empty:before:content-['Untitled']"
        onInput={(e) => changePageTitle(e.currentTarget.textContent || "")}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            addNode(
              {
                type: "text",
                id: nanoid(),
                value: " ",
              },
              0,
            );
            setFocusedNodeIndex(0);
          }
        }}
        contentEditable
        suppressContentEditableWarning
      />
    </div>
  );
};
