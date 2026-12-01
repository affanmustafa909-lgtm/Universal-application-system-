import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";
import { createFactoryExtra, fetchFactoryExtra, fetchFactoryOperators } from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { getFactoryExtraModule, type FactoryExtraField } from "../spec/factoryExtraModules";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";
import {
  EmbListFilters,
  filterByDateRange,
  filterBySearch,
  filterByStatus,
} from "../ui/EmbListFilters";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
} from "../ui/EmbUi";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultValues(fields: FactoryExtraField[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    if (f.type === "date") out[f.key] = todayIso();
    else if (f.type === "number") out[f.key] = f.key.includes("qty") || f.key === "hours" ? "1" : "0";
    else if (f.type === "select" && f.options?.[0]) out[f.key] = f.options[0].value;
    else out[f.key] = "";
  }
  return out;
}

function FieldControl({
  field,
  value,
  onChange,
  operators,
}: {
  field: FactoryExtraField;
  value: string;
  onChange: (v: string) => void;
  operators: Array<{ id: string; name: string; code: string }>;
}): JSX.Element {
  if (field.key === "operatorId" && operators.length > 0) {
    return (
      <EmbSelect value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select operator</option>
        {operators.map((o) => (
          <option key={o.id} value={o.id}>
            {o.code} — {o.name}
          </option>
        ))}
      </EmbSelect>
    );
  }
  if (field.type === "textarea") {
    return <EmbTextArea value={value} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} />;
  }
  if (field.type === "select") {
    return (
      <EmbSelect value={value} onChange={(e) => onChange(e.target.value)}>
        {(field.options ?? []).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </EmbSelect>
    );
  }
  return (
    <EmbInput
      type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.placeholder}
    />
  );
}

export function FactoryExtraModulePage(): JSX.Element {
  const { kind: kindParam } = useParams<{ kind: string }>();
  const location = useLocation();
  const kind = kindParam || location.pathname.split("/").filter(Boolean).pop() || "";
  const def = getFactoryExtraModule(kind);
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [values, setValues] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    if (def) {
      setValues(defaultValues(def.fields));
      setSearch("");
      setStatus("");
      setDateFrom("");
      setDateTo("");
    }
  }, [def]);

  const needsOperators = Boolean(
    def?.fields.some((f) => f.key === "operatorId") ||
      def?.columns.some((c) => c.key === "operatorId"),
  );
  const opsQuery = useQuery({
    queryKey: ["embroidery", "factory", "operators", branchId],
    enabled: needsOperators,
    queryFn: () => fetchFactoryOperators(branchId),
  });
  const operators = (opsQuery.data ?? []) as Array<{ id: string; name: string; code: string }>;

  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "extra", kind, branchId],
    enabled: Boolean(def),
    queryFn: () => fetchFactoryExtra(kind, branchId),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      if (!def) throw new Error("Unknown module");
      const payload: Record<string, unknown> = {};
      for (const f of def.fields) {
        const raw = (values[f.key] ?? "").trim();
        if (!raw) continue;
        if (f.type === "number") payload[f.key] = Number(raw) || 0;
        else payload[f.key] = raw;
      }
      return createFactoryExtra(kind, { branchId, payload });
    },
    onSuccess: () => {
      if (def) setValues(defaultValues(def.fields));
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const rows = useMemo(() => {
    let list = (listQuery.data ?? []) as Array<Record<string, unknown> & { id: string }>;
    if (!def) return list;
    list = filterBySearch(list, search, def.searchKeys);
    if (def.statusKey) list = filterByStatus(list, status, def.statusKey);
    if (def.dateKey) list = filterByDateRange(list, def.dateKey, dateFrom, dateTo);
    return list;
  }, [listQuery.data, def, search, status, dateFrom, dateTo]);

  if (!def) {
    return <Navigate to="/pops/embroidery/dashboard" replace />;
  }

  const canSave = def.fields
    .filter((f) => f.required)
    .every((f) => String(values[f.key] ?? "").trim().length > 0);

  return (
    <EmbPageShell
      title={def.title}
      subtitle={def.subtitle}
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <EmbPanel title={`Add — ${def.title}`}>
        <EmbFormSections
          defaultOpenId="main"
          sections={[
            {
              id: "main",
              title: "Details",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {def.fields.map((f) => (
                    <EmbField key={f.key} label={f.key === "operatorId" ? "Operator *" : f.label}>
                      <FieldControl
                        field={f}
                        value={values[f.key] ?? ""}
                        onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))}
                        operators={operators}
                      />
                    </EmbField>
                  ))}
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton disabled={!canSave || createMutation.isPending} onClick={() => createMutation.mutate()}>
            Save
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title={`${def.title} list`}>
        <EmbListFilters
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={`Search ${def.title.toLowerCase()}…`}
          status={status}
          onStatusChange={def.statusKey ? setStatus : undefined}
          statusOptions={
            def.statusOptions ??
            (def.statusKey
              ? [
                  { value: "open", label: "Open" },
                  { value: "closed", label: "Closed" },
                  { value: "posted", label: "Posted" },
                  { value: "draft", label: "Draft" },
                ]
              : undefined)
          }
          dateFrom={dateFrom}
          dateTo={dateTo}
          onDateFromChange={def.dateKey ? setDateFrom : undefined}
          onDateToChange={def.dateKey ? setDateTo : undefined}
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty={`No ${def.title.toLowerCase()} yet`}
          rowKey={(r) => String(r.id)}
          rows={rows}
          columns={def.columns.map((c) => ({
            key: c.key,
            header: c.header,
            render: (r: Record<string, unknown>) => {
              if (c.key === "operatorId") {
                const id = String(r[c.key] ?? "");
                if (!id) return "—";
                const op = operators.find((o) => o.id === id);
                if (op) return `${op.code} — ${op.name}`;
                return `Unknown operator (${id.slice(0, 8)}…)`;
              }
              return String(r[c.key] ?? "—");
            },
          }))}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}
