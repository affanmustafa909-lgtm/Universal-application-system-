import { useEffect, useState } from "react";
import { useSystemStore } from "../stores/systemStore";

/** True once the persisted business-system selection has finished hydrating. */
export function useSystemReady(): boolean {
  const [ready, setReady] = useState(() => useSystemStore.persist.hasHydrated());

  useEffect(() => {
    if (useSystemStore.persist.hasHydrated()) {
      setReady(true);
      return;
    }
    const unsub = useSystemStore.persist.onFinishHydration(() => setReady(true));
    // Avoid hanging forever if storage hydrate never fires (private mode / quota).
    const timeout = window.setTimeout(() => setReady(true), 1500);
    return () => {
      unsub();
      window.clearTimeout(timeout);
    };
  }, []);

  return ready;
}
