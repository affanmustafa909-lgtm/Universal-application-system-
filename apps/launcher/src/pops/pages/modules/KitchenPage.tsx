import { Button } from "@platform/ui";
import type { KitchenTicket, KitchenTicketStatus } from "@platform/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useAdaptiveRefetchInterval } from "../../../lib/useAdaptiveRefetchInterval";
import { usePopsStore } from "../../../stores/popsStore";
import { fetchCompletedOrders } from "../../api/billing";
import {
  bumpKitchenPriority,
  fetchCompletedKitchenTickets,
  fetchKitchenTickets,
  updateKitchenTicket,
} from "../../api/kitchen";
import { fetchPopsBranches } from "../../api/operations";
import { fetchOrgUsers } from "../../api/users";
import { isMonitoringBranch, kitchenBranchCodes, storeBranchCodes } from "../../lib/branchScope";
import {
  cacheKitchenCompleted,
  loadCachedKitchenCompleted,
  pruneCachedKitchenCompleted,
} from "../../lib/kitchenCompletedCache";
import { OrderDetailModal } from "../../components/OrderDetailModal";
import {
  kitchenActiveOrders,
  kitchenCompletedOrders,
  unifiedOrderAmounts,
  unifiedOrderRef,
  unifiedOrderTable,
  unifiedOrderTotal,
  type UnifiedOrder,
} from "../../lib/orderHistory";
import {
  formatSessionPrintName,
  kitchenTicketToKotPrint,
  printBillAsync,
  printKotDetailed,
  withPrinterProfile,
} from "../../lib/printTicket";
import { resolveKotPrinter, resolveReceiptPrinter } from "../../lib/printerRouting";
import { useSessionStore } from "../../../stores/sessionStore";
import { mutedClass } from "../../lib/themeClasses";

type BoardColumnId = "new" | "cooking" | "ready" | "done";

const COLUMNS: Array<{
  id: BoardColumnId;
  title: string;
  subtitle: string;
  headerBg: string;
  headerText: string;
  accent: string;
  emptyIcon: "bag" | "chef" | "box" | "check";
  emptyText: string;
  actionLabel: string | null;
}> = [
  {
    id: "new",
    title: "Received",
    subtitle: "Waiting to start",
    headerBg: "bg-[#dbeafe]",
    headerText: "text-sky-900",
    accent: "bg-sky-500",
    emptyIcon: "bag",
    emptyText: "No received orders. New KOTs from POS or Guest QR appear here.",
    actionLabel: "Start preparing →",
  },
  {
    id: "cooking",
    title: "Preparing",
    subtitle: "In the kitchen",
    headerBg: "bg-[#ffedd5]",
    headerText: "text-orange-900",
    accent: "bg-orange-500",
    emptyIcon: "chef",
    emptyText: "No preparing orders. Move received orders here when you start.",
    actionLabel: "Mark ready →",
  },
  {
    id: "ready",
    title: "Ready",
    subtitle: "Awaiting pickup",
    headerBg: "bg-[#e2e8f0]",
    headerText: "text-slate-800",
    accent: "bg-slate-500",
    emptyIcon: "box",
    emptyText: "No ready orders. Orders ready for pickup show here.",
    actionLabel: "Completed →",
  },
  {
    id: "done",
    title: "Done",
    subtitle: "Completed · reprint",
    headerBg: "bg-[#dcfce7]",
    headerText: "text-emerald-900",
    accent: "bg-emerald-500",
    emptyIcon: "check",
    emptyText: "No completed orders yet. Finished tickets land here for reprint.",
    actionLabel: null,
  },
];

function parseItemsSummary(summary: string): { label: string; qty: number }[] {
  let items = summary;
  const deliveryIdx = items.indexOf(" · Delivery");
  if (deliveryIdx >= 0) items = items.slice(0, deliveryIdx);

  return items
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^(.+?)\s+x(\d+)$/i);
      return match
        ? { label: match[1].trim(), qty: Number(match[2]) }
        : { label: part, qty: 1 };
    });
}

