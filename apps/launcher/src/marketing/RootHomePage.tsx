import { useQuery } from "@tanstack/react-query";
import { Navigate, useSearchParams } from "react-router-dom";
import { SessionLoadingScreen } from "../components/SessionLoadingScreen";
import { useSessionReady } from "../hooks/useSessionReady";
import { isSingleSystemEdition } from "../lib/edition";
import { fetchPlatformPublicInfo } from "../lib/platformApi";
import { SystemSelectPage } from "../pages/SystemSelectPage";
import { useSessionStore } from "../stores/sessionStore";
import { AzraMarketingPage } from "./AzraMarketingPage";

export function RootHomePage(): JSX.Element {
  const [params] = useSearchParams();
  const sessionReady = useSessionReady();
  const accessToken = useSessionStore((s) => s.accessToken);
  const staffPicker = params.get("staff") === "1" || params.get("reset-install") === "1";

  const publicInfo = useQuery({
    queryKey: ["platform", "public-info"],
    queryFn: fetchPlatformPublicInfo,
    staleTime: 30_000,
    retry: 1,
  });

  if (!sessionReady) return <SessionLoadingScreen />;
  if (accessToken) return <SystemSelectPage />;
  if (isSingleSystemEdition() || staffPicker) return <SystemSelectPage />;
  if (publicInfo.isLoading) return <SessionLoadingScreen />;
  if (publicInfo.data?.marketingEnabled) return <AzraMarketingPage />;
  return <SystemSelectPage />;
}

export function StaffSystemsPage(): JSX.Element {
  return <Navigate to="/?staff=1" replace />;
}
