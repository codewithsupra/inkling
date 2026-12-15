import { Route, Routes } from "react-router-dom";
import { AuthPage } from "./auth/AuthPage";
import { AuthSessionProvider } from "./auth/AuthSessionContext";
import { RequireAuth } from "./auth/RequireAuth";
import { AppShell } from "./Page/AppShell";
import { HomeRedirect } from "./Page/HomeRedirect";
import { PageLoader } from "./Page/PageLoader";
import { PagesProvider } from "./state/PagesContext";

function App() {
  return (
    <AuthSessionProvider>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route
          element={
            <RequireAuth>
              <PagesProvider>
                <AppShell />
              </PagesProvider>
            </RequireAuth>
          }
        >
          <Route path="/:slug" element={<PageLoader />} />
          <Route path="/" element={<HomeRedirect />} />
        </Route>
      </Routes>
    </AuthSessionProvider>
  );
}

export default App;
