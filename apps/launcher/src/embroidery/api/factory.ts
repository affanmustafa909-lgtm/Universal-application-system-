import { authFetch } from "../../lib/authFetch";

async function parseError(res: Response, fallback: string): Promise<never> {
  let msg = fallback;
  try {
    const j = (await res.json()) as { message?: string | string[] };
    if (typeof j.message === "string") msg = j.message;
    else if (Array.isArray(j.message)) msg = j.message.join(", ");
  } catch {
    // ignore
  }
  throw new Error(msg);
}

function qs(branchId?: string | null, extra?: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  if (branchId) params.set("branchId", branchId);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v) params.set(k, v);
    }
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

async function getJson(path: string, fallback: string): Promise<unknown> {
  const res = await authFetch(path);
  if (!res.ok) await parseError(res, fallback);
  return res.json();
}

async function postJson(path: string, body: unknown, fallback: string): Promise<unknown> {
  const res = await authFetch(path, { method: "POST", body: JSON.stringify(body) });
  if (!res.ok) await parseError(res, fallback);
  return res.json();
}

export async function fetchFactoryParties(branchId?: string | null, kind?: string) {
  return (await getJson(
    `/v1/factory/parties${qs(branchId, { kind })}`,
    "Failed to load parties",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryParty(body: Record<string, unknown>) {
  return postJson("/v1/factory/parties", body, "Failed to create party");
}

export async function fetchFactoryItems(branchId?: string | null) {
  return (await getJson(`/v1/factory/items${qs(branchId)}`, "Failed to load items")) as Array<
    Record<string, unknown>
  >;
}
export async function createFactoryItem(body: Record<string, unknown>) {
  return postJson("/v1/factory/items", body, "Failed to create item");
}
export async function postFactoryStockTxn(body: Record<string, unknown>) {
  return postJson("/v1/factory/stock", body, "Failed to post stock");
}

export async function fetchFactoryInward(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/inward-challans${qs(branchId)}`,
    "Failed to load inward CN",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryInward(body: Record<string, unknown>) {
  return postJson("/v1/factory/inward-challans", body, "Failed to create inward CN");
}

export async function fetchFactoryOutward(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/outward-challans${qs(branchId)}`,
    "Failed to load outward CN",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryOutward(body: Record<string, unknown>) {
  return postJson("/v1/factory/outward-challans", body, "Failed to create outward CN");
}

export async function fetchFactoryOperators(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/operators${qs(branchId)}`,
    "Failed to load operators",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryOperator(body: Record<string, unknown>) {
  return postJson("/v1/factory/operators", body, "Failed to create operator");
}

export async function fetchFactoryDailySheets(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/daily-sheets${qs(branchId)}`,
    "Failed to load daily sheets",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryDailySheet(body: Record<string, unknown>) {
  return postJson("/v1/factory/daily-sheets", body, "Failed to save daily sheet");
}

export async function fetchFactoryJobBills(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/job-bills${qs(branchId)}`,
    "Failed to load job bills",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryJobBill(body: Record<string, unknown>) {
  return postJson("/v1/factory/job-bills", body, "Failed to create job bill");
}

export async function fetchFactoryLedger(branchId?: string | null, accountKind?: string) {
  return (await getJson(
    `/v1/factory/ledger${qs(branchId, { accountKind })}`,
    "Failed to load ledger",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryLedgerEntry(body: Record<string, unknown>) {
  return postJson("/v1/factory/ledger", body, "Failed to post ledger");
}

export async function fetchFactoryAdvances(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/advances${qs(branchId)}`,
    "Failed to load advances",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryAdvance(body: Record<string, unknown>) {
  return postJson("/v1/factory/advances", body, "Failed to create advance");
}

export async function fetchFactoryMis(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/mis/summary${qs(branchId)}`,
    "Failed to load MIS",
  )) as Record<string, unknown>;
}

export async function fetchFactoryPrinters(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/printers${qs(branchId)}`,
    "Failed to load printers",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryPrinter(body: Record<string, unknown>) {
  return postJson("/v1/factory/printers", body, "Failed to create printer");
}

export async function fetchFactoryPrintJobs(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/print-jobs${qs(branchId)}`,
    "Failed to load print jobs",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryPrintJob(body: Record<string, unknown>) {
  return postJson("/v1/factory/print-jobs", body, "Failed to create print job");
}

export async function fetchFactoryPacking(branchId?: string | null) {
  return (await getJson(
    `/v1/factory/packing${qs(branchId)}`,
    "Failed to load packing",
  )) as Array<Record<string, unknown>>;
}
export async function createFactoryPacking(body: Record<string, unknown>) {
  return postJson("/v1/factory/packing", body, "Failed to create packing");
}

export async function analyzeDesignWithAi(body: Record<string, unknown>) {
  return (await postJson(
    "/v1/factory/designs/ai-analyze",
    body,
    "Failed to analyze design",
  )) as { analysis: Record<string, unknown>; message: string };
}

export async function fetchFactoryExtra(kind: string, branchId?: string | null) {
  return (await getJson(
    `/v1/factory/extra/${encodeURIComponent(kind)}${qs(branchId)}`,
    `Failed to load ${kind}`,
  )) as Array<Record<string, unknown>>;
}

export async function createFactoryExtra(
  kind: string,
  body: { branchId?: string | null; payload: Record<string, unknown> },
) {
  return postJson(
    `/v1/factory/extra/${encodeURIComponent(kind)}`,
    body,
    `Failed to create ${kind}`,
  );
}
