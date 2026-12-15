import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthSession } from "../auth/AuthSessionContext";
import { seedDemoWorkspace } from "../demo/demoPages";
import { usePages } from "../state/PagesContext";
import {
  LoadingScreen,
  MessageScreen,
  screenButtonClass,
} from "./ScreenMessage";

// Shared across effect runs so React StrictMode's double effect in dev
// can't create two first pages.
let creating: Promise<string> | null = null;

/** `/` opens your newest page, or creates your first one. */
export const HomeRedirect = () => {
  const { pages, status, error: listError, reload, addPage } = usePages();
  const { session } = useAuthSession();
  const isDemoVisitor = session?.user.is_anonymous === true;
  const userId = session?.user.id;
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (status !== "ready") return;
    if (pages.length > 0) {
      navigate(`/${pages[0].slug}`, { replace: true });
      return;
    }

    let cancelled = false;
    // a demo visitor starts with sample notes; everyone else starts with one empty page
    creating ??= (
      isDemoVisitor && userId
        ? seedDemoWorkspace(userId).then((slug) => {
            reload();
            return slug;
          })
        : addPage().then((page) => page.slug)
    ).finally(() => {
      creating = null;
    });
    creating
      .then((slug) => {
        if (!cancelled) navigate(`/${slug}`, { replace: true });
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [
    status,
    pages,
    addPage,
    navigate,
    attempt,
    isDemoVisitor,
    userId,
    reload,
  ]);

  const failure = error ?? (status === "error" ? listError : null);
  if (failure) {
    return (
      <MessageScreen
        title="Couldn't open your workspace"
        body={failure}
        action={
          <button
            className={screenButtonClass}
            onClick={() => {
              setError(null);
              if (status === "error") reload();
              else setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        }
      />
    );
  }

  return <LoadingScreen />;
};
