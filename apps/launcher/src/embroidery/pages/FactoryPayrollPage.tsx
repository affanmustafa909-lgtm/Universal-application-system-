import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { fetchFactoryAdvances, fetchFactoryDailySheets, fetchFactoryOperators } from "../api/factory";
import { useEmbroideryAccess } from "../hooks/useEmbroidery";
import { EmbDataTable, EmbPageShell, EmbPanel } from "../ui/EmbUi";
import { EmbListFilters, filterBySearch } from "../ui/EmbListFilters";

/** Piece-rate payroll from daily sheet − advances. */
export function FactoryPayrollPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const [listSearch, setListSearch] = useState("");

  const operatorsQuery = useQuery({
    queryKey: ["embroidery", "factory", "operators", branchId],
    queryFn: () => fetchFactoryOperators(branchId),
  });
  const sheetsQuery = useQuery({
    queryKey: ["embroidery", "factory", "daily", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryDailySheets(branchId),
  });
  const advancesQuery = useQuery({
    queryKey: ["embroidery", "factory", "advances", branchId],
    queryFn: () => fetchFactoryAdvances(branchId),
  });

  const operators = (operatorsQuery.data ?? []) as Array<{
    id: string;
    code: string;
    name: string;
  }>;
  const sheets = (sheetsQuery.data ?? []) as Array<{
    lines?: Array<{ operatorId: string | null; wagePkr: number; stitches: number; frames: number }>;
  }>;
  const advances = (advancesQuery.data ?? []) as Array<{
    operatorId: string;
    amountPkr: number;
  }>;

  const rows = useMemo(() => {
    const map = new Map<
      string,
      { operatorId: string; stitches: number; frames: number; gross: number; advances: number }
    >();
    for (const sheet of sheets) {
      for (const line of sheet.lines ?? []) {
        if (!line.operatorId) continue;
        const cur = map.get(line.operatorId) ?? {
          operatorId: line.operatorId,
          stitches: 0,
          frames: 0,
          gross: 0,
          advances: 0,
        };
        cur.stitches += line.stitches || 0;
        cur.frames += line.frames || 0;
        cur.gross += Number(line.wagePkr) || 0;
        map.set(line.operatorId, cur);
      }
    }
    for (const adv of advances) {
      const cur = map.get(adv.operatorId) ?? {
        operatorId: adv.operatorId,
        stitches: 0,
        frames: 0,
        gross: 0,
        advances: 0,
      };
      cur.advances += Number(adv.amountPkr) || 0;
      map.set(adv.operatorId, cur);
    }
    return Array.from(map.values()).map((r) => ({
      ...r,
      name: operators.find((o) => o.id === r.operatorId)?.name || r.operatorId.slice(0, 8),
      code: operators.find((o) => o.id === r.operatorId)?.code || "—",
      net: r.gross - r.advances,
    }));
  }, [sheets, advances, operators]);

  const filteredRows = useMemo(
    () => filterBySearch(rows, listSearch, ["code", "name", "operatorId"]),
    [rows, listSearch],
  );

  return (
    <EmbPageShell
      title="Piece-rate payroll"
      subtitle="Wages from daily production sheet minus advances."
      error={
        sheetsQuery.error instanceof Error
          ? sheetsQuery.error.message
          : operatorsQuery.error instanceof Error
            ? operatorsQuery.error.message
            : null
      }
    >
      <EmbPanel title="Wage sheet">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Operator code or name…"
        />
        <EmbDataTable
          loading={sheetsQuery.isLoading || operatorsQuery.isLoading}
          empty="No wageable production yet — enter daily sheets first"
          rowKey={(r) => r.operatorId}
          rows={filteredRows}
          columns={[
            { key: "code", header: "Code" },
            { key: "name", header: "Operator" },
            { key: "stitches", header: "Stitches", render: (r) => r.stitches.toLocaleString() },
            { key: "frames", header: "Frames" },
            { key: "gross", header: "Gross", render: (r) => r.gross.toLocaleString() },
            { key: "advances", header: "Advances", render: (r) => r.advances.toLocaleString() },
            { key: "net", header: "Net pay", render: (r) => r.net.toLocaleString() },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}