function kitchenItemsSummary(order: UnifiedOrder): string {
  if (order.source === "kitchen") {
    return parseItemsSummary(order.ticket.itemsSummary)
      .map((line) => `${line.label} x${line.qty}`)
      .join(", ");
  }
  return order.bill.lines.map((line) => `${line.label} x${line.qty}`).join(", ");
}

function itemCount(order: UnifiedOrder): number {
  if (order.source === "kitchen") {
    const fromLines = (order.ticket.lines ?? []).reduce((sum, line) => sum + line.qty, 0);
    if (fromLines > 0) return fromLines;
    return parseItemsSummary(order.ticket.itemsSummary).reduce((sum, line) => sum + line.qty, 0);
  }
  return order.bill.lines.reduce((sum, line) => sum + line.qty, 0);
}

function isGuestQrTicket(ticket: KitchenTicket): boolean {
  const notes = (ticket.notes ?? "").toLowerCase();
  const ref = (ticket.orderRef ?? "").toUpperCase();
  return notes.includes("[guest qr]") || ref.startsWith("G-");
}

function nextKitchenStatus(status: KitchenTicketStatus): KitchenTicketStatus | null {
  if (status === "new") return "cooking";
  if (status === "cooking") return "ready";
  if (status === "ready") return "done";
  return null;
}

function relativeWait(mins: number): string {
  if (mins <= 0) return "Just now";
  if (mins === 1) return "1 min ago";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (rem === 0) return `${hours}h ago`;
  return `${hours}h ${rem}m ago`;
}

function initialsFrom(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function guestLabel(order: UnifiedOrder): string {
  if (order.source === "bill") {
    return order.bill.waiterName?.trim() || order.bill.tableLabel?.trim() || "Guest";
  }
  const notes = order.ticket.notes ?? "";
  const customerMatch = notes.match(/(?:customer|guest)\s*[:\-]\s*([^\n|]+)/i);
  if (customerMatch?.[1]?.trim()) return customerMatch[1].trim();
  if (order.ticket.createdByName?.trim()) return order.ticket.createdByName.trim();
  if (isGuestQrTicket(order.ticket)) return "Guest QR";
  return unifiedOrderTable(order) || "Walk-in";
}

function ColumnIcon({ kind }: { kind: "bag" | "chef" | "box" | "check" }): JSX.Element {
  if (kind === "bag") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M6 8h12l-1 12H7L6 8Z" strokeLinejoin="round" />
        <path d="M9 8V7a3 3 0 0 1 6 0v1" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "chef") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M8 10a4 4 0 0 1 8 0" strokeLinecap="round" />
        <path d="M6 10h12v2a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-2Z" strokeLinejoin="round" />
        <path d="M8 14v5h8v-5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "check") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="8" />
        <path d="m8.5 12.5 2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 8h16v11H4V8Z" strokeLinejoin="round" />
      <path d="M8 8V6a4 4 0 0 1 8 0v2" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}

function ClockIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l2.5 2.5" strokeLinecap="round" />
    </svg>
  );
}

