import {
  embroideryCustomerOrderSchema,
  embroideryDeliverySchema,
  embroideryDesignSchema,
  embroideryJobCostingSchema,
  embroideryJobSchema,
  embroideryMachineSchema,
  embroideryMaterialIssueSchema,
  embroideryPieceRateEntrySchema,
  embroideryProductionBoardSchema,
  embroideryProductionLogSchema,
  embroideryQcRecordSchema,
  type CreateEmbroideryCustomerOrder,
  type CreateEmbroideryDelivery,
  type CreateEmbroideryDesign,
  type CreateEmbroideryJob,
  type CreateEmbroideryMachine,
  type CreateEmbroideryMaterialIssue,
  type CreateEmbroideryPieceRateEntry,
  type CreateEmbroideryProductionLog,
  type CreateEmbroideryQcRecord,
  type EmbroideryCustomerOrder,
  type EmbroideryDelivery,
  type EmbroideryDesign,
  type EmbroideryJob,
  type EmbroideryJobCosting,
  type EmbroideryMachine,
  type EmbroideryMaterialIssue,
  type EmbroideryPieceRateEntry,
  type EmbroideryProductionBoard,
  type EmbroideryProductionLog,
  type EmbroideryQcRecord,
  type UpdateEmbroideryJob,
} from "@platform/contracts";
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

