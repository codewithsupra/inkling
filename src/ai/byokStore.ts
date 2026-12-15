// The user's own Gemini key lives in sessionStorage only: it dies with the tab and is never
// written to localStorage. It is sent only as a header to our own Edge Functions over HTTPS.
const KEY = "inkling-byok";

export const getKey = (): string | null => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const setKey = (key: string): void => {
  const trimmed = key.trim();
  if (!trimmed) return;
  try {
    sessionStorage.setItem(KEY, trimmed);
  } catch {
    /* storage unavailable: the key just won't persist for this tab */
  }
};

export const clearKey = (): void => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
};
