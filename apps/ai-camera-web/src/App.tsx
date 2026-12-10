import { Navigate, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";
import { clearSession, loadSession, saveSession, type Session } from "./lib/session";
import { AuthPage } from "./pages/AuthPage";
import { Shell } from "./pages/Shell";
import { DashboardPage } from "./pages/DashboardPage";
import { CamerasPage } from "./pages/CamerasPage";
import { DevicesPage } from "./pages/DevicesPage";
import { IntegrationsPage } from "./pages/IntegrationsPage";
import { EventsPage } from "./pages/EventsPage";

export function App(): JSX.Element {
  const [session, setSession] = useState<Session | null>(() => loadSession());

  useEffect(() => {
    if (session) saveSession(session);
  }, [session]);

  function logout() {
    clearSession();
    setSession(null);
  }

  if (!session) {
    return <AuthPage onAuthed={setSession} />;
  }

  return (
    <Shell session={session} onLogout={logout}>
      <Routes>
        <Route path="/" element={<DashboardPage session={session} />} />
        <Route path="/cameras" element={<CamerasPage session={session} onSession={setSession} />} />
        <Route path="/devices" element={<DevicesPage session={session} />} />
        <Route path="/integrations" element={<IntegrationsPage session={session} />} />
        <Route path="/events" element={<EventsPage session={session} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  );
}
