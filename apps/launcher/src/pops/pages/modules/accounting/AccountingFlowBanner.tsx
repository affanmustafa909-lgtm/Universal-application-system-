import { Link } from "react-router-dom";
import { mutedClass } from "../../../lib/themeClasses";

const FLOW = [
  { label: "POS Sale", path: "/pops/pos" },
  { label: "Inventory", path: "/pops/inventory" },
  { label: "Accounting", path: "/pops/accounting" },
  { label: "Reports", path: "/pops/accounting/reports" },
];

export function AccountingFlowBanner(): JSX.Element {
  return (
    <div className="rounded-xl border border-[color:var(--brand)]/25 bg-[color:var(--brand)]/8 px-4 py-3 dark:border-emerald-500/25 dark:bg-emerald-500/10">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-[color:var(--brand-dark)] dark:text-emerald-300/90">
        AI · Integrated finance flow
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1 text-sm font-medium text-[color:var(--ink)] dark:text-slate-200">
        {FLOW.map((step, i) => (
          <span key={step.path} className="flex items-center gap-1">
            {i > 0 ? <span className={`font-normal ${mutedClass}`}>→</span> : null}
            <Link
              to={step.path}
              className="rounded-md px-2 py-0.5 transition hover:bg-[color:var(--brand)]/15 hover:text-[color:var(--brand-dark)] dark:hover:bg-emerald-500/15 dark:hover:text-emerald-200"
            >
              {step.label}
            </Link>
          </span>
        ))}
      </div>
      <p className={`mt-1.5 text-xs ${mutedClass}`}>
        POS sales, inventory purchases, and payroll automatically post journal entries into this dashboard.
      </p>
    </div>
  );
}
