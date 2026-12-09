import { Button } from "@platform/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { fetchRestaurantMenuQr } from "../api/menu";
import { restaurantMenuPublicUrl, restaurantMenuQrDataUrl } from "../lib/menuQr";

type Props = {
  branchCode?: string;
};

export function RestaurantMenuQrCard({ branchCode }: Props): JSX.Element {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const qrQuery = useQuery({
    queryKey: ["menu", "public-qr", branchCode ?? ""],
    queryFn: () => fetchRestaurantMenuQr(branchCode),
    staleTime: 60_000,
  });

  const menuUrl = qrQuery.data ? restaurantMenuPublicUrl(qrQuery.data.path) : null;

  useEffect(() => {
    let cancelled = false;
    if (!qrQuery.data?.path) {
      setQrDataUrl(null);
      return;
    }
    void restaurantMenuQrDataUrl(qrQuery.data.path, 240).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [qrQuery.data?.path]);

  async function copyLink(): Promise<void> {
    if (!menuUrl) return;
    try {
      await navigator.clipboard.writeText(menuUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard failures
    }
  }

  function downloadQr(): void {
    if (!qrDataUrl || !qrQuery.data) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `menu-qr-${qrQuery.data.menuToken}.png`;
    a.click();
  }

  function printQr(): void {
    if (!qrDataUrl || !qrQuery.data || !menuUrl) return;
    const w = window.open("", "_blank", "noopener,noreferrer,width=480,height=640");
    if (!w) return;
    const title = qrQuery.data.restaurantName.replace(/</g, "");
    w.document.write(`<!doctype html><html><head><title>${title} Menu QR</title>
      <style>
        body{font-family:system-ui,sans-serif;text-align:center;padding:24px;color:#0f172a}
        img{width:280px;height:280px}
        h1{font-size:20px;margin:0 0 8px}
        p{font-size:12px;color:#64748b;word-break:break-all}
      </style></head><body>
      <h1>${title}</h1>
      <p>Scan for menu · view only · same QR for every table</p>
      <img src="${qrDataUrl}" alt="Menu QR" />
      <p>${menuUrl}</p>
      <script>window.onload=function(){window.print()}<\/script>
      </body></html>`);
    w.document.close();
  }

  return (
    <div className="rounded-xl border border-[color:var(--line)] bg-[var(--card,#fff)] p-4 dark:border-slate-700 dark:bg-slate-900/40">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-[color:var(--ink)] dark:text-white">
            Customer menu QR
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[color:var(--muted)] dark:text-slate-400">
            House QR — view-only menu for the whole restaurant. For ordering, kitchen status, call
            staff, and feedback, print <strong>per-table QRs</strong> from Tables.
          </p>
          {qrQuery.isError ? (
            <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
              {qrQuery.error instanceof Error ? qrQuery.error.message : "Could not load menu QR"}
            </p>
          ) : null}
          {qrQuery.data ? (
            <div className="mt-3 space-y-1 text-xs text-[color:var(--muted)] dark:text-slate-400">
              <p>
                <span className="font-semibold text-[color:var(--ink)] dark:text-slate-200">
                  {qrQuery.data.restaurantName}
                </span>
                {" · "}
                Menu ID:{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-slate-800">
                  {qrQuery.data.menuToken}
                </code>
              </p>
              <p className="truncate" title={menuUrl ?? undefined}>
                Link: {menuUrl}
              </p>
            </div>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="ghost"
              className="h-8 text-xs"
              disabled={!menuUrl}
              onClick={() => void copyLink()}
            >
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button
              variant="ghost"
              className="h-8 text-xs"
              disabled={!qrDataUrl}
              onClick={downloadQr}
            >
              Download QR
            </Button>
            <Button
              variant="ghost"
              className="h-8 text-xs"
              disabled={!qrDataUrl}
              onClick={printQr}
            >
              Print QR
            </Button>
            {menuUrl ? (
              <Button
                variant="ghost"
                className="h-8 text-xs"
                onClick={() => window.open(menuUrl, "_blank", "noopener,noreferrer")}
              >
                Open menu
              </Button>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-center rounded-lg border border-[color:var(--line)] bg-white p-2 dark:border-slate-700">
          {qrQuery.isLoading || !qrDataUrl ? (
            <div className="flex h-[148px] w-[148px] items-center justify-center text-[11px] text-slate-400">
              {qrQuery.isLoading ? "Loading…" : "—"}
            </div>
          ) : (
            <img
              src={qrDataUrl}
              alt="Restaurant menu QR code"
              className="h-[148px] w-[148px]"
            />
          )}
        </div>
      </div>
    </div>
  );
}
