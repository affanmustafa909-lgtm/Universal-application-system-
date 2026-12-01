import { Navigate, Route } from "react-router-dom";
import { lazy } from "react";

const EmbroideryDashboardPage = lazy(() =>
  import("../embroidery/pages/EmbroideryDashboardPage").then((m) => ({
    default: m.EmbroideryDashboardPage,
  })),
);
const DesignsPage = lazy(() =>
  import("../embroidery/pages/DesignsPage").then((m) => ({ default: m.DesignsPage })),
);
const MachinesPage = lazy(() =>
  import("../embroidery/pages/MachinesPage").then((m) => ({ default: m.MachinesPage })),
);
const JobsPage = lazy(() =>
  import("../embroidery/pages/JobsPage").then((m) => ({ default: m.JobsPage })),
);
const JobCostingPage = lazy(() =>
  import("../embroidery/pages/JobCostingPage").then((m) => ({ default: m.JobCostingPage })),
);
const OrdersPage = lazy(() =>
  import("../embroidery/pages/OrdersPage").then((m) => ({ default: m.OrdersPage })),
);
const PackingPage = lazy(() =>
  import("../embroidery/pages/PackingPage").then((m) => ({ default: m.PackingPage })),
);
const MachineProductionPage = lazy(() =>
  import("../embroidery/pages/MachineProductionPage").then((m) => ({
    default: m.MachineProductionPage,
  })),
);
const ProductionBoardPage = lazy(() =>
  import("../embroidery/pages/ProductionBoardPage").then((m) => ({
    default: m.ProductionBoardPage,
  })),
);
const MaterialsPage = lazy(() =>
  import("../embroidery/pages/MaterialsPage").then((m) => ({ default: m.MaterialsPage })),
);
const QcPage = lazy(() =>
  import("../embroidery/pages/QcPage").then((m) => ({ default: m.QcPage })),
);
const DeliveryPage = lazy(() =>
  import("../embroidery/pages/DeliveryPage").then((m) => ({ default: m.DeliveryPage })),
);
const ReportsPage = lazy(() =>
  import("../embroidery/pages/ReportsPage").then((m) => ({ default: m.ReportsPage })),
);
const FactoryReceiptPage = lazy(() =>
  import("../embroidery/pages/FactoryReceiptPage").then((m) => ({
    default: m.FactoryReceiptPage,
  })),
);
const FactoryPartiesPage = lazy(() =>
  import("../embroidery/pages/FactoryPartiesPage").then((m) => ({
    default: m.FactoryPartiesPage,
  })),
);
const FactoryInventoryPage = lazy(() =>
  import("../embroidery/pages/FactoryInventoryPage").then((m) => ({
    default: m.FactoryInventoryPage,
  })),
);
const FactoryInwardCnPage = lazy(() =>
  import("../embroidery/pages/FactoryInwardCnPage").then((m) => ({
    default: m.FactoryInwardCnPage,
  })),
);
const FactoryOutwardCnPage = lazy(() =>
  import("../embroidery/pages/FactoryOutwardCnPage").then((m) => ({
    default: m.FactoryOutwardCnPage,
  })),
);
const FactoryDailySheetPage = lazy(() =>
  import("../embroidery/pages/FactoryDailySheetPage").then((m) => ({
    default: m.FactoryDailySheetPage,
  })),
);
const FactoryOperatorsPage = lazy(() =>
  import("../embroidery/pages/FactoryOperatorsPage").then((m) => ({
    default: m.FactoryOperatorsPage,
  })),
);
const FactoryJobBillsPage = lazy(() =>
  import("../embroidery/pages/FactoryJobBillsPage").then((m) => ({
    default: m.FactoryJobBillsPage,
  })),
);
const FactoryAccountsPage = lazy(() =>
  import("../embroidery/pages/FactoryAccountsPage").then((m) => ({
    default: m.FactoryAccountsPage,
  })),
);
const FactoryPayrollPage = lazy(() =>
  import("../embroidery/pages/FactoryPayrollPage").then((m) => ({
    default: m.FactoryPayrollPage,
  })),
);
const FactoryMisPage = lazy(() =>
  import("../embroidery/pages/FactoryMisPage").then((m) => ({ default: m.FactoryMisPage })),
);
const DesignAiPage = lazy(() =>
  import("../embroidery/pages/DesignAiPage").then((m) => ({ default: m.DesignAiPage })),
);
const FactoryPrintersPage = lazy(() =>
  import("../embroidery/pages/FactoryPrintersPage").then((m) => ({
    default: m.FactoryPrintersPage,
  })),
);
const FactoryPrintJobsPage = lazy(() =>
  import("../embroidery/pages/FactoryPrintJobsPage").then((m) => ({
    default: m.FactoryPrintJobsPage,
  })),
);
const FactoryExtraModulePage = lazy(() =>
  import("../embroidery/pages/FactoryExtraModulePage").then((m) => ({
    default: m.FactoryExtraModulePage,
  })),
);
const PieceRatePage = lazy(() =>
  import("../embroidery/pages/PieceRatePage").then((m) => ({ default: m.PieceRatePage })),
);