function parseFlexibleArray<T>(schema: { parse: (v: unknown) => T }, json: unknown): T[] {
  if (!Array.isArray(json)) return [];
  return json.map((row) => {
    try {
      return schema.parse(row);
    } catch {
      return row as T;
    }
  });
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

async function patchJson(path: string, body: unknown, fallback: string): Promise<unknown> {
  const res = await authFetch(path, { method: "PATCH", body: JSON.stringify(body) });
  if (!res.ok) await parseError(res, fallback);
  return res.json();
}

export type EmbroideryReportsSummary = {
  jobCount: number;
  openJobCount: number;
  machineCount: number;
  runningMachines: number;
  totalPieces: number;
  completedPieces: number;
  pieceRateTotalPkr: number;
  byStage: { stage: string; count: number }[];
};

export async function fetchEmbroideryDesigns(branchId?: string | null): Promise<EmbroideryDesign[]> {
  return parseFlexibleArray(
    embroideryDesignSchema,
    await getJson(`/v1/embroidery/designs${qs(branchId)}`, "Failed to load designs"),
  );
}

export async function createEmbroideryDesign(body: CreateEmbroideryDesign): Promise<EmbroideryDesign> {
  const json = await postJson("/v1/embroidery/designs", body, "Failed to create design");
  try {
    return embroideryDesignSchema.parse(json);
  } catch {
    return json as EmbroideryDesign;
  }
}

export async function fetchEmbroideryDesignFile(
  id: string,
): Promise<{ id: string; fileName: string | null; fileMimeType: string | null; fileContentBase64: string }> {
  return (await getJson(`/v1/embroidery/designs/${id}/file`, "Failed to load design file")) as {
    id: string;
    fileName: string | null;
    fileMimeType: string | null;
    fileContentBase64: string;
  };
}

export function downloadDesignFileBlob(
  fileName: string | null,
  fileMimeType: string | null,
  fileContentBase64: string,
): void {
  const clean = fileContentBase64.replace(/\s/g, "");
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: fileMimeType || "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || "design.dst";
  a.click();
  URL.revokeObjectURL(url);
}

export async function fetchEmbroideryMachines(branchId?: string | null): Promise<EmbroideryMachine[]> {
  return parseFlexibleArray(
    embroideryMachineSchema,
    await getJson(`/v1/embroidery/machines${qs(branchId)}`, "Failed to load machines"),
  );
}

export async function createEmbroideryMachine(body: CreateEmbroideryMachine): Promise<EmbroideryMachine> {
  const json = await postJson("/v1/embroidery/machines", body, "Failed to create machine");
  try {
    return embroideryMachineSchema.parse(json);
  } catch {
    return json as EmbroideryMachine;
  }
}

export async function fetchEmbroideryOrders(
  branchId?: string | null,
  status?: string,
): Promise<EmbroideryCustomerOrder[]> {
  return parseFlexibleArray(
    embroideryCustomerOrderSchema,
    await getJson(`/v1/embroidery/orders${qs(branchId, { status })}`, "Failed to load orders"),
  );
}

export async function createEmbroideryOrder(
  body: CreateEmbroideryCustomerOrder,
): Promise<EmbroideryCustomerOrder> {
  const json = await postJson("/v1/embroidery/orders", body, "Failed to create order");
  try {
    return embroideryCustomerOrderSchema.parse(json);
  } catch {
    return json as EmbroideryCustomerOrder;
  }
}

export async function fetchEmbroideryJobs(
  branchId?: string | null,
  stage?: string,
): Promise<EmbroideryJob[]> {
  return parseFlexibleArray(
    embroideryJobSchema,
    await getJson(`/v1/embroidery/jobs${qs(branchId, { stage })}`, "Failed to load jobs"),
  );
}

export async function createEmbroideryJob(body: CreateEmbroideryJob): Promise<EmbroideryJob> {
  const json = await postJson("/v1/embroidery/jobs", body, "Failed to create job");
  try {
    return embroideryJobSchema.parse(json);
  } catch {
    return json as EmbroideryJob;
  }
}

export async function updateEmbroideryJob(
  id: string,
  body: UpdateEmbroideryJob,
): Promise<EmbroideryJob> {
  const json = await patchJson(`/v1/embroidery/jobs/${id}`, body, "Failed to update job");
  try {
    return embroideryJobSchema.parse(json);
  } catch {
    return json as EmbroideryJob;
  }
}

export async function fetchEmbroideryJobCosting(jobId: string): Promise<EmbroideryJobCosting> {
  const json = await getJson(`/v1/embroidery/jobs/${jobId}/costing`, "Failed to load job costing");
  try {
    return embroideryJobCostingSchema.parse(json);
  } catch {
    return json as EmbroideryJobCosting;
  }
}

export async function fetchEmbroideryProductionBoard(
  branchId?: string | null,
): Promise<EmbroideryProductionBoard> {
  const json = await getJson(
    `/v1/embroidery/production-board${qs(branchId)}`,
    "Failed to load production board",
  );
  try {
    return embroideryProductionBoardSchema.parse(json);
  } catch {
    return json as EmbroideryProductionBoard;
  }
}

export async function fetchEmbroideryProductionLogs(opts?: {
  jobId?: string;
  machineId?: string;
}): Promise<EmbroideryProductionLog[]> {
  return parseFlexibleArray(
    embroideryProductionLogSchema,
    await getJson(
      `/v1/embroidery/production-logs${qs(undefined, {
        jobId: opts?.jobId,
        machineId: opts?.machineId,
      })}`,
      "Failed to load production logs",
    ),
  );
}

export async function createEmbroideryProductionLog(
  body: CreateEmbroideryProductionLog,
): Promise<EmbroideryProductionLog> {
  const json = await postJson("/v1/embroidery/production-logs", body, "Failed to log production");
  try {
    return embroideryProductionLogSchema.parse(json);
  } catch {
    return json as EmbroideryProductionLog;
  }
}

export async function fetchEmbroideryMaterials(jobId?: string): Promise<EmbroideryMaterialIssue[]> {
  return parseFlexibleArray(
    embroideryMaterialIssueSchema,
    await getJson(`/v1/embroidery/materials${qs(undefined, { jobId })}`, "Failed to load materials"),
  );
}

export async function createEmbroideryMaterial(
  body: CreateEmbroideryMaterialIssue,
): Promise<EmbroideryMaterialIssue> {
  const json = await postJson("/v1/embroidery/materials", body, "Failed to issue material");
  try {
    return embroideryMaterialIssueSchema.parse(json);
  } catch {
    return json as EmbroideryMaterialIssue;
  }
}

export async function fetchEmbroideryQc(jobId?: string): Promise<EmbroideryQcRecord[]> {
  return parseFlexibleArray(
    embroideryQcRecordSchema,
    await getJson(`/v1/embroidery/qc${qs(undefined, { jobId })}`, "Failed to load QC records"),
  );
}

export async function createEmbroideryQc(body: CreateEmbroideryQcRecord): Promise<EmbroideryQcRecord> {
  const json = await postJson("/v1/embroidery/qc", body, "Failed to create QC record");
  try {
    return embroideryQcRecordSchema.parse(json);
  } catch {
    return json as EmbroideryQcRecord;
  }
}

export async function fetchEmbroideryDeliveries(jobId?: string): Promise<EmbroideryDelivery[]> {
  return parseFlexibleArray(
    embroideryDeliverySchema,
    await getJson(`/v1/embroidery/deliveries${qs(undefined, { jobId })}`, "Failed to load deliveries"),
  );
}

export async function createEmbroideryDelivery(
  body: CreateEmbroideryDelivery,
): Promise<EmbroideryDelivery> {
  const json = await postJson("/v1/embroidery/deliveries", body, "Failed to create delivery");
  try {
    return embroideryDeliverySchema.parse(json);
  } catch {
    return json as EmbroideryDelivery;
  }
}

export async function fetchEmbroideryPieceRates(jobId?: string): Promise<EmbroideryPieceRateEntry[]> {
  return parseFlexibleArray(
    embroideryPieceRateEntrySchema,
    await getJson(`/v1/embroidery/piece-rates${qs(undefined, { jobId })}`, "Failed to load piece rates"),
  );
}

export async function createEmbroideryPieceRate(
  body: CreateEmbroideryPieceRateEntry,
): Promise<EmbroideryPieceRateEntry> {
  const json = await postJson("/v1/embroidery/piece-rates", body, "Failed to create piece-rate entry");
  try {
    return embroideryPieceRateEntrySchema.parse(json);
  } catch {
    return json as EmbroideryPieceRateEntry;
  }
}

export async function fetchEmbroideryReportsSummary(
  branchId?: string | null,
): Promise<EmbroideryReportsSummary> {
  return (await getJson(
    `/v1/embroidery/reports/summary${qs(branchId)}`,
    "Failed to load reports",
  )) as EmbroideryReportsSummary;
}
