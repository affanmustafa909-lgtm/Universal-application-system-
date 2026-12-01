import { Navigate, Route } from "react-router-dom";
import { lazy } from "react";

const TaqreebDashboardPage = lazy(() =>
  import("../taqreeb/pages/TaqreebDashboardPage").then((m) => ({ default: m.TaqreebDashboardPage })),
);
const TaqreebBookingsPage = lazy(() =>
  import("../taqreeb/pages/TaqreebBookingsPage").then((m) => ({ default: m.TaqreebBookingsPage })),
);
const TaqreebCalendarPage = lazy(() =>
  import("../taqreeb/pages/TaqreebCalendarPage").then((m) => ({ default: m.TaqreebCalendarPage })),
);
const TaqreebCustomersPage = lazy(() =>
  import("../taqreeb/pages/TaqreebCustomersPage").then((m) => ({ default: m.TaqreebCustomersPage })),
);
const TaqreebFinancePage = lazy(() =>
  import("../taqreeb/pages/TaqreebFinancePage").then((m) => ({ default: m.TaqreebFinancePage })),
);
const TaqreebHrPage = lazy(() =>
  import("../taqreeb/pages/TaqreebHrPage").then((m) => ({ default: m.TaqreebHrPage })),
);
const TaqreebReportsPage = lazy(() =>
  import("../taqreeb/pages/TaqreebReportsPage").then((m) => ({ default: m.TaqreebReportsPage })),
);
const TaqreebAiPage = lazy(() =>
  import("../taqreeb/pages/TaqreebAiPage").then((m) => ({ default: m.TaqreebAiPage })),
);
const TaqreebSettingsPage = lazy(() =>
  import("../taqreeb/pages/TaqreebSettingsPage").then((m) => ({ default: m.TaqreebSettingsPage })),
);
const TaqreebPosPage = lazy(() =>
  import("../taqreeb/pages/TaqreebPosPage").then((m) => ({ default: m.TaqreebPosPage })),
);
const TaqreebKitchenPage = lazy(() =>
  import("../taqreeb/pages/TaqreebKitchenPage").then((m) => ({ default: m.TaqreebKitchenPage })),
);

export function taqreebRoutes(): JSX.Element {
  return (
    <>
      <Route path="taqreeb" element={<Navigate to="/pops/taqreeb/dashboard" replace />} />
      <Route path="taqreeb/dashboard" element={<TaqreebDashboardPage />} />
      <Route path="taqreeb/bookings" element={<TaqreebBookingsPage />} />
      <Route path="taqreeb/calendar" element={<TaqreebCalendarPage />} />
      <Route path="taqreeb/schedule" element={<TaqreebCalendarPage />} />
      <Route path="taqreeb/pos" element={<TaqreebPosPage />} />
      <Route path="taqreeb/kitchen" element={<TaqreebKitchenPage />} />
      <Route path="taqreeb/customers" element={<TaqreebCustomersPage />} />
      <Route path="taqreeb/finance" element={<TaqreebFinancePage />} />
      <Route path="taqreeb/hr" element={<TaqreebHrPage />} />
      <Route path="taqreeb/reports" element={<TaqreebReportsPage />} />
      <Route path="taqreeb/ai" element={<TaqreebAiPage />} />
      <Route path="taqreeb/settings" element={<TaqreebSettingsPage />} />
      <Route path="taqreeb/notifications" element={<TaqreebSettingsPage />} />
    </>
  );
}