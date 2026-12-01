import type { PopsNavItem } from "../../pops/spec/modules";

/**
 * Embroidery Factory sidebar — deep factory modules only.
 */
export const embroideryNavItems: PopsNavItem[] = [
  { type: "link", path: "embroidery/dashboard", label: "Factory dashboard" },
  {
    type: "group",
    label: "Masters",
    children: [
      { path: "embroidery/parties", label: "Parties" },
      { path: "embroidery/designs", label: "Design library" },
      { path: "embroidery/design-ai", label: "Design with AI" },
      { path: "embroidery/machines", label: "Machines" },
      { path: "embroidery/operators", label: "Operators" },
      { path: "embroidery/inventory", label: "Factory inventory" },
      { path: "embroidery/printers", label: "Printer setup" },
    ],
  },
  {
    type: "group",
    label: "Shop floor",
    children: [
      { path: "embroidery/inward-cn", label: "Inward challan (CN)" },
      { path: "embroidery/orders", label: "Customer orders" },
      { path: "embroidery/jobs", label: "Job cards / work orders" },
      { path: "embroidery/daily-sheet", label: "Daily production sheet" },
      { path: "embroidery/print-jobs", label: "Print jobs" },
      { path: "embroidery/materials", label: "Material issue" },
      { path: "embroidery/production", label: "Production board" },
      { path: "embroidery/machine-production", label: "Machine production" },
      { path: "embroidery/qc", label: "QC / rework" },
      { path: "embroidery/packing", label: "Packing" },
      { path: "embroidery/outward-cn", label: "Outward / delivery CN" },
      { path: "embroidery/delivery", label: "Job delivery notes" },
      { path: "embroidery/receipt", label: "Factory receipt" },
    ],
  },
  {
    type: "group",
    label: "Purchase & returns",
    children: [
      { path: "embroidery/purchase-orders", label: "Purchase orders" },
      { path: "embroidery/purchase-receipts", label: "Purchase receipts" },
      { path: "embroidery/defect-returns", label: "Defect / returns" },
      { path: "embroidery/job-out", label: "Job-out / subcontract" },
      { path: "embroidery/eway-records", label: "E-way / transport" },
    ],
  },
  {
    type: "group",
    label: "Handwork & rates",
    children: [
      { path: "embroidery/handwork-issue", label: "Handwork issue" },
      { path: "embroidery/handwork-return", label: "Handwork return" },
      { path: "embroidery/thread-consumption", label: "Thread consumption" },
      { path: "embroidery/stitch-rates", label: "Stitch rate cards" },
      { path: "embroidery/brokers", label: "Brokers" },
    ],
  },
  {
    type: "group",
    label: "HR & payroll depth",
    children: [
      { path: "embroidery/attendance", label: "Attendance" },
      { path: "embroidery/leave", label: "Leave register" },
      { path: "embroidery/salary-slips", label: "Salary slips" },
      { path: "embroidery/piece-rate", label: "Piece-rate entries" },
      { path: "embroidery/payroll", label: "Piece-rate payroll" },
    ],
  },
  {
    type: "group",
    label: "Office / accountant",
    children: [
      { path: "embroidery/job-bills", label: "Job bills" },
      { path: "embroidery/accounts", label: "Party / cash / bank" },
      { path: "embroidery/expenses", label: "Factory expenses" },
      { path: "embroidery/maintenance-logs", label: "Machine maintenance" },
      { path: "embroidery/job-costing", label: "Job costing" },
    ],
  },
  {
    type: "group",
    label: "MIS & admin",
    children: [
      { path: "embroidery/mis", label: "Factory MIS" },
      { path: "embroidery/reports", label: "Factory reports" },
      { path: "auth", label: "Users & roles" },
      { path: "settings", label: "Factory settings" },
    ],
  },
];
