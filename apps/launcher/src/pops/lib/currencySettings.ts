/** Branch currency for POS, dashboard, receipts, and accounting UI. */

export type CurrencyCode = "PKR" | "AED" | "USD" | "SAR" | "GBP" | "EUR" | "INR" | "OMR" | "QAR" | "KWD";

export type CurrencyOption = {
  code: CurrencyCode;
  name: string;
  /** Short prefix shown before amounts (e.g. Rs, AED, $). */
  symbol: string;
  locale: string;
};

export const CURRENCY_OPTIONS: readonly CurrencyOption[] = [
  { code: "PKR", name: "Pakistani Rupee", symbol: "Rs", locale: "en-PK" },
  { code: "AED", name: "UAE Dirham", symbol: "AED", locale: "en-AE" },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR", locale: "en-SA" },
  { code: "OMR", name: "Omani Rial", symbol: "OMR", locale: "en-OM" },
  { code: "QAR", name: "Qatari Riyal", symbol: "QAR", locale: "en-QA" },
  { code: "KWD", name: "Kuwaiti Dinar", symbol: "KWD", locale: "en-KW" },
  { code: "USD", name: "US Dollar", symbol: "$", locale: "en-US" },
  { code: "EUR", name: "Euro", symbol: "€", locale: "en-IE" },
  { code: "GBP", name: "British Pound", symbol: "£", locale: "en-GB" },
  { code: "INR", name: "Indian Rupee", symbol: "₹", locale: "en-IN" },
] as const;

export const DEFAULT_CURRENCY_CODE: CurrencyCode = "PKR";

export const CURRENCY_CHANGED_EVENT = "pops-currency-changed";

const STORAGE_KEY = "pops-currency-v1";

const byCode = new Map(CURRENCY_OPTIONS.map((c) => [c.code, c]));

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && byCode.has(value as CurrencyCode);
}

export function getCurrencyOption(code: CurrencyCode | string | null | undefined): CurrencyOption {
  if (code && byCode.has(code as CurrencyCode)) return byCode.get(code as CurrencyCode)!;
  return byCode.get(DEFAULT_CURRENCY_CODE)!;
}

export function loadCurrencyCode(branchCode: string | undefined): CurrencyCode {
  if (!branchCode) return DEFAULT_CURRENCY_CODE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CURRENCY_CODE;
    const parsed = JSON.parse(raw) as Record<string, string>;
    const code = parsed[branchCode];
    return isCurrencyCode(code) ? code : DEFAULT_CURRENCY_CODE;
  } catch {
    return DEFAULT_CURRENCY_CODE;
  }
}

export function saveCurrencyCode(branchCode: string, code: CurrencyCode): void {
  const next = isCurrencyCode(code) ? code : DEFAULT_CURRENCY_CODE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    parsed[branchCode] = next;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    window.dispatchEvent(
      new CustomEvent(CURRENCY_CHANGED_EVENT, { detail: { branchCode, code: next } }),
    );
  } catch {
    // ignore storage errors
  }
}

export type FormatMoneyOptions = {
  /** Compact thermal style: no thousands separators. */
  compact?: boolean;
  /** When false, return digits only (thermal default). */
  showSymbol?: boolean;
  branchCode?: string | null;
  code?: CurrencyCode | string | null;
};

/** Format an amount with the branch currency (or an explicit code). */
export function formatMoney(amount: number, opts: FormatMoneyOptions = {}): string {
  const currency = getCurrencyOption(opts.code ?? loadCurrencyCode(opts.branchCode ?? undefined));
  const n = Number.isFinite(amount) ? amount : 0;
  const digits = opts.compact
    ? `${Math.round(n).toLocaleString(currency.locale).replace(/,/g, "")}`
    : n.toLocaleString(currency.locale);
  if (opts.showSymbol === false) return digits;
  // Symbols that sit flush against digits ($, €, £, ₹)
  if (currency.symbol.length === 1 && !/^[A-Z]/i.test(currency.symbol)) {
    return opts.compact ? `${currency.symbol}${digits}` : `${currency.symbol}${digits}`;
  }
  return opts.compact ? `${currency.symbol}${digits}` : `${currency.symbol} ${digits}`;
}

/** Currency symbol only (for labels like "Disc AED"). */
export function currencySymbol(branchCode?: string | null, code?: CurrencyCode | string | null): string {
  return getCurrencyOption(code ?? loadCurrencyCode(branchCode ?? undefined)).symbol;
}

/** Compact chart/dashboard amounts (k / M; lakh "L" for PKR & INR). */
export function formatMoneyShort(amount: number, opts: FormatMoneyOptions = {}): string {
  const currency = getCurrencyOption(opts.code ?? loadCurrencyCode(opts.branchCode ?? undefined));
  const n = Number.isFinite(amount) ? amount : 0;
  const sym = currency.symbol;
  const useLakh = currency.code === "PKR" || currency.code === "INR";
  const prefix = sym.length === 1 && !/^[A-Z]/i.test(sym) ? sym : `${sym} `;
  if (useLakh && n >= 100_000) return `${prefix}${(n / 100_000).toFixed(1)}L`;
  if (n >= 1_000_000) return `${prefix}${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${prefix}${(n / 1_000).toFixed(1)}k`;
  return formatMoney(n, { ...opts, code: currency.code });
}
