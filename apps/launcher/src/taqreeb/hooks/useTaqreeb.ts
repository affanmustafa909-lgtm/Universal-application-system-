import { useQueryClient } from "@tanstack/react-query";
import { usePopsStore } from "../../stores/popsStore";
import { useSessionStore } from "../../stores/sessionStore";

export function useTaqreebAccess() {
  const branch = usePopsStore((s) => s.branch);
  const claims = useSessionStore((s) => s.claims);
  const perms = claims?.permissions ?? [];
  const canManage =
    perms.includes("*") || perms.includes("taqreeb.manage") || perms.includes("taqreeb.finance");
  return { branch, branchId: branch?.id ?? null, canManage };
}

export function useInvalidateTaqreeb() {
  const queryClient = useQueryClient();
  return (extraKeys?: string[]) => {
    void queryClient.invalidateQueries({ queryKey: ["taqreeb"] });
    if (extraKeys?.length) {
      for (const key of extraKeys) {
        void queryClient.invalidateQueries({ queryKey: ["taqreeb", key] });
      }
    }
  };
}