import { Outlet } from "react-router-dom";
import { AskPanel } from "../Ask/AskPanel";
import { AskProvider } from "../Ask/AskContext";
import { Sidebar } from "./Sidebar";

/** The signed-in layout: sidebar on the left, the current route on the right. */
export const AppShell = () => (
  <AskProvider>
    <div className="flex min-h-screen bg-canvas">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
    <AskPanel />
  </AskProvider>
);
