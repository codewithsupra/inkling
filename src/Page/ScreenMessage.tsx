import type { ReactNode } from "react";

export const LoadingScreen = () => (
  <div
    role="status"
    aria-label="Loading"
    className="flex min-h-screen items-center justify-center bg-canvas"
  >
    <div className="h-2 w-2 animate-pulse rounded-full bg-accent" />
  </div>
);

type MessageScreenProps = {
  title: string;
  body: string;
  action: ReactNode;
};

export const MessageScreen = ({ title, body, action }: MessageScreenProps) => (
  <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
    <div className="max-w-sm animate-rise text-center">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-2 text-sm text-muted">{body}</p>
      <div className="mt-5">{action}</div>
    </div>
  </div>
);

export const screenButtonClass =
  "inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-canvas transition hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft";
