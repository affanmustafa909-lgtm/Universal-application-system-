import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { EmbroideryMachineStatus } from "@platform/contracts";
import { createEmbroideryMachine, fetchEmbroideryMachines } from "../api/embroidery";
import { fetchFactoryOperators } from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbListFilters, filterBySearch, filterByStatus } from "../ui/EmbListFilters";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
  EmbStatusBadge,
} from "../ui/EmbUi";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

const STATUSES: EmbroideryMachineStatus[] = ["idle", "running", "maintenance", "offline"];

export function MachinesPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [heads, setHeads] = useState("12");
  const [status, setStatus] = useState<EmbroideryMachineStatus>("idle");
  const [brand, setBrand] = useState("Tajima");
  const [model, setModel] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [needlesPerHead, setNeedlesPerHead] = useState("15");
  const [maxRpm, setMaxRpm] = useState("1000");
  const [hoopSizes, setHoopSizes] = useState("12cm, 15cm, 18cm");
  const [attachments, setAttachments] = useState("sequin, cording");
  const [powerStatus, setPowerStatus] = useState("ok");
  const [feedStatus, setFeedStatus] = useState("ok");
  const [beamBufferNotes, setBeamBufferNotes] = useState("");
  const [locationBay, setLocationBay] = useState("");
  const [factoryOperatorId, setFactoryOperatorId] = useState("");
  const [lastServiceDate, setLastServiceDate] = useState("");
  const [nextServiceDate, setNextServiceDate] = useState("");
  const [runHours, setRunHours] = useState("0");
  const [stitchCounter, setStitchCounter] = useState("0");
  const [notes, setNotes] = useState("");
  const [listSearch, setListSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const listQuery = useQuery({
    queryKey: ["embroidery", "machines", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryMachines(branchId),
  });
  const opsQuery = useQuery({
    queryKey: ["embroidery", "factory", "operators", branchId],
    queryFn: () => fetchFactoryOperators(branchId),
  });
  const operators = (opsQuery.data ?? []) as Array<{ id: string; name: string; code: string }>;

  const createMutation = useMutation({
    mutationFn: () =>
      createEmbroideryMachine({
        branchId: branchId!,
        code: code.trim(),
        name: name.trim(),
        heads: Math.max(1, Number(heads) || 1),
        status,
        brand: brand.trim() || null,
        model: model.trim() || null,
        serialNumber: serialNumber.trim() || null,
        needlesPerHead: Math.max(1, Number(needlesPerHead) || 15),
        maxRpm: Math.max(0, Number(maxRpm) || 0),
        hoopSizes: hoopSizes.trim() || null,
        attachments: attachments.trim() || null,
        powerStatus: powerStatus as "ok" | "fault" | "off",
        feedStatus: feedStatus as "ok" | "low" | "jam" | "off",
        beamBufferNotes: beamBufferNotes.trim() || null,
        locationBay: locationBay.trim() || null,
        factoryOperatorId: factoryOperatorId || null,
        lastServiceDate: lastServiceDate || null,
        nextServiceDate: nextServiceDate || null,
        runHours: Number(runHours) || 0,
        stitchCounter: Number(stitchCounter) || 0,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["machines"]);
      setCode("");
      setName("");
      void listQuery.refetch();
    },
  });

  const machineRows = (listQuery.data ?? []) as Array<Record<string, unknown> & { id: string }>;
  const filteredMachineRows = filterByStatus(
    filterBySearch(machineRows, listSearch, ["code", "name", "brand", "model", "locationBay"]),
    filterStatus,
    "status",
  );

  return (
    <EmbPageShell
      title="Machines"
      subtitle="Full machine specs — heads, needles, feed/power, service timers, bay assignment."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <EmbPanel title="Register machine">
        <EmbFormSections
          sections={[
            {
              id: "identity",
              title: "Identity",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <EmbField label="Code *">
                    <EmbInput value={code} onChange={(e) => setCode(e.target.value)} placeholder="M-01" />
                  </EmbField>
                  <EmbField label="Name *">
                    <EmbInput value={name} onChange={(e) => setName(e.target.value)} />
                  </EmbField>
                  <EmbField label="Brand">
                    <EmbInput value={brand} onChange={(e) => setBrand(e.target.value)} />
                  </EmbField>
                  <EmbField label="Model">
                    <EmbInput value={model} onChange={(e) => setModel(e.target.value)} />
                  </EmbField>
                  <EmbField label="Serial">
                    <EmbInput value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} />
                  </EmbField>
                  <EmbField label="Bay / location">
                    <EmbInput value={locationBay} onChange={(e) => setLocationBay(e.target.value)} />
                  </EmbField>
                  <EmbField label="Status">
                    <EmbSelect value={status} onChange={(e) => setStatus(e.target.value as EmbroideryMachineStatus)}>
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Assigned operator">
                    <EmbSelect value={factoryOperatorId} onChange={(e) => setFactoryOperatorId(e.target.value)}>
                      <option value="">—</option>
                      {operators.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.code} · {o.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                </div>
              ),
            },
            {
              id: "specs",
              title: "Specs & feed",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <EmbField label="Heads">
                    <EmbInput type="number" value={heads} onChange={(e) => setHeads(e.target.value)} />
                  </EmbField>
                  <EmbField label="Needles / head">
                    <EmbInput type="number" value={needlesPerHead} onChange={(e) => setNeedlesPerHead(e.target.value)} />
                  </EmbField>
                  <EmbField label="Max RPM">
                    <EmbInput type="number" value={maxRpm} onChange={(e) => setMaxRpm(e.target.value)} />
                  </EmbField>
                  <EmbField label="Hoop sizes">
                    <EmbInput value={hoopSizes} onChange={(e) => setHoopSizes(e.target.value)} />
                  </EmbField>
                  <EmbField label="Attachments">
                    <EmbInput value={attachments} onChange={(e) => setAttachments(e.target.value)} />
                  </EmbField>
                  <EmbField label="Power">
                    <EmbSelect value={powerStatus} onChange={(e) => setPowerStatus(e.target.value)}>
                      <option value="ok">OK</option>
                      <option value="fault">Fault</option>
                      <option value="off">Off</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Thread / wire feed">
                    <EmbSelect value={feedStatus} onChange={(e) => setFeedStatus(e.target.value)}>
                      <option value="ok">OK</option>
                      <option value="low">Low</option>
                      <option value="jam">Jam</option>
                      <option value="off">Off</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Beam / buffer notes">
                    <EmbInput value={beamBufferNotes} onChange={(e) => setBeamBufferNotes(e.target.value)} />
                  </EmbField>
                </div>
              ),
            },
            {
              id: "service",
              title: "Service & counters",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <EmbField label="Last service">
                    <EmbInput type="date" value={lastServiceDate} onChange={(e) => setLastServiceDate(e.target.value)} />
                  </EmbField>
                  <EmbField label="Next service due">
                    <EmbInput type="date" value={nextServiceDate} onChange={(e) => setNextServiceDate(e.target.value)} />
                  </EmbField>
                  <EmbField label="Run hours">
                    <EmbInput type="number" value={runHours} onChange={(e) => setRunHours(e.target.value)} />
                  </EmbField>
                  <EmbField label="Stitch counter">
                    <EmbInput type="number" value={stitchCounter} onChange={(e) => setStitchCounter(e.target.value)} />
                  </EmbField>
                  <EmbField label="Notes">
                    <EmbTextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </EmbField>
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton
            disabled={!branchId || !code.trim() || !name.trim() || createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            Save machine
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Machine list">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Code, name, bay…"
          status={filterStatus}
          onStatusChange={setFilterStatus}
          statusOptions={STATUSES.map((s) => ({ value: s, label: s }))}
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No machines"
          rowKey={(r) => r.id}
          rows={filteredMachineRows}
        columns={[
          { key: "code", header: "Code" },
          { key: "name", header: "Name" },
          { key: "brand", header: "Brand", render: (r) => String(r.brand ?? "—") },
          { key: "heads", header: "Heads" },
          { key: "needlesPerHead", header: "Needles", render: (r) => String(r.needlesPerHead ?? "—") },
          {
            key: "status",
            header: "Status",
            render: (r) => <EmbStatusBadge status={String(r.status)} />,
          },
          { key: "locationBay", header: "Bay", render: (r) => String(r.locationBay ?? "—") },
          { key: "feedStatus", header: "Feed", render: (r) => String(r.feedStatus ?? "—") },
        ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}
