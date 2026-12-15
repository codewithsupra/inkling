import { useCallback, useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "inkling-theme";

const readTheme = (): Theme =>
  document.documentElement.classList.contains("dark") ? "dark" : "light";

export const useTheme = (): [Theme, () => void] => {
  // index.html sets the class before first paint, so read it back from there
  const [theme, setTheme] = useState<Theme>(readTheme);

  const toggleTheme = useCallback(() => {
    const next: Theme = readTheme() === "dark" ? "light" : "dark";
    const root = document.documentElement;
    // ease every colour together for a moment, then get out of the way
    root.classList.add("theme-transition");
    root.classList.toggle("dark", next === "dark");
    window.setTimeout(() => root.classList.remove("theme-transition"), 350);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage can be unavailable (private mode); the theme still applies */
    }
    setTheme(next);
  }, []);

  return [theme, toggleTheme];
};