const EXTRA_KINDS = [
  "purchase-orders",
  "purchase-receipts",
  "defect-returns",
  "handwork-issue",
  "handwork-return",
  "attendance",
  "leave",
  "thread-consumption",
  "stitch-rates",
  "job-out",
  "expenses",
  "maintenance-logs",
  "salary-slips",
  "eway-records",
  "brokers",
] as const;

/** Embroidery Factory routes — factory-native pages only (no store/* screens). */
export function embroideryRoutes(): JSX.Element {
  return (
    <>
      <Route path="embroidery" element={<Navigate to="/pops/embroidery/dashboard" replace />} />
      <Route path="embroidery/dashboard" element={<EmbroideryDashboardPage />} />
      <Route path="embroidery/parties" element={<FactoryPartiesPage />} />
      <Route path="embroidery/inventory" element={<FactoryInventoryPage />} />
      <Route path="embroidery/stock" element={<Navigate to="/pops/embroidery/inventory" replace />} />
      <Route path="embroidery/products" element={<Navigate to="/pops/embroidery/inventory" replace />} />
      <Route path="embroidery/customers" element={<Navigate to="/pops/embroidery/parties" replace />} />
      <Route path="embroidery/suppliers" element={<Navigate to="/pops/embroidery/parties" replace />} />
      <Route path="embroidery/inward-cn" element={<FactoryInwardCnPage />} />
      <Route path="embroidery/outward-cn" element={<FactoryOutwardCnPage />} />
      <Route path="embroidery/daily-sheet" element={<FactoryDailySheetPage />} />
      <Route path="embroidery/operators" element={<FactoryOperatorsPage />} />
      <Route path="embroidery/job-bills" element={<FactoryJobBillsPage />} />
      <Route path="embroidery/accounts" element={<FactoryAccountsPage />} />
      <Route path="embroidery/payroll" element={<FactoryPayrollPage />} />
      <Route path="embroidery/piece-rate" element={<PieceRatePage />} />
      <Route path="embroidery/mis" element={<FactoryMisPage />} />
      <Route path="embroidery/orders" element={<OrdersPage />} />
      <Route path="embroidery/designs" element={<DesignsPage />} />
      <Route path="embroidery/design-ai" element={<DesignAiPage />} />
      <Route path="embroidery/machines" element={<MachinesPage />} />
      <Route path="embroidery/printers" element={<FactoryPrintersPage />} />
      <Route path="embroidery/print-jobs" element={<FactoryPrintJobsPage />} />
      <Route path="embroidery/jobs" element={<JobsPage />} />
      <Route path="embroidery/job-costing" element={<JobCostingPage />} />
      <Route path="embroidery/production" element={<ProductionBoardPage />} />
      <Route path="embroidery/machine-production" element={<MachineProductionPage />} />
      <Route path="embroidery/materials" element={<MaterialsPage />} />
      <Route path="embroidery/qc" element={<QcPage />} />
      <Route path="embroidery/packing" element={<PackingPage />} />
      <Route path="embroidery/delivery" element={<DeliveryPage />} />
      <Route path="embroidery/receipt" element={<FactoryReceiptPage />} />
      <Route path="embroidery/reports" element={<ReportsPage />} />
      {EXTRA_KINDS.map((k) => (
        <Route key={k} path={`embroidery/${k}`} element={<FactoryExtraModulePage />} />
      ))}
      <Route path="embroidery/extra/:kind" element={<FactoryExtraModulePage />} />
    </>
  );
}
