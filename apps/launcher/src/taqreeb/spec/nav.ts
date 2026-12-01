import type { PopsNavItem } from "../../pops/spec/modules";

/** Taqreeb banquet hall — eight module groups plus admin links. */
export const taqreebNavItems: PopsNavItem[] = [
  { type: "link", path: "taqreeb/dashboard", label: "Hall dashboard" },
  { type: "link", path: "taqreeb/bookings", label: "Bookings" },
  { type: "link", path: "taqreeb/calendar", label: "Calendar" },
  { type: "link", path: "taqreeb/pos", label: "Hall POS" },
  { type: "link", path: "taqreeb/kitchen", label: "Kitchen" },
  { type: "link", path: "taqreeb/customers", label: "Customers" },
  { type: "link", path: "taqreeb/finance", label: "Finance" },
  { type: "link", path: "taqreeb/hr", label: "HR & staff" },
  { type: "link", path: "taqreeb/reports", label: "Reports" },
  { type: "link", path: "taqreeb/ai", label: "AI assistant" },
  { type: "link", path: "printer", label: "Print & printers" },
  { type: "link", path: "taqreeb/settings", label: "Settings & alerts" },
  { type: "link", path: "auth", label: "Users & roles" },
];