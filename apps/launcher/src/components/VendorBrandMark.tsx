import { SOFTWARE_VENDOR_NAME } from "../lib/productBrand";

type Props = {
  className?: string;
  /** Tighter type for headers / POS chrome. */
  compact?: boolean;
};

/**
 * Vendor mark — Azra OS product branding for shells / POS chrome.
 */
export function VendorBrandMark({ className = "", compact = false }: Props): JSX.Element {
  return (
    <div
      className={`select-none leading-tight ${className}`}
      title={SOFTWARE_VENDOR_NAME}
    >
      <p
        className={
          compact
            ? "text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#153024] dark:text-[#C8A45D] [.pops-force-dark_&]:text-[#C8A45D]"
            : "text-[13px] font-extrabold uppercase tracking-[0.16em] text-[#153024] dark:text-[#C8A45D] [.pops-force-dark_&]:text-[#C8A45D]"
        }
      >
        {SOFTWARE_VENDOR_NAME}
      </p>
    </div>
  );
}
