import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getPageBySlug } from "../api/pages";
import { useAuthSession } from "../auth/AuthSessionContext";
import { AppStateProvider } from "../state/AppStateContext";
import type { Page as PageData } from "../utils/types";
import { Page } from "./Page";
import { useScrollToQueryBlock } from "../Ask/useScrollToQueryBlock";
import {
  LoadingScreen,
  MessageScreen,
  screenButtonClass,
} from "./ScreenMessage";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; page: PageData }
  | { status: "missing" }
  | { status: "error"; message: string };

const ScrollToCitedBlock = () => {
  useScrollToQueryBlock();
  return null;
};

/** `/:slug` loads one page from the database, then shows the editor. */
export const PageLoader = () => {
  const { slug } = useParams();
  // new slug => fresh loader, so state resets by remounting instead of in an effect
  return <PageLoaderInner key={slug} slug={slug} />;
};

const PageLoaderInner = ({ slug }: { slug: string | undefined }) => {
  const { session } = useAuthSession();
  const userId = session?.user.id;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!slug || !userId) return;
    let cancelled = false;
    getPageBySlug(slug, userId)
      .then((page) => {
        if (cancelled) return;
        setState(page ? { status: "ready", page } : { status: "missing" });
      })
      .catch((e: Error) => {
        if (!cancelled) setState({ status: "error", message: e.message });
      });
    return () => {
      cancelled = true;
    };
  }, [slug, userId, attempt]);

  if (state.status === "loading") return <LoadingScreen />;

  if (state.status === "missing") {
    return (
      <MessageScreen
        title="Page not found"
        body="This page doesn't exist, or it belongs to another account."
        action={
          <Link to="/" className={screenButtonClass}>
            Go to your pages
          </Link>
        }
      />
    );
  }

  if (state.status === "error") {
    return (
      <MessageScreen
        title="Couldn't load this page"
        body={state.message}
        action={
          <button
            className={screenButtonClass}
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        }
      />
    );
  }

  return (
    <AppStateProvider key={state.page.id} initialState={state.page}>
      <Page />
      <ScrollToCitedBlock />
    </AppStateProvider>
  );
};
