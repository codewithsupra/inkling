import { useState, type FormEventHandler } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { supabase } from "../supabaseclient";
import { useAuthSession } from "./AuthSessionContext";
import { signInDestination } from "./signInDestination";

type Mode = "signin" | "signup";

const inputClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink outline-none transition placeholder:text-faint focus:border-accent focus:ring-4 focus:ring-accent-soft";

export const AuthPage = () => {
  const { session, loading } = useAuthSession();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [startedDemo, setStartedDemo] = useState(false);
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // already signed in (or just signed in): go where they were headed
  if (session) {
    return <Navigate to={signInDestination({ from, startedDemo })} replace />;
  }

  const isSignUp = mode === "signup";

  const switchMode = () => {
    setMode(isSignUp ? "signin" : "signup");
    setError(null);
    setNotice(null);
  };

  const startDemo = async () => {
    setStartedDemo(true);
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      setError(
        "Couldn't start the demo right now. Try again, or create an account.",
      );
    }
    setSubmitting(false);
  };

  const onSubmit: FormEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) setError(error.message);
      // no session back means the project wants the email confirmed first
      else if (!data.session) {
        setNotice(
          `We sent a confirmation link to ${email}. Open it to finish signing up.`,
        );
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) setError(error.message);
    }

    setSubmitting(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm animate-rise">
        <div className="mb-8 flex flex-col items-center text-center">
          <div
            aria-hidden
            className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-canvas"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
              <path d="M6 4h12v3h-4.5v10H18v3H6v-3h4.5V7H6z" />
            </svg>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
            {isSignUp ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {isSignUp
              ? "Start writing in Inkling in a few seconds."
              : "Sign in to pick up where you left off."}
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-2xl border border-line bg-raised/80 p-5 shadow-xl backdrop-blur-xl"
        >
          <label
            className="mb-1.5 block text-sm font-medium text-ink"
            htmlFor="email"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={inputClass}
          />

          <label
            className="mt-4 mb-1.5 block text-sm font-medium text-ink"
            htmlFor="password"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className={inputClass}
          />

          {error && (
            <p
              role="alert"
              className="mt-4 animate-node-in rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="mt-4 animate-node-in rounded-lg bg-accent-soft px-3 py-2 text-sm text-ink"
            >
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || loading}
            className="mt-5 flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-ink text-sm font-medium text-canvas transition hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? isSignUp
                ? "Creating account…"
                : "Signing in…"
              : isSignUp
                ? "Create account"
                : "Sign in"}
          </button>
        </form>

        <div className="mt-4 rounded-2xl border border-dashed border-line p-4 text-center">
          <button
            type="button"
            onClick={startDemo}
            disabled={submitting || loading}
            className="h-11 w-full cursor-pointer rounded-xl border border-line bg-surface text-sm font-medium text-ink transition hover:border-accent/50 hover:bg-accent-soft focus:outline-none focus-visible:ring-4 focus-visible:ring-accent-soft active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Try the demo
          </button>
          <p className="mt-2 text-xs text-muted">
            No sign-up. You get a private workspace with sample notes. It stays
            in this browser: once you leave the demo or clear your browser data,
            you can't get back to it.
          </p>
        </div>

        <p className="mt-5 text-center text-sm text-muted">
          {isSignUp ? "Already have an account?" : "New to Inkling?"}{" "}
          <button
            type="button"
            onClick={switchMode}
            className="cursor-pointer font-medium text-accent hover:underline focus:outline-none focus-visible:underline"
          >
            {isSignUp ? "Sign in" : "Create an account"}
          </button>
        </p>
      </div>
    </div>
  );
};
