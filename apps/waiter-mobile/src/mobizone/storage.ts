/**
 * Prefer AsyncStorage when the native module is linked. Fall back to memory so a
 * missing native dep never black-screens the whole APK at import/route load.
 */
type Kv = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

const memory = new Map<string, string>();
let hydrated = false;
let kv: Kv | null = null;
let kvResolved = false;

function resolveKv(): Kv {
  if (kvResolved) {
    return (
      kv ?? {
        getItem: async (key) => memory.get(key) ?? null,
        setItem: async (key, value) => {
          memory.set(key, value);
        },
        removeItem: async (key) => {
          memory.delete(key);
        },
      }
    );
  }
  kvResolved = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("@react-native-async-storage/async-storage") as {
      default?: Kv;
    } & Kv;
    const candidate = mod.default ?? mod;
    if (candidate && typeof candidate.getItem === "function") {
      kv = candidate;
      return candidate;
    }
  } catch (err) {
    console.warn("[mzStorage] AsyncStorage unavailable — memory only", err);
  }
  kv = {
    getItem: async (key) => memory.get(key) ?? null,
    setItem: async (key, value) => {
      memory.set(key, value);
    },
    removeItem: async (key) => {
      memory.delete(key);
    },
  };
  return kv;
}

export function mzStorageGet(key: string): string | null {
  return memory.has(key) ? (memory.get(key) as string) : null;
}

export function mzStorageSet(key: string, value: string): void {
  memory.set(key, value);
  void resolveKv()
    .setItem(key, value)
    .catch(() => undefined);
}

export function mzStorageRemove(key: string): void {
  memory.delete(key);
  void resolveKv()
    .removeItem(key)
    .catch(() => undefined);
}

export async function hydrateMobizoneStorage(branchCode: string): Promise<void> {
  const store = resolveKv();
  const keys = [
    `mobizone-db-v2:${branchCode}`,
    `mobizone-db-v1:${branchCode}`,
    `mobizone-db-meta-v1:${branchCode || "MAIN"}`,
    `mobizone-receipt-settings-v1:${branchCode || "MAIN"}`,
  ];
  for (const key of keys) {
    try {
      // Never clobber in-memory writes that raced ahead of AsyncStorage hydrate.
      if (memory.has(key)) continue;
      const raw = await store.getItem(key);
      if (raw && !memory.has(key)) memory.set(key, raw);
    } catch {
      /* ignore */
    }
  }
  hydrated = true;
}

export function isMobizoneStorageHydrated(): boolean {
  return hydrated;
}
