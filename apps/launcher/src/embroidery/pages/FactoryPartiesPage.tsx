import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createFactoryParty, fetchFactoryParties } from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterBySearch } from "../ui/EmbListFilters";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

export function FactoryPartiesPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [kind, setKind] = useState("customer");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [gstin, setGstin] = useState("");
  const [ntnCnic, setNtnCnic] = useState("");
  const [city, setCity] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [contactPersons, setContactPersons] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("Net 30");
  const [creditLimitPkr, setCreditLimitPkr] = useState("0");
  const [openingBalancePkr, setOpeningBalancePkr] = useState("0");
  const [rateType, setRateType] = useState("stitch");
  const [defaultStitchRatePkr, setDefaultStitchRatePkr] = useState("0");
  const [industrySegment, setIndustrySegment] = useState("garment");
  const [bankDetails, setBankDetails] = useState("");
  const [notes, setNotes] = useState("");
  const [filter, setFilter] = useState("");
  const [listSearch, setListSearch] = useState("");

  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "parties", branchId, filter],
    queryFn: () => fetchFactoryParties(branchId, filter || undefined),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createFactoryParty({
        branchId,
        kind,
        name: name.trim(),
        phone: phone.trim() || null,
        whatsapp: whatsapp.trim() || null,
        gstin: gstin.trim() || null,
        ntnCnic: ntnCnic.trim() || null,
        city: city.trim() || null,
        billingAddress: billingAddress.trim() || null,
        shippingAddress: shippingAddress.trim() || null,
        address: billingAddress.trim() || null,
        contactPersons: contactPersons.trim() || null,
        paymentTerms: paymentTerms.trim() || null,
        creditLimitPkr: Number(creditLimitPkr) || 0,
        openingBalancePkr: Number(openingBalancePkr) || 0,
        rateType,
        defaultStitchRatePkr: Number(defaultStitchRatePkr) || 0,
        industrySegment: industrySegment || null,
        bankDetails: bankDetails.trim() || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      setName("");
      setPhone("");
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const rows = (listQuery.data ?? []) as Array<Record<string, unknown> & { id: string }>;
  const filteredRows = filterBySearch(rows, listSearch, ["name", "code", "city", "phone", "gstin"]);

  return (
    <EmbPageShell
      title="Factory parties"
      subtitle="Full KYC, GST, rate cards, and hospitality/garment segments — not store POS customers."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <EmbPanel title="Add party">
        <EmbFormSections
          defaultOpenId="identity"
          sections={[
            {
              id: "identity",
              title: "Identity",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Kind">
                    <EmbSelect value={kind} onChange={(e) => setKind(e.target.value)}>
                      <option value="customer">Customer</option>
                      <option value="vendor">Vendor</option>
                      <option value="both">Both</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Name *">
                    <EmbInput value={name} onChange={(e) => setName(e.target.value)} />
                  </EmbField>
                  <EmbField label="Industry segment">
                    <EmbSelect value={industrySegment} onChange={(e) => setIndustrySegment(e.target.value)}>
                      <option value="garment">Garment</option>
                      <option value="saree">Saree / dress</option>
                      <option value="hospitality">Hospitality / hotel uniforms</option>
                      <option value="corporate">Corporate</option>
                      <option value="other">Other</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Phone">
                    <EmbInput value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </EmbField>
                  <EmbField label="WhatsApp">
                    <EmbInput value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
                  </EmbField>
                  <EmbField label="City">
                    <EmbInput value={city} onChange={(e) => setCity(e.target.value)} />
                  </EmbField>
                  <EmbField label="Contact persons">
                    <EmbInput value={contactPersons} onChange={(e) => setContactPersons(e.target.value)} placeholder="Name · role · phone" />
                  </EmbField>
                </div>
              ),
            },
            {
              id: "commercial",
              title: "Commercial / tax",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="GSTIN">
                    <EmbInput value={gstin} onChange={(e) => setGstin(e.target.value)} />
                  </EmbField>
                  <EmbField label="NTN / CNIC">
                    <EmbInput value={ntnCnic} onChange={(e) => setNtnCnic(e.target.value)} />
                  </EmbField>
                  <EmbField label="Payment terms">
                    <EmbInput value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} />
                  </EmbField>
                  <EmbField label="Credit limit (PKR)">
                    <EmbInput type="number" value={creditLimitPkr} onChange={(e) => setCreditLimitPkr(e.target.value)} />
                  </EmbField>
                  <EmbField label="Opening balance (PKR)">
                    <EmbInput type="number" value={openingBalancePkr} onChange={(e) => setOpeningBalancePkr(e.target.value)} />
                  </EmbField>
                  <EmbField label="Rate type">
                    <EmbSelect value={rateType} onChange={(e) => setRateType(e.target.value)}>
                      <option value="stitch">Per 1k stitches</option>
                      <option value="piece">Per piece</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Default stitch rate / 1k">
                    <EmbInput type="number" value={defaultStitchRatePkr} onChange={(e) => setDefaultStitchRatePkr(e.target.value)} />
                  </EmbField>
                  <EmbField label="Bank details">
                    <EmbInput value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} />
                  </EmbField>
                </div>
              ),
            },
            {
              id: "addresses",
              title: "Addresses & notes",
              children: (
                <div className="grid gap-3 sm:grid-cols-2">
                  <EmbField label="Billing address">
                    <EmbTextArea value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} />
                  </EmbField>
                  <EmbField label="Shipping address">
                    <EmbTextArea value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} />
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
          <EmbButton disabled={!name.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
            Save party
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel
        title="Party list"
        action={
          <EmbSelect value={filter} onChange={(e) => setFilter(e.target.value)} className="w-40">
            <option value="">All kinds</option>
            <option value="customer">Customers</option>
            <option value="vendor">Vendors</option>
          </EmbSelect>
        }
      >
        <EmbListFilters search={listSearch} onSearchChange={setListSearch} searchPlaceholder="Name, code, city…" />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No parties yet"
          rowKey={(r) => r.id}
          rows={filteredRows}
          columns={[
            { key: "code", header: "Code" },
            { key: "name", header: "Name" },
            { key: "kind", header: "Kind" },
            { key: "industrySegment", header: "Segment", render: (r) => String(r.industrySegment ?? "—") },
            { key: "city", header: "City", render: (r) => String(r.city ?? "—") },
            { key: "phone", header: "Phone", render: (r) => String(r.phone ?? "—") },
            { key: "gstin", header: "GSTIN", render: (r) => String(r.gstin ?? "—") },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}
