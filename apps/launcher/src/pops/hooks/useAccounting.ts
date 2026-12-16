import { useQueryClient } from "@tanstack/react-query";
import { useSessionStore } from "../../stores/sessionStore";
import { usePopsStore } from "../../stores/popsStore";
import { fieldInputClass } from "../lib/themeClasses";
import { formatMoney } from "../lib/currencySettings";

export function useAccountingAccess() {
  const branch = usePopsStore((s) => s.branch);
  const claims = useSessionStore((s) => s.claims);
  const permissions = claims?.permissions ?? [];
  const canManage =
    permissions.includes("*") || permissions.includes("pops.accounting.manage");
  const canOperateDrawer =
    permissions.includes("*") ||
    permissions.includes("pops.closing.report") ||
    permissions.includes("pops.accounting.manage");

  return { branch, canManage, canOperateDrawer };
}

export function useInvalidateAccounting() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["accounting"] });
    void queryClient.invalidateQueries({ queryKey: ["operations", "dashboard"] });
  };
}

/** Formats with the active branch currency from Settings → POS & tax. */
export function formatPkr(amount: number): string {
  const branchCode = usePopsStore.getState().branch?.code;
  return formatMoney(amount, { branchCode });
}

export const accountingInputClass = fieldInputClass;
