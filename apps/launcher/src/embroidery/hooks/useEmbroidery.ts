import { useQueryClient } from "@tanstack/react-query";
import { usePopsStore } from "../../stores/popsStore";
import { useSessionStore } from "../../stores/sessionStore";

export function useEmbroideryAccess() {
  const branch = usePopsStore((s) => s.branch);
  const claims = useSessionStore((s) => s.claims);
  const perms = claims?.permissions ?? [];
  const canManage =
    perms.includes("*") ||
    perms.includes("embroidery.manage") ||
    perms.includes("embroidery.production");
  return { branch, branchId: branch?.id ?? null, canManage };
}

export function useInvalidateEmbroidery() {
  const queryClient = useQueryClient();
  return (extraKeys?: string[]) => {
    void queryClient.invalidateQueries({ queryKey: ["embroidery"] });
    if (extraKeys?.length) {
      for (const key of extraKeys) {
        void queryClient.invalidateQueries({ queryKey: ["embroidery", key] });
      }
    }
  };
}
