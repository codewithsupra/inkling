type SpacerProps = {
  handleClick: () => void;
  showHint: boolean;
};

export const Spacer = ({ handleClick, showHint }: SpacerProps) => {
  return (
    <div
      onClick={handleClick}
      className="min-h-40 w-full cursor-text px-6 py-3 text-[15px] text-faint"
    >
      {showHint && (
        <p className="animate-node-in">
          Click to start writing, or press{" "}
          <kbd className="rounded-md bg-ink/5 px-1.5 py-0.5 font-sans text-xs text-muted ring-1 ring-line">
            /
          </kbd>{" "}
          for blocks.
        </p>
      )}
    </div>
  );
};
