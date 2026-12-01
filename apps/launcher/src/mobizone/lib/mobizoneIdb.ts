/**
 * Durable Mobizone ledger store (IndexedDB).
 * localStorage is only a small sync bootstrap / legacy migrate source —
 * never deleted by quota reclaim for Mobizone keys.
 */

const DB_NAME = "zivra-mobizone-v1";
const STORE = "ledgers";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "branchCode" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
  });
}

function normalizeBranchCode(branchCode: string): string {
  return (branchCode || "MAIN").trim().toUpperCase() || "MAIN";
}

export async function idbGetMobizoneJson(branchCode: string): Promise<string | null> {
  const code = normalizeBranchCode(branchCode);
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const store = tx.objectStore(STORE);
      const req = store.get(code);
      req.onsuccess = () => {
        const row = req.result as { branchCode: string; json: string } | undefined;
        if (row?.json) {
          resolve(row.json);
          return;
        }
        // Legacy keys before uppercase normalize.
        if (branchCode && branchCode !== code) {
          const legacy = store.get(branchCode);
          legacy.onsuccess = () => {
            const legacyRow = legacy.result as { branchCode: string; json: string } | undefined;
            resolve(legacyRow?.json ?? null);
          };
          legacy.onerror = () => resolve(null);
          return;
        }
        resolve(null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function idbPutMobizoneJson(branchCode: string, json: string): Promise<void> {
  const code = normalizeBranchCode(branchCode);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put({
      branchCode: code,
      json,
      updatedAt: new Date().toISOString(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
