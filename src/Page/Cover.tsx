import { useRef } from "react";
import type { ChangeEventHandler } from "react";
import DEFAULT_COVER from "../assets/cover.svg";
import { useAppState } from "../state/AppStateContext";
import { useImageUpload } from "./hooks/useImageUpload";

export const Cover = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { cover, changePageCover } = useAppState();
  const { upload, uploading, error } = useImageUpload();

  const onChangeCoverImage = () => {
    fileInputRef.current?.click();
  };

  const onCoverImageUpload: ChangeEventHandler<HTMLInputElement> = async (
    event,
  ) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const url = await upload(file);
    if (url) changePageCover(url);
  };

  return (
    <div className="group relative mx-6 mt-5 h-40 animate-rise overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
      <img
        src={cover || DEFAULT_COVER}
        alt="Page cover"
        className={`h-full w-full object-cover transition-opacity ${
          uploading ? "opacity-60" : ""
        }`}
      />
      <button
        onClick={onChangeCoverImage}
        disabled={uploading}
        className="absolute right-3 bottom-3 cursor-pointer rounded-lg bg-canvas/75 px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-line backdrop-blur-md transition hover:bg-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-accent md:translate-y-1 md:opacity-0 disabled:md:translate-y-0 disabled:md:opacity-100 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:focus-visible:translate-y-0 md:focus-visible:opacity-100"
      >
        {uploading ? "Uploading…" : "Change cover"}
      </button>
      {error && (
        <p
          role="alert"
          className="absolute bottom-3 left-3 max-w-[70%] animate-node-in rounded-lg bg-red-600/90 px-2.5 py-1.5 text-xs text-white"
        >
          {error}
        </p>
      )}
      <input
        onChange={onCoverImageUpload}
        className="hidden"
        ref={fileInputRef}
        type="file"
        accept="image/*"
      />
    </div>
  );
};
