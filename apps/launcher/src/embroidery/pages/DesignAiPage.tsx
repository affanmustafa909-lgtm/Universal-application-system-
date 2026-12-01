import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { CreateEmbroideryDesign } from "@platform/contracts";
import { analyzeDesignWithAi, fetchFactoryParties } from "../api/factory";
import { createEmbroideryDesign } from "../api/embroidery";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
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

type AiAnalysis = {
  stitchEstimate?: number;
  colourways?: string[] | string;
  suggestedNeedles?: Array<{ needle: number; colour: string; threadCode?: string }>;
  underlayNotes?: string;
  workType?: string;
  widthMm?: number;
  heightMm?: number;
  message?: string;
};

export function DesignAiPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [hint, setHint] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileMimeType, setFileMimeType] = useState<string | null>(null);
  const [fileContentBase64, setFileContentBase64] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AiAnalysis | null>(null);
  const [analyzeMessage, setAnalyzeMessage] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const partiesQuery = useQuery({
    queryKey: ["embroidery", "factory", "parties", branchId, "customer"],
    queryFn: () => fetchFactoryParties(branchId, "customer"),
  });
  const parties = (partiesQuery.data ?? []) as Array<{ id: string; code: string; name: string }>;

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      const res = await analyzeDesignWithAi({
        branchId: branchId!,
        fileName,
        fileMimeType,
        fileContentBase64: fileContentBase64!,
        hint: hint.trim() || null,
      });
      return res;
    },
    onSuccess: (res: { analysis: Record<string, unknown>; message: string }) => {
      setAnalysis(res.analysis as AiAnalysis);
      setAnalyzeMessage(res.message);
    },
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const stitchCount = Math.max(0, Number(analysis?.stitchEstimate) || 0);
      const colourways = Array.isArray(analysis?.colourways)
        ? analysis.colourways.join(" / ")
        : typeof analysis?.colourways === "string"
          ? analysis.colourways
          : null;
      const body = {
        branchId: branchId!,
        code: code.trim(),
        name: name.trim(),
        customerId: customerId || null,
        stitchCount,
        colorways: colourways,
        widthMm: Math.max(0, Number(analysis?.widthMm) || 0),
        heightMm: Math.max(0, Number(analysis?.heightMm) || 0),
        hoop: null,
        workType: (analysis?.workType as "flat" | "sequin" | "cording" | "mixed") || "flat",
        aiAnalysisJson: JSON.stringify(analysis ?? {}),
        fileName,
        fileContentBase64,
        fileMimeType,
        previewBase64: fileContentBase64,
        previewMimeType: fileMimeType,
        needleChartJson: analysis?.suggestedNeedles ? JSON.stringify(analysis.suggestedNeedles, null, 2) : null,
        notes: analysis?.underlayNotes ?? null,
      } as CreateEmbroideryDesign;
      return createEmbroideryDesign(body);
    },
    onSuccess: () => {
      invalidate(["designs"]);
      setNotice("Design created from AI analysis");
      setCode("");
      setName("");
    },
  });

  const colourDisplay = analysis
    ? Array.isArray(analysis.colourways)
      ? analysis.colourways.join(", ")
      : String(analysis.colourways ?? "—")
    : null;

  return (
    <EmbPageShell
      title="AI design analysis"
      subtitle="Upload artwork for stitch estimate, colourways, needle chart, and underlay — then save as embroidery design."
      error={
        (analyzeMutation.error instanceof Error ? analyzeMutation.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null) ??
        fileError
      }
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>
      ) : null}

      <EmbPanel title="Analyze artwork">
        <EmbFormSections
          defaultOpenId="upload"
          sections={[
            {
              id: "upload",
              title: "Upload",
              children: (
                <div className="grid gap-3 sm:grid-cols-2">
                  <EmbField label="Hint (optional)">
                    <EmbInput value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Left chest logo, 8cm" />
                  </EmbField>
                  <EmbField label="Image / PDF">
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.pdf"
                      className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-sm file:text-white"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        setFileError(null);
                        setAnalysis(null);
                        if (!file) {
                          setFileName(null);
                          setFileContentBase64(null);
                          setFileMimeType(null);
                          return;
                        }
                        if (file.size > 1_800_000) {
                          setFileError("File must be under ~1.8 MB");
                          e.target.value = "";
                          return;
                        }
                        void readFileAsBase64(file)
                          .then((b64) => {
                            setFileName(file.name);
                            setFileContentBase64(b64);
                            setFileMimeType(file.type || "image/png");
                          })
                          .catch(() => setFileError("Could not read file"));
                      }}
                    />
                    {fileName ? <p className="mt-1 text-xs text-slate-500">Selected: {fileName}</p> : null}
                  </EmbField>
                </div>
              ),
            },
            {
              id: "results",
              title: "Analysis results",
              children: analysis ? (
                <div className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
                  {analyzeMessage ? <p className="text-xs text-slate-500">{analyzeMessage}</p> : null}
                  <p>
                    <span className="font-semibold">Stitch estimate:</span>{" "}
                    {Number(analysis.stitchEstimate ?? 0).toLocaleString()}
                  </p>
                  <p>
                    <span className="font-semibold">Colourways:</span> {colourDisplay}
                  </p>
                  <p>
                    <span className="font-semibold">Size:</span> {analysis.widthMm ?? "—"} × {analysis.heightMm ?? "—"} mm
                  </p>
                  <p>
                    <span className="font-semibold">Underlay:</span> {analysis.underlayNotes ?? "—"}
                  </p>
                  {analysis.suggestedNeedles?.length ? (
                    <div>
                      <p className="font-semibold">Needle chart</p>
                      <ul className="list-inside list-disc text-xs">
                        {analysis.suggestedNeedles.map((n) => (
                          <li key={n.needle}>
                            #{n.needle} {n.colour} {n.threadCode ? `· ${n.threadCode}` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Run analysis after uploading artwork.</p>
              ),
            },
            {
              id: "save",
              title: "Save as design",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Code *">
                    <EmbInput value={code} onChange={(e) => setCode(e.target.value)} placeholder="AI-001" />
                  </EmbField>
                  <EmbField label="Name *">
                    <EmbInput value={name} onChange={(e) => setName(e.target.value)} />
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
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <EmbButton
            disabled={!branchId || !fileContentBase64 || analyzeMutation.isPending}
            onClick={() => analyzeMutation.mutate()}
          >
            Analyze with AI
          </EmbButton>
          <EmbButton
            variant="secondary"
            disabled={!branchId || !code.trim() || !name.trim() || !analysis || createMutation.isPending}
            onClick={() => {
              setNotice(null);
              createMutation.mutate();
            }}
          >
            Create embroidery design
          </EmbButton>
        </div>
      </EmbPanel>
    </EmbPageShell>
  );
}