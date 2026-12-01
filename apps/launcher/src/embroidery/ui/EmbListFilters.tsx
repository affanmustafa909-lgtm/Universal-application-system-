import type { ReactNode } from "react";
import { EmbField, EmbInput, EmbSelect } from "./EmbUi";

export type EmbFilterOption = { value: string; label: string };

/** Shared search + filter bar for factory list pages. */
export function EmbListFilters({
  search,
  onSearchChange,
  searchPlaceholder = "Search…",
  status,
  onStatusChange,
  statusOptions,
  dateFrom,
  dateTo,
  onDateFromChange,
  onDateToChange,
  extra,
}: {
  search: string;
  onSearchChange: (v: string) => void;
  searchPlaceholder?: string;
  status?: string;
  onStatusChange?: (v: string) => void;
  statusOptions?: EmbFilterOption[];
  dateFrom?: string;
  dateTo?: string;
  onDateFromChange?: (v: string) => void;
  onDateToChange?: (v: string) => void;
  extra?: ReactNode;
}): JSX.Element {
  return (
    <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <EmbField label="Search">
        <EmbInput
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
        />
      </EmbField>
      {statusOptions && onStatusChange ? (
        <EmbField label="Status / filter">
          <EmbSelect value={status ?? ""} onChange={(e) => onStatusChange(e.target.value)}>
            <option value="">All</option>
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </EmbSelect>
        </EmbField>
      ) : null}
      {onDateFromChange ? (
        <EmbField label="From date">
          <EmbInput type="date" value={dateFrom ?? ""} onChange={(e) => onDateFromChange(e.target.value)} />
        </EmbField>
      ) : null}
      {onDateToChange ? (
        <EmbField label="To date">
          <EmbInput type="date" value={dateTo ?? ""} onChange={(e) => onDateToChange(e.target.value)} />
        </EmbField>
      ) : null}
      {extra}
    </div>
  );
}

export function filterBySearch<T extends Record<string, unknown>>(
  rows: T[],
  search: string,
  keys: string[],
): T[] {
  const q = search.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) =>
    keys.some((k) => String(r[k] ?? "").toLowerCase().includes(q)),
  );
}

export function filterByStatus<T extends Record<string, unknown>>(
  rows: T[],
  status: string,
  key = "status",
): T[] {
  if (!status) return rows;
  return rows.filter((r) => String(r[key] ?? "") === status);
}

export function filterByDateRange<T extends Record<string, unknown>>(
  rows: T[],
  dateKey: string,
  from?: string,
  to?: string,
): T[] {
  return rows.filter((r) => {
    const d = String(r[dateKey] ?? "").slice(0, 10);
    if (!d) return true;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  });
}
