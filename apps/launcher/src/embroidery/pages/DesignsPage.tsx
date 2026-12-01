import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { CreateEmbroideryDesign } from "@platform/contracts";
import { fetchFactoryParties } from "../api/factory";
import {
  createEmbroideryDesign,
  downloadDesignFileBlob,
  fetchEmbroideryDesignFile,
  fetchEmbroideryDesigns,
} from "../api/embroidery";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterBySearch } from "../ui/EmbListFilters";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

async function readFileAsBase64(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

type WorkType = "flat" | "sequin" | "cording" | "mixed";

export function DesignsPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [stitchCount, setStitchCount] = useState("0");
  const [widthMm, setWidthMm] = useState("0");
  const [heightMm, setHeightMm] = useState("0");
  const [hoop, setHoop] = useState("");
  const [workType, setWorkType] = useState<WorkType>("flat");
  const [threadBrand, setThreadBrand] = useState("");
  const [ratePer1kPkr, setRatePer1kPkr] = useState("0");
  const [colorways, setColorways] = useState("");
  const [needleChartJson, setNeedleChartJson] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileContentBase64, setFileContentBase64] = useState<string | null>(null);
  const [fileMimeType, setFileMimeType] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");

  const partiesQuery = useQuery({
    queryKey: ["embroidery", "factory", "parties", branchId, "customer"],
    queryFn: () => fetchFactoryParties(branchId, "customer"),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "designs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryDesigns(branchId),
  });
  const parties = (partiesQuery.data ?? []) as Array<{ id: string; code: string; name: string }>;

  const createMutation = useMutation({
    mutationFn: () => {
      const body = {
        branchId: branchId!,
        code: code.trim(),
        name: name.trim(),
        customerId: customerId || null,
        stitchCount: Number(stitchCount) || 0,
        widthMm: Math.max(0, Number(widthMm) || 0),
        heightMm: Math.max(0, Number(heightMm) || 0),
        hoop: hoop.trim() || null,
        workType,
        threadBrand: threadBrand.trim() || null,
        ratePer1kPkr: Math.max(0, Math.round(Number(ratePer1kPkr) || 0)),
        colorways: colorways.trim() || null,
        needleChartJson: needleChartJson.trim() || null,
        fileName,
        fileContentBase64,
        fileMimeType,
        notes: notes.trim() || null,
      } as CreateEmbroideryDesign;
      return createEmbroideryDesign(body);
    },
    onSuccess: () => {
      invalidate(["designs"]);
      setCode("");
      setName("");
      setCustomerId("");
      setStitchCount("0");
      setWidthMm("0");
      setHeightMm("0");
      setHoop("");
      setThreadBrand("");
      setRatePer1kPkr("0");
      setColorways("");
      setNeedleChartJson("");
      setFileName(null);
      setFileContentBase64(null);
      setFileMimeType(null);
      setNotes("");
      setNotice("Design created");
    },
  });

  const designRows = listQuery.data ?? [];
  const filteredDesignRows = filterBySearch(
    designRows as Array<Record<string, unknown>>,
    listSearch,
    ["code", "name"],
  ) as typeof designRows;

  return (
    <EmbPageShell
      title="Designs"
      subtitle="Digitized embroidery designs — DST / EMB files, hoop, needle chart, and party linkage."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null) ??
        fileError
      }
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <EmbPanel title="New design">
        <EmbFormSections
          defaultOpenId="identity"
          sections={[
            {
              id: "identity",
              title: "Identity",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <EmbField label="Code *">
                    <EmbInput value={code} onChange={(e) => setCode(e.target.value)} placeholder="DST-001" />
                  </EmbField>
                  <EmbField label="Name *">
                    <EmbInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Logo left chest" />
                  </EmbField>
                  <EmbField label="Party (optional)">
                    <EmbSelect value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                      <option value="">—</option>
                      {parties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} · {p.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Work type">
                    <EmbSelect value={workType} onChange={(e) => setWorkType(e.target.value as WorkType)}>
                      <option value="flat">Flat</option>
                      <option value="sequin">Sequin</option>
                      <option value="cording">Cording</option>
                      <option value="mixed">Mixed</option>
                    </EmbSelect>
                  </EmbField>
                </div>
              ),
            },
            {
              id: "specs",
              title: "Specs & pricing",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <EmbField label="Stitch count">
                    <EmbInput type="number" min={0} value={stitchCount} onChange={(e) => setStitchCount(e.target.value)} />
                  </EmbField>
                  <EmbField label="Width (mm)">
                    <EmbInput type="number" min={0} value={widthMm} onChange={(e) => setWidthMm(e.target.value)} />
                  </EmbField>
                  <EmbField label="Height (mm)">
                    <EmbInput type="number" min={0} value={heightMm} onChange={(e) => setHeightMm(e.target.value)} />
                  </EmbField>
                  <EmbField label="Hoop">
                    <EmbInput value={hoop} onChange={(e) => setHoop(e.target.value)} placeholder="12 cm" />
                  </EmbField>
                  <EmbField label="Thread brand">
                    <EmbInput value={threadBrand} onChange={(e) => setThreadBrand(e.target.value)} />
                  </EmbField>
                  <EmbField label="Rate / 1k (PKR)">
                    <EmbInput type="number" min={0} value={ratePer1kPkr} onChange={(e) => setRatePer1kPkr(e.target.value)} />
                  </EmbField>
                  <EmbField label="Colorways">
                    <EmbInput value={colorways} onChange={(e) => setColorways(e.target.value)} placeholder="Navy / White" />
                  </EmbField>
                </div>
              ),
            },
            {
              id: "files",
              title: "Files & needle chart",
              children: (
                <div className="grid gap-3 sm:grid-cols-2">
                  <EmbField label="DST / EMB file">
                    <input
                      type="file"
                      accept=".dst,.emb,.pes,.jef,.exp,.xxx,.vp3,.ofm,.cnd,.png,.jpg,.jpeg,.pdf"
                      className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-sm file:text-white"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        setFileError(null);
                        if (!file) {
                          setFileName(null);
                          setFileContentBase64(null);
                          setFileMimeType(null);
                          return;
                        }
                        if (file.size > 1_800_000) {
                          setFileError("Design file must be under ~1.8 MB");
                          e.target.value = "";
                          return;
                        }
                        void readFileAsBase64(file)
                          .then((b64) => {
                            setFileName(file.name);
                            setFileContentBase64(b64);
                            setFileMimeType(file.type || "application/octet-stream");
                          })
                          .catch(() => setFileError("Could not read design file"));
                      }}
                    />
                    {fileName ? <p className="mt-1 text-xs text-slate-500">Selected: {fileName}</p> : null}
                  </EmbField>
                  <EmbField label="Needle chart (JSON)">
                    <EmbTextArea
                      value={needleChartJson}
                      onChange={(e) => setNeedleChartJson(e.target.value)}
                      rows={4}
                      placeholder='[{"needle":1,"colour":"Black"}]'
                    />
                  </EmbField>
                  <div className="sm:col-span-2">
                    <EmbField label="Notes">
                      <EmbTextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
                    </EmbField>
                  </div>
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton
            disabled={!branchId || !code.trim() || !name.trim() || createMutation.isPending}
            onClick={() => {
              setNotice(null);
              createMutation.mutate();
            }}
          >
            Create design
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Design library">
        <EmbListFilters search={listSearch} onSearchChange={setListSearch} searchPlaceholder="Code, name…" />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No designs yet"
          rowKey={(r) => r.id}
          rows={filteredDesignRows}
        columns={[
          { key: "code", header: "Code" },
          { key: "name", header: "Name" },
          { key: "stitchCount", header: "Stitches" },
          { key: "colorways", header: "Colorways", render: (r) => r.colorways ?? "—" },
          {
            key: "fileName",
            header: "File",
            render: (r) =>
              r.hasFile ? (
                <button
                  type="button"
                  className="text-teal-700 underline hover:text-teal-900"
                  onClick={() => {
                    void fetchEmbroideryDesignFile(r.id)
                      .then((f) => downloadDesignFileBlob(f.fileName, f.fileMimeType, f.fileContentBase64))
                      .catch((err: unknown) => setFileError(err instanceof Error ? err.message : "Download failed"));
                  }}
                >
                  {r.fileName ?? "Download"}
                </button>
              ) : (
                (r.fileName ?? "—")
              ),
          },
        ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}