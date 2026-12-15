import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { LoadingScreen } from "../Page/ScreenMessage";
import { useAuthSession } from "./AuthSessionContext";

type RequireAuthProps = {
  children: ReactNode;
};

export const RequireAuth = ({ children }: RequireAuthProps) => {
  const { session, loading } = useAuthSession();
  const location = useLocation();

  // wait for the saved session to be restored so a refresh doesn't bounce you out
  if (loading) return <LoadingScreen />;

  if (!session) {
    // remember where they were headed so sign-in can send them back
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
};
