import { createContext, useContext, type ReactNode } from "react";
import type { Page } from "../utils/types";
import { usePageState } from "./usePageState";
import type { SaveStatus } from "../Page/hooks/useAutosave";
import { useAutosave } from "../Page/hooks/useAutosave";
import { useFocusedNodeIndex } from "../Page/hooks/useFocusedNodeIndex";

type AppStateContextType = ReturnType<typeof usePageState> & {
  focusedNodeIndex: number;
  setFocusedNodeIndex: (index: number) => void;
  saveStatus: SaveStatus;
  retrySave: () => void;
};

const AppStateContext = createContext<AppStateContextType | null>(null);

type AppStateProviderProps = {
  children: ReactNode;
  initialState: Page;
};

export const AppStateProvider = ({
  children,
  initialState,
}: AppStateProviderProps) => {
  const pageState = usePageState(initialState);
  const [focusedNodeIndex, setFocusedNodeIndex] = useFocusedNodeIndex({
    nodes: pageState.nodes,
  });
  const { saveStatus, retrySave } = useAutosave(pageState.page);
  const pageStateHandler = {
    ...pageState,
    focusedNodeIndex,
    setFocusedNodeIndex,
    saveStatus,
    retrySave,
  };

  return (
    <AppStateContext.Provider value={pageStateHandler}>
      {children}
    </AppStateContext.Provider>
  );
};

export const useAppState = () => {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error("useAppState must be used within an AppStateProvider");
  }
  return context;
};
