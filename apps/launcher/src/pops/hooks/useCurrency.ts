import { useEffect, useState } from "react";
import { usePopsStore } from "../../stores/popsStore";
import {
  CURRENCY_CHANGED_EVENT,
  currencySymbol,
  formatMoney,
  loadCurrencyCode,
  type CurrencyCode,
  type FormatMoneyOptions,
} from "../lib/currencySettings";

/** Live branch currency — re-renders when Settings change it. */
export function useCurrency(): {
  code: CurrencyCode;
  symbol: string;
  format: (amount: number, opts?: Omit<FormatMoneyOptions, "branchCode" | "code">) => string;
} {
  const branchCode = usePopsStore((s) => s.branch?.code);
  const [code, setCode] = useState<CurrencyCode>(() => loadCurrencyCode(branchCode));

  useEffect(() => {
    setCode(loadCurrencyCode(branchCode));
    function onChanged(event: Event): void {
      const detail = (event as CustomEvent<{ branchCode?: string; code?: CurrencyCode }>).detail;
      if (detail?.branchCode && branchCode && detail.branchCode !== branchCode) return;
      setCode(detail?.code ?? loadCurrencyCode(branchCode));
    }
    window.addEventListener(CURRENCY_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(CURRENCY_CHANGED_EVENT, onChanged);
  }, [branchCode]);

  return {
    code,
    symbol: currencySymbol(branchCode, code),
    format: (amount, opts) => formatMoney(amount, { ...opts, code, branchCode }),
  };
}
