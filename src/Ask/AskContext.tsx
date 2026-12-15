import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

type AskContextValue = { open: boolean; setOpen(open: boolean): void };
const AskContext = createContext<AskContextValue | null>(null);

export const AskProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <AskContext.Provider value={{ open, setOpen }}>
      {children}
    </AskContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAskPanel = () => {
  const ctx = useContext(AskContext);
  if (!ctx) throw new Error("useAskPanel must be used within an AskProvider");
  return ctx;
};