export function KitchenPage(): JSX.Element {
  const queryClient = useQueryClient();
  const branch = usePopsStore((s) => s.branch);
  const livePollMs = useAdaptiveRefetchInterval(5_000);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"active" | "completed">("active");
  const [selectedOrder, setSelectedOrder] = useState<UnifiedOrder | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [completedBump, setCompletedBump] = useState(0);
  const monitoringView = isMonitoringBranch(branch?.code);

  useQuery({
    queryKey: ["org-users"],
    queryFn: fetchOrgUsers,
    staleTime: 5 * 60_000,
  });

  const branchesQuery = useQuery({
    queryKey: ["operations", "branches"],
    queryFn: () => fetchPopsBranches(),
    staleTime: 60_000,
  });

  const scopedBranchCodes = useMemo(
    () => storeBranchCodes(branch?.code, branchesQuery.data),
    [branch?.code, branchesQuery.data],
  );

  const kitchenBranchScope = useMemo(
    () => kitchenBranchCodes(branch?.code, branchesQuery.data),
    [branch?.code, branchesQuery.data],
  );

  const ordersQuery = useQuery({
    queryKey: ["orders", branch?.code, scopedBranchCodes],
    enabled: scopedBranchCodes.length > 0,
    queryFn: async () => {
      const lists = await Promise.all(scopedBranchCodes.map((code) => fetchCompletedOrders(code)));
      return lists
        .flat()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },
    refetchInterval: livePollMs,
  });

  const ticketsQuery = useQuery({
    queryKey: ["kitchen", "active", branch?.code, kitchenBranchScope],
    enabled: kitchenBranchScope.length > 0,
    queryFn: async () => {
      const branchByTicketId = new Map<string, string>();
      const tickets: KitchenTicket[] = [];
      for (const code of kitchenBranchScope) {
        const rows = await fetchKitchenTickets(code);
        for (const row of rows) {
          branchByTicketId.set(row.id, code);
          tickets.push(row);
        }
      }
      tickets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return { tickets, branchByTicketId };
    },
    refetchInterval: livePollMs,
  });

  const doneTicketsQuery = useQuery({
    queryKey: ["kitchen", "done", branch?.code, kitchenBranchScope],
    enabled: kitchenBranchScope.length > 0,
    queryFn: async () => {
      const branchByTicketId = new Map<string, string>();
      const tickets: KitchenTicket[] = [];
      for (const code of kitchenBranchScope) {
        const rows = await fetchCompletedKitchenTickets(code);
        for (const row of rows) {
          branchByTicketId.set(row.id, code);
          tickets.push(row);
        }
      }
      pruneCachedKitchenCompleted(new Set(tickets.map((t) => t.id)));
      const cached = loadCachedKitchenCompleted(kitchenBranchScope);
      const remoteIds = new Set(tickets.map((t) => t.id));
      for (const row of cached) {
        if (!remoteIds.has(row.id)) {
          tickets.push(row);
        }
      }
      tickets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return { tickets, branchByTicketId };
    },
    refetchInterval: livePollMs,
  });

  const kitchenTickets = ticketsQuery.data?.tickets ?? [];
  const ticketBranchById = ticketsQuery.data?.branchByTicketId ?? new Map<string, string>();
  const doneTicketBranchById = doneTicketsQuery.data?.branchByTicketId ?? ticketBranchById;

  const activeOrders = useMemo(() => kitchenActiveOrders(kitchenTickets), [kitchenTickets]);

  const completedOrders = useMemo(() => {
    const doneTickets = doneTicketsQuery.data?.tickets ?? [];
    const cachedOnly = loadCachedKitchenCompleted(kitchenBranchScope);
    const mergedDone = [...doneTickets];
    const seen = new Set(doneTickets.map((t) => t.id));
    for (const row of cachedOnly) {
      if (!seen.has(row.id)) mergedDone.push(row);
    }
    return kitchenCompletedOrders(ordersQuery.data ?? [], mergedDone, kitchenTickets);
  }, [ordersQuery.data, doneTicketsQuery.data, kitchenBranchScope, kitchenTickets, completedBump]);

  const sectionOrders = view === "active" ? activeOrders : completedOrders;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sectionOrders;
    return sectionOrders.filter((o) => {
      const ref = unifiedOrderRef(o).toLowerCase();
      const table = unifiedOrderTable(o).toLowerCase();
      const items = kitchenItemsSummary(o).toLowerCase();
      const guest = guestLabel(o).toLowerCase();
      const extra =
        o.source === "bill"
          ? o.bill.billRef.toLowerCase()
          : o.ticket.ticketRef.toLowerCase();
      return (
        ref.includes(q) ||
        table.includes(q) ||
        items.includes(q) ||
        extra.includes(q) ||
        guest.includes(q)
      );
    });
  }, [sectionOrders, search]);

  const boardColumns = useMemo(() => {
    const buckets: Record<BoardColumnId, UnifiedOrder[]> = {
      new: [],
      cooking: [],
      ready: [],
      done: [],
    };
    for (const order of filtered) {
      if (order.source !== "kitchen") continue;
      const status = order.ticket.status;
      if (status === "new" || status === "cooking" || status === "ready") {
        buckets[status].push(order);
      }
    }
    // Done column on Active board: recent completed kitchen tickets (search-aware).
    const q = search.trim().toLowerCase();
    const doneRows = completedOrders.filter((o) => {
      if (o.source !== "kitchen" || o.ticket.status !== "done") return false;
      if (!q) return true;
      const ref = unifiedOrderRef(o).toLowerCase();
      const table = unifiedOrderTable(o).toLowerCase();
      const items = kitchenItemsSummary(o).toLowerCase();
      const guest = guestLabel(o).toLowerCase();
      return (
        ref.includes(q) ||
        table.includes(q) ||
        items.includes(q) ||
        guest.includes(q) ||
        o.ticket.ticketRef.toLowerCase().includes(q)
      );
    });
    buckets.done = doneRows.slice(0, 30);
    return buckets;
  }, [filtered, completedOrders, search]);

  function invalidate(): void {
    void queryClient.invalidateQueries({ queryKey: ["kitchen"] });
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
    void queryClient.invalidateQueries({ queryKey: ["operations", "dashboard"] });
  }

  const statusMutation = useMutation({
    mutationFn: async ({
      id,
      ticket,
      branchCode,
      status,
    }: {
      id: string;
      ticket: KitchenTicket;
      branchCode: string;
      status: KitchenTicketStatus;
    }) => {
      const updated = await updateKitchenTicket(id, { status });
      if (status === "done") cacheKitchenCompleted(updated, branchCode);
      return { updated, branchCode, status, previousStatus: ticket.status };
    },
    onMutate: async ({ id, ticket, branchCode, status }) => {
      const activeKey = ["kitchen", "active", branch?.code, kitchenBranchScope] as const;
      const doneKey = ["kitchen", "done", branch?.code, kitchenBranchScope] as const;

      await queryClient.cancelQueries({ queryKey: activeKey });
      await queryClient.cancelQueries({ queryKey: doneKey });

      const prevActive = queryClient.getQueryData<{
        tickets: KitchenTicket[];
        branchByTicketId: Map<string, string>;
      }>(activeKey);
      const prevDone = queryClient.getQueryData<{
        tickets: KitchenTicket[];
        branchByTicketId: Map<string, string>;
      }>(doneKey);

      const nextTicket: KitchenTicket = { ...ticket, status };

      if (status === "done") {
        cacheKitchenCompleted(nextTicket, branchCode);
        queryClient.setQueryData(activeKey, (old) => {
          if (!old) return old;
          return {
            tickets: old.tickets.filter((row) => row.id !== id),
            branchByTicketId: old.branchByTicketId,
          };
        });
        queryClient.setQueryData(doneKey, (old) => {
          const branchByTicketId = new Map(old?.branchByTicketId ?? []);
          branchByTicketId.set(id, branchCode);
          const tickets = [nextTicket, ...(old?.tickets ?? []).filter((row) => row.id !== id)];
          return { tickets, branchByTicketId };
        });
        setCompletedBump((n) => n + 1);
      } else {
        queryClient.setQueryData(activeKey, (old) => {
          if (!old) return old;
          return {
            tickets: old.tickets.map((row) => (row.id === id ? nextTicket : row)),
            branchByTicketId: old.branchByTicketId,
          };
        });
      }

      return { prevActive, prevDone };
    },
    onSuccess: async ({ status }) => {
      invalidate();
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["kitchen", "active"] }),
        queryClient.refetchQueries({ queryKey: ["kitchen", "done"] }),
        queryClient.refetchQueries({ queryKey: ["orders", branch?.code] }),
      ]);
      setCompletingId(null);
      if (status === "done") {
        setSelectedOrder(null);
        setNotice("Order completed — moved to Done (reprint available).");
      } else if (status === "cooking") {
        setNotice("Cooking started — ticket moved to Preparing.");
      } else if (status === "ready") {
        setNotice("Marked ready — awaiting pickup.");
      }
    },
    onError: (err: Error, _vars, context) => {
      if (context?.prevActive) {
        queryClient.setQueryData(
          ["kitchen", "active", branch?.code, kitchenBranchScope],
          context.prevActive,
        );
      }
      if (context?.prevDone) {
        queryClient.setQueryData(
          ["kitchen", "done", branch?.code, kitchenBranchScope],
          context.prevDone,
        );
      }
      setCompletingId(null);
      setNotice(err.message);
    },
  });

  const bumpMutation = useMutation({
    mutationFn: () => {
      if (monitoringView) {
        throw new Error("Select a store branch (e.g. POPS Blue Area) to bump kitchen priority.");
      }
      return bumpKitchenPriority(branch!.code);
    },
    onSuccess: () => {
      invalidate();
      setNotice("Oldest ticket bumped to priority.");
    },
    onError: (err: Error) => setNotice(err.message),
  });

  const isLoading = ordersQuery.isLoading || ticketsQuery.isLoading || doneTicketsQuery.isLoading;
  const isError = ordersQuery.isError || ticketsQuery.isError || doneTicketsQuery.isError;
  const errorMessage = (ordersQuery.error ?? ticketsQuery.error ?? doneTicketsQuery.error) as Error | null;

  if (!branch?.code) {
    return <p className={`text-sm ${mutedClass}`}>Select a branch to view kitchen orders.</p>;
  }

  function advanceTicket(order: UnifiedOrder): void {
    if (order.source !== "kitchen") return;
    const next = nextKitchenStatus(order.ticket.status);
    if (!next) return;
    setCompletingId(order.ticket.id);
    statusMutation.mutate({
      id: order.ticket.id,
      ticket: order.ticket,
      branchCode: ticketBranchById.get(order.ticket.id) ?? branch!.code,
      status: next,
    });
  }

  async function reprintOrder(order: UnifiedOrder): Promise<void> {
    const actorId = useSessionStore.getState().claims?.sub;
    const printedBy = formatSessionPrintName(actorId);

    if (order.source === "kitchen") {
      const branchCode =
        (view === "completed"
          ? doneTicketBranchById.get(order.ticket.id)
          : ticketBranchById.get(order.ticket.id)) ??
        (order.ticket.status === "done"
          ? doneTicketBranchById.get(order.ticket.id)
          : ticketBranchById.get(order.ticket.id)) ??
        branch!.code;
      const base = kitchenTicketToKotPrint(order.ticket, branch!.name, branchCode, {
        printedByName: printedBy,
      });
      const profile = resolveKotPrinter(branchCode, null, actorId, "kitchen");
      const result = await printKotDetailed(withPrinterProfile(base, profile));
      setNotice(
        result.ok
          ? `Order reprinted (KOT)${profile?.systemPrinterName ? ` → ${profile.systemPrinterName}` : profile?.name ? ` → ${profile.name}` : ""}.`
          : `Reprint failed: ${result.error ?? "assign a kitchen printer in Printer settings"}.`,
      );
      return;
    }

    const profile = resolveReceiptPrinter(branch!.code, actorId);
    const ok = await printBillAsync(branch!.name, branch!.code, order.bill, {
      systemPrinterName: profile?.systemPrinterName,
      printerName: profile?.name,
    });
    setNotice(
      ok
        ? `Bill reprinted${profile?.systemPrinterName ? ` → ${profile.systemPrinterName}` : profile?.name ? ` → ${profile.name}` : ""}.`
        : "Bill reprint failed — check receipt printer settings.",
    );
  }

  function renderCard(order: UnifiedOrder, column?: (typeof COLUMNS)[number]): JSX.Element {
    const ref = unifiedOrderRef(order);
    const guest = guestLabel(order);
    const count = itemCount(order);
    const total = unifiedOrderTotal(order) ?? unifiedOrderAmounts(order)?.total ?? null;
    const waitMins = order.source === "kitchen" ? order.ticket.mins : 0;
    const waitLabel = order.source === "kitchen" ? relativeWait(waitMins) : "—";
    const unpaid =
      order.source === "kitchen" || (order.source === "bill" && order.bill.status === "held");
    const busy = order.source === "kitchen" && statusMutation.isPending && completingId === order.ticket.id;
    const next = order.source === "kitchen" ? nextKitchenStatus(order.ticket.status) : null;
    const branchCode =
      order.source === "kitchen"
        ? (view === "completed"
            ? doneTicketBranchById.get(order.ticket.id)
            : ticketBranchById.get(order.ticket.id)) ?? null
        : null;

    return (
      <article
        key={order.id}
        className="group relative overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(15,23,42,0.1)] dark:border-slate-700 dark:bg-slate-900"
      >
        {column ? (
          <span className={`absolute inset-y-0 left-0 w-1.5 ${column.accent}`} aria-hidden />
        ) : null}
        <button
          type="button"
          className="w-full px-4 pb-3 pt-4 text-left"
          onClick={() => setSelectedOrder(order)}
        >
          <div className="flex items-start justify-between gap-3 pl-1.5">
            <div className="min-w-0">
              <p className="truncate font-mono text-[12px] font-semibold tracking-tight text-slate-800 dark:text-slate-100">
                #{ref}
              </p>
              <p className={`mt-1 text-[12px] ${mutedClass}`}>
                {waitLabel}
                <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
                {count} {count === 1 ? "item" : "items"}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {total != null ? `Rs ${total.toLocaleString()}` : "—"}
              </p>
              <span
                className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  unpaid
                    ? "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                }`}
              >
                {unpaid ? "Unpaid" : "Paid"}
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2.5 pl-1.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {initialsFrom(guest)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{guest}</p>
              <p className={`mt-0.5 flex items-center gap-1 text-[11px] ${mutedClass}`}>
                <ClockIcon />
                {unifiedOrderTable(order)}
                {order.source === "kitchen" && order.ticket.priority === "priority" ? (
                  <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                    Priority
                  </span>
                ) : null}
                {order.source === "kitchen" && isGuestQrTicket(order.ticket) ? (
                  <span className="ml-1 rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                    Guest QR
                  </span>
                ) : null}
              </p>
            </div>
          </div>

          <p className={`mt-3 line-clamp-2 pl-1.5 text-[12px] leading-relaxed ${mutedClass}`}>
            {kitchenItemsSummary(order)}
          </p>

          {monitoringView && branchCode ? (
            <p className="mt-2 pl-1.5 font-mono text-[10px] text-slate-400">{branchCode}</p>
          ) : null}
        </button>

        <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-3 pl-5 dark:border-slate-800">
          {view === "active" && order.source === "kitchen" && next && column?.actionLabel ? (
            <button
              type="button"
              disabled={statusMutation.isPending}
              onClick={() => advanceTicket(order)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-[12px] font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {busy ? "Updating…" : column.actionLabel}
            </button>
          ) : null}
          <button
            type="button"
            className={`rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-[12px] font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 ${
              column?.actionLabel && next ? "" : "flex-1"
            }`}
            onClick={() => void reprintOrder(order)}
          >
            Reprint
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="-mx-1 rounded-[28px] bg-[#f7f4ee] px-3 py-4 sm:px-5 dark:bg-slate-950/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
            Kitchen
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Orders
          </h1>
          <p className={`mt-1 text-sm ${mutedClass}`}>
            {activeOrders.length} active · Done for reprint · move left → right
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 shadow-sm dark:border-sky-500/30 dark:bg-slate-900 dark:text-sky-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500" />
            </span>
            Live updates
          </span>
          <Button
            type="button"
            variant="ghost"
            className="h-9 rounded-full px-3 text-xs"
            onClick={() => {
              void ordersQuery.refetch();
              void ticketsQuery.refetch();
              void doneTicketsQuery.refetch();
            }}
          >
            Refresh
          </Button>
          {view === "active" && !monitoringView ? (
            <Button
              type="button"
              className="h-9 rounded-full px-3 text-xs"
              disabled={bumpMutation.isPending || activeOrders.length === 0}
              onClick={() => bumpMutation.mutate()}
            >
              Bump priority
            </Button>
          ) : null}
        </div>
      </div>

      {isLoading ? <p className={`mt-3 text-xs ${mutedClass}`}>Loading…</p> : null}
      {isError ? (
        <p className="mt-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          {errorMessage?.message ?? "Could not load orders."}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          {notice}
        </p>
      ) : null}
      {monitoringView ? (
        <p className="mt-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-800 dark:text-sky-200">
          Monitoring view — showing kitchen tickets from all store branches. Use{" "}
          <span className="font-medium">Switch branch</span> to focus on one location.
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-3 rounded-[26px] border border-white/70 bg-white/90 p-2 shadow-[0_12px_40px_rgba(15,23,42,0.06)] backdrop-blur sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/80">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-[20px] px-3 py-2.5">
          <SearchIcon />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order # or customer…"
            className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
          />
        </label>
        <div className="flex shrink-0 gap-1 rounded-[20px] bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setView("active")}
            className={`rounded-[16px] px-3.5 py-2 text-xs font-semibold transition ${
              view === "active"
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
            }`}
          >
            Active
            <span
              className={`ml-1.5 inline-flex min-w-[1.25rem] justify-center rounded-full px-1.5 py-0.5 text-[10px] ${
                view === "active"
                  ? "bg-orange-500 text-white"
                  : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
              }`}
            >
              {activeOrders.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setView("completed")}
            className={`rounded-[16px] px-3.5 py-2 text-xs font-semibold transition ${
              view === "completed"
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
            }`}
          >
            History
            <span className="ml-1.5 inline-flex min-w-[1.25rem] justify-center rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {completedOrders.length}
            </span>
          </button>
        </div>
      </div>

      {view === "active" ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-4 xl:h-[calc(100vh-15rem)] xl:min-h-[28rem]">
          {COLUMNS.map((column) => {
            const rows = boardColumns[column.id];
            return (
              <section
                key={column.id}
                className="flex min-h-[28rem] flex-col rounded-[28px] bg-white/55 p-3 dark:bg-slate-900/40 xl:min-h-0 xl:h-full"
              >
                <header
                  className={`flex shrink-0 items-center justify-between gap-3 rounded-[22px] px-3.5 py-3 ${column.headerBg} ${column.headerText}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-2xl bg-white/70 shadow-sm">
                      <ColumnIcon kind={column.emptyIcon} />
                    </span>
                    <div>
                      <p className="text-sm font-bold">{column.title}</p>
                      <p className="text-[11px] opacity-70">{column.subtitle}</p>
                    </div>
                  </div>
                  <span className="grid h-7 min-w-7 place-items-center rounded-full bg-white/80 px-2 text-xs font-bold text-slate-700 shadow-sm">
                    {rows.length}
                  </span>
                </header>

                <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1 [scrollbar-gutter:stable]">
                  {rows.length === 0 ? (
                    <div className="flex min-h-[16rem] flex-col items-center justify-center rounded-[24px] border border-dashed border-slate-300/80 bg-white/40 px-6 text-center dark:border-slate-700 dark:bg-slate-950/30">
                      <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                        <ColumnIcon kind={column.emptyIcon} />
                      </span>
                      <p className={`max-w-[16rem] text-sm ${mutedClass}`}>{column.emptyText}</p>
                    </div>
                  ) : (
                    rows.map((order) => renderCard(order, column))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : filtered.length === 0 && !isLoading ? (
        <p className="mt-6 rounded-[24px] border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700">
          {completedOrders.length === 0
            ? "No completed orders yet. Advance Received → Preparing → Ready → Completed."
            : "No completed orders match your search."}
        </p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {filtered.map((order) => renderCard(order))}
        </div>
      )}

      {selectedOrder ? (
        <OrderDetailModal
          order={selectedOrder}
          branchName={branch.name}
          onClose={() => setSelectedOrder(null)}
        />
      ) : null}
    </div>
  );
}
