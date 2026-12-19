import { Suspense, lazy, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { SystemSelectPage } from "./pages/SystemSelectPage";
import { RootHomePage } from "./marketing/RootHomePage";
import { RoleSelectPage } from "./pages/RoleSelectPage";
import { LoginPage } from "./pages/LoginPage";
import { SystemGate } from "./components/SystemGate";
import { useSessionStore } from "./stores/sessionStore";
import { bootstrapSession } from "./lib/authFetch";
import { useSessionReady } from "./hooks/useSessionReady";
import { getRuntimeDb } from "./lib/runtimeDb";
import { BranchGate } from "./pops/components/BranchGate";
import { PopsRootRedirect } from "./pops/components/PopsRootRedirect";
import { PopsShell } from "./pops/layouts/PopsShell";
import { BranchSelectPage } from "./pops/pages/BranchSelectPage";
import { HAS_DISTRIBUTION, HAS_EDUCATION, HAS_EMBROIDERY, HAS_GENERAL_STORE, HAS_MOBIZONE, HAS_PHARMACY, HAS_RESTAURANT, HAS_TAQREEB, isSingleSystemEdition } from "./lib/edition";
import { restaurantRoutes } from "./routes/restaurantRoutes";
import { pharmacyRoutes } from "./routes/pharmacyRoutes";
import { distributionRoutes } from "./routes/distributionRoutes";
import { generalStoreRoutes } from "./routes/generalStoreRoutes";
import { educationRoutes } from "./routes/educationRoutes";
import { mobizoneRoutes } from "./routes/mobizoneRoutes";
import { embroideryRoutes } from "./routes/embroideryRoutes";
import { taqreebRoutes } from "./routes/taqreebRoutes";
import { sharedRoutes } from "./routes/sharedRoutes";
import { HistoryNavBar } from "./components/HistoryNavBar";
import { ConnectivityBanner } from "./components/ConnectivityBanner";
import { MaintenanceBanner } from "./components/MaintenanceBanner";
import { DesktopUpdateBanner } from "./components/DesktopUpdateBanner";
import { useOfflineSync } from "./hooks/useOfflineSync";
import { NavigationHistoryProvider } from "./hooks/useNavigationHistory";
import { RootErrorBoundary } from "./components/RootErrorBoundary";
import { ThemeProvider } from "./components/ThemeProvider";
import { ErpPaletteSync } from "./components/ErpPaletteSync";
import { RouteFallback } from "./components/RouteFallback";
import { screenCenterClass } from "./pops/lib/themeClasses";
import { SessionLoadingScreen } from "./components/SessionLoadingScreen";
import { LoggedInHomeRedirect } from "./components/LoggedInHomeRedirect";
import { isSuperAdminClaims } from "./lib/jwt";

const AcceptInvitePage = lazy(() =>
  import("./pages/AcceptInvitePage").then((m) => ({ default: m.AcceptInvitePage })),
);
const PublicMenuPage = lazy(() =>
  import("./pages/PublicMenuPage").then((m) => ({ default: m.PublicMenuPage })),
);
const PublicReservationPage = lazy(() =>
  import("./pages/PublicReservationPage").then((m) => ({ default: m.PublicReservationPage })),
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const SuperAdminShell = lazy(() =>
  import("./super-admin/SuperAdminShell").then((m) => ({ default: m.SuperAdminShell })),
);
const SuperAdminOverviewPage = lazy(() =>
  import("./super-admin/SuperAdminOverviewPage").then((m) => ({ default: m.SuperAdminOverviewPage })),
);
const SuperAdminBusinessesPage = lazy(() =>
  import("./super-admin/SuperAdminBusinessesPage").then((m) => ({ default: m.SuperAdminBusinessesPage })),
);
const SuperAdminBusinessDetailPage = lazy(() =>
  import("./super-admin/SuperAdminBusinessDetailPage").then((m) => ({
    default: m.SuperAdminBusinessDetailPage,
  })),
);
const SuperAdminUsersPage = lazy(() =>
  import("./super-admin/SuperAdminUsersPage").then((m) => ({ default: m.SuperAdminUsersPage })),
);
const SuperAdminLicencesPage = lazy(() =>
  import("./super-admin/SuperAdminLicencesPage").then((m) => ({ default: m.SuperAdminLicencesPage })),
);
const SuperAdminSettingsPage = lazy(() =>
  import("./super-admin/SuperAdminSettingsPage").then((m) => ({ default: m.SuperAdminSettingsPage })),
);
const SuperAdminHealthPage = lazy(() =>
  import("./super-admin/SuperAdminHealthPage").then((m) => ({ default: m.SuperAdminHealthPage })),
);
const SuperAdminTaxMapPage = lazy(() =>
  import("./super-admin/SuperAdminTaxMapPage").then((m) => ({ default: m.SuperAdminTaxMapPage })),
);
const SuperAdminPaymentsPage = lazy(() =>
  import("./super-admin/SuperAdminPaymentsPage").then((m) => ({ default: m.SuperAdminPaymentsPage })),
);
const SuperAdminSecurityPage = lazy(() =>
  import("./super-admin/SuperAdminSecurityPage").then((m) => ({ default: m.SuperAdminSecurityPage })),
);
const SuperAdminBroadcastPage = lazy(() =>
  import("./super-admin/SuperAdminBroadcastPage").then((m) => ({ default: m.SuperAdminBroadcastPage })),
);
const SuperAdminFilesPage = lazy(() =>
  import("./super-admin/SuperAdminFilesPage").then((m) => ({ default: m.SuperAdminFilesPage })),
);
const SuperAdminDemoRequestsPage = lazy(() =>
  import("./super-admin/SuperAdminDemoRequestsPage").then((m) => ({
    default: m.SuperAdminDemoRequestsPage,
  })),
);
const AzraMarketingPage = lazy(() =>
  import("./marketing/AzraMarketingPage").then((m) => ({ default: m.AzraMarketingPage })),
);

function Protected({ children }: { children: JSX.Element }): JSX.Element {
  const sessionReady = useSessionReady();
  const accessToken = useSessionStore((s) => s.accessToken);
  const claims = useSessionStore((s) => s.claims);

  useEffect(() => {
    if (sessionReady) void bootstrapSession();
  }, [sessionReady]);

  if (!sessionReady) {
    return <SessionLoadingScreen />;
  }
  if (!accessToken) return <Navigate to="/role" replace />;
  // Locked client EXEs must not redirect into Super Admin even if such a token exists.
  if (isSuperAdminClaims(claims)) {
    if (isSingleSystemEdition()) return <Navigate to="/role" replace />;
    return <Navigate to="/super-admin" replace />;
  }
  return children;
}

function SuperAdminOnly({ children }: { children: JSX.Element }): JSX.Element {
  const sessionReady = useSessionReady();
  const accessToken = useSessionStore((s) => s.accessToken);
  const claims = useSessionStore((s) => s.claims);

  useEffect(() => {
    if (sessionReady) void bootstrapSession();
  }, [sessionReady]);

  if (!sessionReady) {
    return <SessionLoadingScreen />;
  }
  // Restaurant / Store / Pharmacy EXEs never expose Super Admin.
  if (isSingleSystemEdition()) return <Navigate to="/" replace />;
  if (!accessToken) return <Navigate to="/login?role=super_admin" replace />;
  // Tenant session trying to open Super Admin → bounce into their own system, not the picker.
  if (!isSuperAdminClaims(claims)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

export function App(): JSX.Element {
  const [ready, setReady] = useState(false);
  useOfflineSync();

  useEffect(() => {
    void getRuntimeDb()
      .then(() => setReady(true))
      .catch((e) => {
        console.error(e);
        setReady(true);
      });
  }, []);

  if (!ready) {
    return <div className={screenCenterClass}>Initializing local database…</div>;
  }

  return (
    <ThemeProvider>
      <BrowserRouter>
        <NavigationHistoryProvider>
        <div className="flex h-dvh max-h-dvh min-h-0 flex-col overflow-hidden">
          <ErpPaletteSync />
          <HistoryNavBar />
          <DesktopUpdateBanner />
          <MaintenanceBanner />
          <ConnectivityBanner />
          <div className="relative min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          <RootErrorBoundary>
          <Routes>
          <Route path="/role" element={<RoleSelectPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/m/:menuToken"
            element={
              <Suspense fallback={<div className={screenCenterClass}>Loading menu…</div>}>
                <PublicMenuPage />
              </Suspense>
            }
          />
          <Route
            path="/m/:menuToken/t/:tableToken"
            element={
              <Suspense fallback={<div className={screenCenterClass}>Loading menu…</div>}>
                <PublicMenuPage />
              </Suspense>
            }
          />
          <Route
            path="/r/:reservationToken"
            element={
              <Suspense fallback={<div className={screenCenterClass}>Loading reservation…</div>}>
                <PublicReservationPage />
              </Suspense>
            }
          />
          <Route path="/" element={<RootHomePage />} />
          <Route path="/systems" element={<SystemSelectPage />} />
          <Route
            path="/book-demo"
            element={
              <Suspense fallback={<div className={screenCenterClass}>Loading…</div>}>
                <AzraMarketingPage />
              </Suspense>
            }
          />
          <Route
            path="/super-admin"
            element={
              <SuperAdminOnly>
                <Suspense fallback={<div className={screenCenterClass}>Loading…</div>}>
                  <SuperAdminShell />
                </Suspense>
              </SuperAdminOnly>
            }
          >
            <Route
              index
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminOverviewPage />
                </Suspense>
              }
            />
            <Route
              path="demos"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminDemoRequestsPage />
                </Suspense>
              }
            />
            <Route
              path="businesses"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminBusinessesPage />
                </Suspense>
              }
            />
            <Route
              path="businesses/:businessId"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminBusinessDetailPage />
                </Suspense>
              }
            />
            <Route
              path="users"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminUsersPage />
                </Suspense>
              }
            />
            <Route
              path="files"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminFilesPage />
                </Suspense>
              }
            />
            <Route
              path="licences"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminLicencesPage />
                </Suspense>
              }
            />
            <Route
              path="tax"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminTaxMapPage />
                </Suspense>
              }
            />
            <Route
              path="payments"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminPaymentsPage />
                </Suspense>
              }
            />
            <Route
              path="health"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminHealthPage />
                </Suspense>
              }
            />
            <Route
              path="security"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminSecurityPage />
                </Suspense>
              }
            />
            <Route
              path="broadcast"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminBroadcastPage />
                </Suspense>
              }
            />
            <Route
              path="settings"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <SuperAdminSettingsPage />
                </Suspense>
              }
            />
          </Route>
          <Route
            path="/platform"
            element={
              <Protected>
                <Suspense fallback={<div className={screenCenterClass}>Loading…</div>}>
                  <DashboardPage />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/accept-invite"
            element={
              <Suspense fallback={<div className={screenCenterClass}>Loading…</div>}>
                <AcceptInvitePage />
              </Suspense>
            }
          />
          <Route
            path="/pops"
            element={
              <Protected>
                <SystemGate />
              </Protected>
            }
          >
            <Route index element={<PopsRootRedirect />} />
            <Route path="branches" element={<BranchSelectPage />} />
            <Route element={<BranchGate />}>
              {/* PopsShell stays mounted; page chunks suspend only inside the content pane. */}
              <Route element={<PopsShell />}>
                {sharedRoutes()}
                {HAS_RESTAURANT ? restaurantRoutes() : null}
                {HAS_PHARMACY ? pharmacyRoutes() : null}
                {HAS_DISTRIBUTION ? distributionRoutes() : null}
                {HAS_GENERAL_STORE ? generalStoreRoutes() : null}
                {HAS_EDUCATION ? educationRoutes() : null}
                {HAS_MOBIZONE ? mobizoneRoutes() : null}
                {HAS_EMBROIDERY ? embroideryRoutes() : null}
                {HAS_TAQREEB ? taqreebRoutes() : null}
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<LoggedInHomeRedirect />} />
          </Routes>
          </RootErrorBoundary>
          </div>
        </div>
        </NavigationHistoryProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
