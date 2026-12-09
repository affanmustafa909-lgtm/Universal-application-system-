import { Button } from "@platform/ui";
import {
  canCreateMenuCatalog,
  canManageMenuCatalog,
  type RestaurantTable,
  type SeatingSection,
  type TableCustomerQr,
} from "@platform/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useSessionStore } from "../../../stores/sessionStore";
import { usePopsStore } from "../../../stores/popsStore";
import {
  createRestaurantTable,
  createSeatingSection,
  deleteRestaurantTable,
  deleteSeatingSection,
  fetchBranchFloorAdmin,
  fetchTableCustomerQr,
} from "../../api/tables";
import { restaurantMenuPublicUrl, restaurantMenuQrDataUrl } from "../../lib/menuQr";
import { linkDangerClass } from "../../lib/themeClasses";
import { ModuleToolbar } from "../../ui/ModuleToolbar";
import { Badge } from "../../ui/Badge";
import { SimpleTable } from "../../ui/SimpleTable";

export function TablesPage(): JSX.Element {
  const queryClient = useQueryClient();
  const branch = usePopsStore((s) => s.branch);
  const claims = useSessionStore((s) => s.claims);
  const perms = claims?.permissions ?? [];
  const canCreate = canCreateMenuCatalog(perms);
  const canEdit = canManageMenuCatalog(perms);

  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [newSectionName, setNewSectionName] = useState("");
  const [tableForm, setTableForm] = useState({ tableNumber: "", seats: "4" });
  const [tableSearch, setTableSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [qrModal, setQrModal] = useState<{
    table: RestaurantTable;
    data: TableCustomerQr | null;
    dataUrl: string | null;
    loading: boolean;
    err: string | null;
  } | null>(null);

  const floorQuery = useQuery({
    queryKey: ["tables", "admin", branch?.code],
    enabled: Boolean(branch?.code && canCreate),
    queryFn: () => fetchBranchFloorAdmin(branch!.code),
  });

  const sections = floorQuery.data?.sections ?? [];
  const allTables = floorQuery.data?.tables ?? [];

  const selectedSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) ?? sections[0] ?? null,
    [sections, selectedSectionId],
  );

  useEffect(() => {
    if (sections.length > 0 && !selectedSectionId) {
      setSelectedSectionId(sections[0].id);
    }
  }, [sections, selectedSectionId]);

  const sectionTables = useMemo(
    () => allTables.filter((t) => t.sectionId === selectedSection?.id),
    [allTables, selectedSection?.id],
  );

  const filteredSectionTables = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return sectionTables;
    return sectionTables.filter(
      (t) =>
        t.tableNumber.toLowerCase().includes(q) ||
        String(t.seats).includes(q),
    );
  }, [sectionTables, tableSearch]);

  function invalidate(): void {
    void queryClient.invalidateQueries({ queryKey: ["tables"] });
  }

  const createSectionMutation = useMutation({
    mutationFn: (name: string) =>
      createSeatingSection({ branchCode: branch!.code, name, sortOrder: sections.length }),
    onSuccess: (section) => {
      invalidate();
      setNewSectionName("");
      setSelectedSectionId(section.id);
      setError(null);
    },
    onError: (err: Error) => setError(err.message),
  });

  const deleteSectionMutation = useMutation({
    mutationFn: (id: string) => deleteSeatingSection(id),
    onSuccess: () => {
      invalidate();
      setSelectedSectionId(null);
      setError(null);
    },
    onError: (err: Error) => setError(err.message),
  });

  const createTableMutation = useMutation({
    mutationFn: () =>
      createRestaurantTable({
        branchCode: branch!.code,
        sectionId: selectedSection!.id,
        tableNumber: tableForm.tableNumber.trim(),
        seats: Number(tableForm.seats) || 4,
        sortOrder: sectionTables.length,
      }),
    onSuccess: () => {
      invalidate();
      setTableForm({ tableNumber: "", seats: "4" });
      setError(null);
    },
    onError: (err: Error) => setError(err.message),
  });

  const deleteTableMutation = useMutation({
    mutationFn: (id: string) => deleteRestaurantTable(id),
    onSuccess: () => {
      invalidate();
      setError(null);
    },
    onError: (err: Error) => setError(err.message),
  });

  async function openTableQr(table: RestaurantTable): Promise<void> {
    setQrModal({ table, data: null, dataUrl: null, loading: true, err: null });
    try {
      const data = await fetchTableCustomerQr(table.id);
      const dataUrl = await restaurantMenuQrDataUrl(data.path, 280);
      setQrModal({ table, data, dataUrl, loading: false, err: null });
      invalidate();
    } catch (err) {
      setQrModal({
        table,
        data: null,
        dataUrl: null,
        loading: false,
        err: err instanceof Error ? err.message : "Could not load table QR",
      });
    }
  }

  async function printAllSectionQrs(): Promise<void> {
    if (filteredSectionTables.length === 0) return;
    setError(null);
    try {
      const cards: { title: string; url: string; dataUrl: string }[] = [];
      for (const table of filteredSectionTables) {
        const data = await fetchTableCustomerQr(table.id);
        const dataUrl = await restaurantMenuQrDataUrl(data.path, 220);
        cards.push({
          title: `Table ${data.tableNumber}`,
          url: restaurantMenuPublicUrl(data.path),
          dataUrl,
        });
      }
      const w = window.open("", "_blank", "noopener,noreferrer,width=900,height=700");
      if (!w) {
        setError("Allow pop-ups to print table QRs.");
        return;
      }
      const restaurant = cards[0] ? filteredSectionTables[0] : null;
      void restaurant;
      const body = cards
        .map(
          (c) => `<div class="card">
            <h2>${c.title.replace(/</g, "")}</h2>
            <img src="${c.dataUrl}" alt="" />
            <p>${c.url.replace(/</g, "")}</p>
          </div>`,
        )
        .join("");
      w.document.write(`<!doctype html><html><head><title>Table QRs</title>
        <style>
          body{font-family:system-ui,sans-serif;padding:16px;color:#0f172a}
          .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px}
          .card{border:1px solid #e2e8f0;border-radius:12px;padding:12px;text-align:center;break-inside:avoid}
          img{width:180px;height:180px}
          h2{font-size:16px;margin:0 0 8px}
          p{font-size:10px;color:#64748b;word-break:break-all}
        </style></head><body>
        <h1 style="font-size:18px">Customer table QRs · ${selectedSection?.name ?? "Section"}</h1>
        <p style="color:#64748b;font-size:12px">Scan at the table to order · kitchen · call staff · pay · feedback</p>
        <div class="grid">${body}</div>
        <script>window.onload=function(){window.print()}<\/script>
        </body></html>`);
      w.document.close();
      invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk print failed");
    }
  }

  if (!branch?.code) {
    return <p className="text-sm text-slate-500">Select a branch to manage tables.</p>;
  }

  if (!canCreate) {
    return (
      <p className="text-sm text-slate-500">
        You need menu add or manage permission to configure tables.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <ModuleToolbar
        title="Tables"
        trailing={
          <div className="flex items-center gap-2">
            {!canEdit ? (
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                Add only — edit/delete locked
              </span>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              className="h-8 px-2.5 text-xs"
              disabled={filteredSectionTables.length === 0}
              onClick={() => void printAllSectionQrs()}
            >
              Print section QRs
            </Button>
            <Button type="button" variant="ghost" className="h-8 px-2.5 text-xs" onClick={() => void floorQuery.refetch()}>
              Refresh
            </Button>
          </div>
        }
      />

      {floorQuery.isLoading ? <p className="text-xs text-slate-500">Loading…</p> : null}
      {floorQuery.isError ? (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {(floorQuery.error as Error).message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          {error}
        </p>
      ) : null}

      <p className="text-xs text-slate-500">
        House menu QR is view-only. Print a <span className="text-slate-300">per-table QR</span> so
        guests can order, track kitchen status, call staff, pay at counter, and leave feedback.
      </p>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-800 bg-slate-900/30 p-4 lg:col-span-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Seating sections</div>
          <p className="mt-1 text-xs text-slate-600">Rooftop, outside, main hall, etc.</p>

          <div className="mt-3 flex gap-2">
            <input
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50"
              placeholder="New section name…"
              value={newSectionName}
              onChange={(e) => setNewSectionName(e.target.value)}
            />
            <Button
              type="button"
              className="shrink-0 text-xs"
              disabled={!newSectionName.trim() || createSectionMutation.isPending}
              onClick={() => createSectionMutation.mutate(newSectionName.trim())}
            >
              Add
            </Button>
          </div>

          <ul className="mt-3 space-y-1">
            {sections.map((section: SeatingSection) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSectionId(section.id);
                    setTableSearch("");
                  }}
                  className={`flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-sm transition ${
                    selectedSection?.id === section.id
                      ? "bg-amber-500/15 text-white ring-1 ring-amber-500/30"
                      : "text-slate-400 hover:bg-slate-800/80"
                  }`}
                >
                  <span>{section.name}</span>
                  <span className="text-xs tabular-nums text-slate-500">
                    {allTables.filter((t) => t.sectionId === section.id).length}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selectedSection && canEdit ? (
            <Button
              type="button"
              variant="ghost"
              className={`mt-3 w-full text-xs ${linkDangerClass}`}
              disabled={deleteSectionMutation.isPending}
              onClick={() => {
                if (window.confirm(`Delete section "${selectedSection.name}"?`)) {
                  deleteSectionMutation.mutate(selectedSection.id);
                }
              }}
            >
              Delete section
            </Button>
          ) : null}
        </div>

        <div className="lg:col-span-8">
          {selectedSection ? (
            <>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-white">{selectedSection.name}</h2>
                  <p className="text-sm text-slate-500">{sectionTables.length} table(s) in this section</p>
                </div>
              </div>

              <div className="mb-4 rounded-lg border border-slate-800 bg-slate-900/30 p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Search tables</div>
                <input
                  className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50"
                  placeholder={`Search in ${selectedSection.name}…`}
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                />
              </div>

              <div className="mb-4 rounded-lg border border-slate-800 bg-slate-900/30 p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Add table</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    className="w-28 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50"
                    placeholder="Table #"
                    value={tableForm.tableNumber}
                    onChange={(e) => setTableForm((f) => ({ ...f, tableNumber: e.target.value }))}
                  />
                  <input
                    type="number"
                    min={1}
                    max={24}
                    className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50"
                    placeholder="Seats"
                    value={tableForm.seats}
                    onChange={(e) => setTableForm((f) => ({ ...f, seats: e.target.value }))}
                  />
                  <Button
                    type="button"
                    className="text-xs"
                    disabled={!tableForm.tableNumber.trim() || createTableMutation.isPending}
                    onClick={() => createTableMutation.mutate()}
                  >
                    {createTableMutation.isPending ? "Adding…" : "Add table"}
                  </Button>
                </div>
              </div>

              {filteredSectionTables.length === 0 ? (
                <p className="text-sm text-slate-500">
                  {tableSearch.trim()
                    ? `No tables match “${tableSearch.trim()}” in this section.`
                    : "No tables in this section yet."}
                </p>
              ) : (
                <SimpleTable
                  rowKey={(r) => r.id}
                  rows={filteredSectionTables}
                  columns={[
                    {
                      key: "tableNumber",
                      header: "Table",
                      render: (r: RestaurantTable) => (
                        <span className="font-mono font-semibold text-amber-200/90">{r.tableNumber}</span>
                      ),
                    },
                    {
                      key: "seats",
                      header: "Seats",
                      render: (r: RestaurantTable) => `${r.seats} seats`,
                    },
                    {
                      key: "status",
                      header: "Status",
                      render: (r: RestaurantTable) => (
                        <Badge tone={r.isActive ? "success" : "neutral"}>
                          {r.isActive ? "Active" : "Hidden"}
                        </Badge>
                      ),
                    },
                    {
                      key: "qr",
                      header: "Customer QR",
                      render: (r: RestaurantTable) => (
                        <button
                          type="button"
                          className="text-xs font-medium text-amber-300 hover:text-amber-200"
                          onClick={() => void openTableQr(r)}
                        >
                          {r.publicQrToken || r.customerPath ? "Show QR" : "Generate QR"}
                        </button>
                      ),
                    },
                    ...(canEdit
                      ? [
                          {
                            key: "actions" as const,
                            header: "",
                            id: "actions",
                            render: (r: RestaurantTable) => (
                              <button
                                type="button"
                                className={`text-xs ${linkDangerClass}`}
                                onClick={() => {
                                  if (window.confirm(`Remove table ${r.tableNumber}?`)) {
                                    deleteTableMutation.mutate(r.id);
                                  }
                                }}
                              >
                                Remove
                              </button>
                            ),
                          },
                        ]
                      : []),
                  ]}
                />
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500">Add a seating section to get started.</p>
          )}
        </div>
      </div>

      {qrModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setQrModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-950 p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Table {qrModal.table.tableNumber} · customer QR
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Guests scan this to order from this table.
                </p>
              </div>
              <button
                type="button"
                className="text-xs text-slate-400 hover:text-white"
                onClick={() => setQrModal(null)}
              >
                Close
              </button>
            </div>
            {qrModal.loading ? (
              <p className="mt-6 text-center text-sm text-slate-500">Generating…</p>
            ) : null}
            {qrModal.err ? (
              <p className="mt-4 text-sm text-rose-300">{qrModal.err}</p>
            ) : null}
            {qrModal.dataUrl && qrModal.data ? (
              <div className="mt-4 flex flex-col items-center gap-3">
                <img
                  src={qrModal.dataUrl}
                  alt={`QR for table ${qrModal.table.tableNumber}`}
                  className="h-[200px] w-[200px] rounded-lg bg-white p-2"
                />
                <p className="break-all text-center text-[11px] text-slate-500">
                  {restaurantMenuPublicUrl(qrModal.data.path)}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-8 text-xs"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        restaurantMenuPublicUrl(qrModal.data!.path),
                      );
                    }}
                  >
                    Copy link
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-8 text-xs"
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = qrModal.dataUrl!;
                      a.download = `table-${qrModal.table.tableNumber}-qr.png`;
                      a.click();
                    }}
                  >
                    Download
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-8 text-xs"
                    onClick={() => {
                      const w = window.open("", "_blank", "noopener,noreferrer,width=480,height=640");
                      if (!w || !qrModal.data || !qrModal.dataUrl) return;
                      const url = restaurantMenuPublicUrl(qrModal.data.path);
                      w.document.write(`<!doctype html><html><head><title>Table ${qrModal.table.tableNumber}</title>
                        <style>body{font-family:system-ui;text-align:center;padding:24px}img{width:260px;height:260px}p{font-size:12px;color:#64748b;word-break:break-all}</style>
                        </head><body>
                        <h1>Table ${qrModal.table.tableNumber}</h1>
                        <p>${qrModal.data.restaurantName}</p>
                        <img src="${qrModal.dataUrl}" alt="" />
                        <p>${url}</p>
                        <script>window.onload=function(){window.print()}<\/script>
                        </body></html>`);
                      w.document.close();
                    }}
                  >
                    Print
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
