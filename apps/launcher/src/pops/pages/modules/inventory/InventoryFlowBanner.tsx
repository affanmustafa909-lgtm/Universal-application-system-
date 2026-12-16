const STEPS = [
  "Supplier",
  "Purchase Order",
  "Goods Receiving",
  "Inventory Stock",
  "Kitchen Consumption",
  "Recipe Deduction",
  "Sales (POS)",
  "Inventory Update",
] as const;

type Props = {
  /** Highlight the current step in the flow (defaults to Purchase Order on PO page). */
  activeStep?: (typeof STEPS)[number];
};

export function InventoryFlowBanner({ activeStep = "Purchase Order" }: Props): JSX.Element {
  const activeIndex = STEPS.indexOf(activeStep);

  return (
    <div className="rounded-xl border border-[color:var(--brand)]/25 bg-[color:var(--brand)]/8 px-4 py-3 dark:border-indigo-500/25 dark:bg-indigo-500/10">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-[color:var(--brand-dark)] dark:text-indigo-300/90">
        AI · Integrated inventory flow
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {STEPS.map((step, i) => {
          const isActive = i === activeIndex;
          const isPast = i < activeIndex;
          return (
            <span key={step} className="flex items-center gap-1.5">
              <span
                className={[
                  "rounded-full px-2.5 py-1 text-[11px] font-medium transition",
                  isActive
                    ? "bg-[var(--brand)] text-[color:var(--brand-fg,var(--ink))] shadow-sm dark:bg-indigo-600 dark:text-white"
                    : isPast
                      ? "bg-[color:var(--brand)]/15 text-[color:var(--brand-dark)] dark:bg-indigo-950/50 dark:text-indigo-300"
                      : "bg-[var(--brand-cream)] text-[color:var(--muted)] dark:bg-slate-800 dark:text-slate-400",
                ].join(" ")}
              >
                {step}
              </span>
              {i < STEPS.length - 1 ? (
                <span className="text-[color:var(--muted)] dark:text-slate-600" aria-hidden>
                  →
                </span>
              ) : null}
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-[color:var(--muted)] dark:text-slate-400">
        Supplier → PO → GRN → stock → kitchen & recipes → POS sales → live inventory update, with Azra AI
        on demand and waste.
      </p>
    </div>
  );
}
