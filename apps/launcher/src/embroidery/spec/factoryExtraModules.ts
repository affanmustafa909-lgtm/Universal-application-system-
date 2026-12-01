export type FactoryExtraFieldType = "text" | "number" | "date" | "select" | "textarea";

export type FactoryExtraField = {
  key: string;
  label: string;
  type?: FactoryExtraFieldType;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
};

export type FactoryExtraModuleDef = {
  kind: string;
  path: string;
  title: string;
  subtitle: string;
  searchKeys: string[];
  statusKey?: string;
  statusOptions?: Array<{ value: string; label: string }>;
  dateKey?: string;
  columns: Array<{ key: string; header: string }>;
  fields: FactoryExtraField[];
};

export const factoryExtraModules: FactoryExtraModuleDef[] = [
  {
    kind: "purchase-orders",
    path: "embroidery/purchase-orders",
    title: "Purchase orders",
    subtitle: "Vendor POs for thread, fabric, frames, and consumables.",
    searchKeys: ["poNumber", "status", "notes"],
    statusKey: "status",
    statusOptions: [
      { value: "open", label: "Open" },
      { value: "partial", label: "Partial" },
      { value: "closed", label: "Closed" },
      { value: "cancelled", label: "Cancelled" },
    ],
    dateKey: "poDate",
    columns: [
      { key: "poNumber", header: "PO #" },
      { key: "poDate", header: "Date" },
      { key: "status", header: "Status" },
      { key: "amountPkr", header: "Amount" },
      { key: "expectedDate", header: "Expected" },
    ],
    fields: [
      { key: "poDate", label: "PO date", type: "date", required: true },
      { key: "expectedDate", label: "Expected date", type: "date" },
      { key: "amountPkr", label: "Amount (PKR)", type: "number" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "open", label: "Open" },
          { value: "partial", label: "Partial" },
          { value: "closed", label: "Closed" },
          { value: "cancelled", label: "Cancelled" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "purchase-receipts",
    path: "embroidery/purchase-receipts",
    title: "Purchase receipts / GRN",
    subtitle: "Goods receipt against purchase orders.",
    searchKeys: ["receiptNumber", "status", "notes"],
    statusKey: "status",
    statusOptions: [
      { value: "received", label: "Received" },
      { value: "partial", label: "Partial" },
      { value: "rejected", label: "Rejected" },
    ],
    dateKey: "receiptDate",
    columns: [
      { key: "receiptNumber", header: "Receipt #" },
      { key: "receiptDate", header: "Date" },
      { key: "status", header: "Status" },
      { key: "notes", header: "Notes" },
    ],
    fields: [
      { key: "receiptDate", label: "Receipt date", type: "date", required: true },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "received", label: "Received" },
          { value: "partial", label: "Partial" },
          { value: "rejected", label: "Rejected" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "defect-returns",
    path: "embroidery/defect-returns",
    title: "Defect / returns",
    subtitle: "Party or operator defect claims and return notes.",
    searchKeys: ["returnNumber", "defectCode", "status", "notes"],
    statusKey: "status",
    statusOptions: [
      { value: "open", label: "Open" },
      { value: "resolved", label: "Resolved" },
      { value: "credited", label: "Credited" },
    ],
    dateKey: "returnDate",
    columns: [
      { key: "returnNumber", header: "Return #" },
      { key: "returnDate", header: "Date" },
      { key: "claimSide", header: "Claim" },
      { key: "qty", header: "Qty" },
      { key: "amountPkr", header: "Amount" },
      { key: "status", header: "Status" },
    ],
    fields: [
      { key: "returnDate", label: "Return date", type: "date", required: true },
      {
        key: "claimSide",
        label: "Claim side",
        type: "select",
        options: [
          { value: "party", label: "Party" },
          { value: "operator", label: "Operator" },
          { value: "vendor", label: "Vendor" },
        ],
      },
      { key: "qty", label: "Qty", type: "number" },
      { key: "defectCode", label: "Defect code", type: "text" },
      { key: "amountPkr", label: "Amount (PKR)", type: "number" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "open", label: "Open" },
          { value: "resolved", label: "Resolved" },
          { value: "credited", label: "Credited" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "handwork-issue",
    path: "embroidery/handwork-issue",
    title: "Handwork issue",
    subtitle: "Issue pieces to karigar / handwork vendors.",
    searchKeys: ["issueNumber", "status", "notes"],
    statusKey: "status",
    statusOptions: [
      { value: "issued", label: "Issued" },
      { value: "partial", label: "Partial return" },
      { value: "closed", label: "Closed" },
    ],
    dateKey: "issueDate",
    columns: [
      { key: "issueNumber", header: "Issue #" },
      { key: "issueDate", header: "Date" },
      { key: "qty", header: "Qty" },
      { key: "ratePkr", header: "Rate" },
      { key: "status", header: "Status" },
    ],
    fields: [
      { key: "issueDate", label: "Issue date", type: "date", required: true },
      { key: "dueDate", label: "Due date", type: "date" },
      { key: "qty", label: "Qty", type: "number" },
      { key: "ratePkr", label: "Rate (PKR)", type: "number" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "issued", label: "Issued" },
          { value: "partial", label: "Partial return" },
          { value: "closed", label: "Closed" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "handwork-return",
    path: "embroidery/handwork-return",
    title: "Handwork return",
    subtitle: "Receive finished handwork with loss tracking.",
    searchKeys: ["returnNumber", "status", "notes"],
    statusKey: "status",
    statusOptions: [
      { value: "received", label: "Received" },
      { value: "qc_hold", label: "QC hold" },
      { value: "closed", label: "Closed" },
    ],
    dateKey: "returnDate",
    columns: [
      { key: "returnNumber", header: "Return #" },
      { key: "returnDate", header: "Date" },
      { key: "qty", header: "Qty" },
      { key: "lossQty", header: "Loss" },
      { key: "status", header: "Status" },
    ],
    fields: [
      { key: "returnDate", label: "Return date", type: "date", required: true },
      { key: "qty", label: "Qty", type: "number" },
      { key: "lossQty", label: "Loss qty", type: "number" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "received", label: "Received" },
          { value: "qc_hold", label: "QC hold" },
          { value: "closed", label: "Closed" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "attendance",
    path: "embroidery/attendance",
    title: "Operator attendance",
    subtitle: "Daily shift attendance for factory operators.",
    searchKeys: ["operatorId", "shift", "status", "notes"],
    statusKey: "status",
    statusOptions: [
      { value: "present", label: "Present" },
      { value: "absent", label: "Absent" },
      { value: "half", label: "Half day" },
      { value: "leave", label: "Leave" },
    ],
    dateKey: "attendDate",
    columns: [
      { key: "attendDate", header: "Date" },
      { key: "operatorId", header: "Operator" },
      { key: "shift", header: "Shift" },
      { key: "status", header: "Status" },
      { key: "hours", header: "Hours" },
    ],
    fields: [
      { key: "operatorId", label: "Operator *", type: "text", required: true },
      { key: "attendDate", label: "Date", type: "date", required: true },
      {
        key: "shift",
        label: "Shift",
        type: "select",
        options: [
          { value: "day", label: "Day" },
          { value: "night", label: "Night" },
          { value: "general", label: "General" },
        ],
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "present", label: "Present" },
          { value: "absent", label: "Absent" },
          { value: "half", label: "Half day" },
          { value: "leave", label: "Leave" },
        ],
      },
      { key: "hours", label: "Hours", type: "number" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "leave",
    path: "embroidery/leave",
    title: "Leave register",
    subtitle: "Casual / sick / unpaid leave for operators.",
    searchKeys: ["operatorId", "leaveType", "status", "notes"],
    statusKey: "status",
    statusOptions: [
      { value: "approved", label: "Approved" },
      { value: "pending", label: "Pending" },
      { value: "rejected", label: "Rejected" },
    ],
    dateKey: "fromDate",
    columns: [
      { key: "operatorId", header: "Operator" },
      { key: "fromDate", header: "From" },
      { key: "toDate", header: "To" },
      { key: "leaveType", header: "Type" },
      { key: "status", header: "Status" },
    ],
    fields: [
      { key: "operatorId", label: "Operator *", type: "text", required: true },
      { key: "fromDate", label: "From", type: "date", required: true },
      { key: "toDate", label: "To", type: "date" },
      {
        key: "leaveType",
        label: "Leave type",
        type: "select",
        options: [
          { value: "casual", label: "Casual" },
          { value: "sick", label: "Sick" },
          { value: "unpaid", label: "Unpaid" },
          { value: "annual", label: "Annual" },
        ],
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "approved", label: "Approved" },
          { value: "pending", label: "Pending" },
          { value: "rejected", label: "Rejected" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "thread-consumption",
    path: "embroidery/thread-consumption",
    title: "Thread consumption",
    subtitle: "Track cone / meter usage by design or job.",
    searchKeys: ["unit", "notes", "jobId", "designId"],
    dateKey: "entryDate",
    columns: [
      { key: "entryDate", header: "Date" },
      { key: "qty", header: "Qty" },
      { key: "unit", header: "Unit" },
      { key: "notes", header: "Notes" },
    ],
    fields: [
      { key: "entryDate", label: "Date", type: "date", required: true },
      { key: "qty", label: "Qty", type: "number", required: true },
      {
        key: "unit",
        label: "Unit",
        type: "select",
        options: [
          { value: "cone", label: "Cone" },
          { value: "meter", label: "Meter" },
          { value: "gram", label: "Gram" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "stitch-rates",
    path: "embroidery/stitch-rates",
    title: "Stitch rate cards",
    subtitle: "Rate per 1k stitches by head arrangement / work type.",
    searchKeys: ["code", "name", "workType", "headArrangement"],
    statusKey: "active",
    statusOptions: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ],
    columns: [
      { key: "code", header: "Code" },
      { key: "name", header: "Name" },
      { key: "headArrangement", header: "Heads" },
      { key: "workType", header: "Work" },
      { key: "ratePer1kPkr", header: "Rate/1k" },
      { key: "active", header: "Active" },
    ],
    fields: [
      { key: "name", label: "Name *", type: "text", required: true },
      { key: "headArrangement", label: "Head arrangement", type: "text", placeholder: "1-7-11-B" },
      {
        key: "workType",
        label: "Work type",
        type: "select",
        options: [
          { value: "flat", label: "Flat" },
          { value: "3d", label: "3D" },
          { value: "applique", label: "Applique" },
          { value: "sequin", label: "Sequin" },
        ],
      },
      { key: "ratePer1kPkr", label: "Rate per 1k (PKR)", type: "number" },
      {
        key: "active",
        label: "Active",
        type: "select",
        options: [
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "job-out",
    path: "embroidery/job-out",
    title: "Job-out / subcontract",
    subtitle: "Send process work to outside vendors.",
    searchKeys: ["outNumber", "processName", "status", "notes"],
    statusKey: "status",
    statusOptions: [
      { value: "out", label: "Out" },
      { value: "partial", label: "Partial in" },
      { value: "closed", label: "Closed" },
    ],
    dateKey: "outDate",
    columns: [
      { key: "outNumber", header: "Out #" },
      { key: "outDate", header: "Date" },
      { key: "processName", header: "Process" },
      { key: "qty", header: "Qty" },
      { key: "status", header: "Status" },
    ],
    fields: [
      { key: "outDate", label: "Out date", type: "date", required: true },
      { key: "dueDate", label: "Due date", type: "date" },
      { key: "processName", label: "Process", type: "text", placeholder: "embroidery / washing / packing" },
      { key: "qty", label: "Qty", type: "number" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "out", label: "Out" },
          { value: "partial", label: "Partial in" },
          { value: "closed", label: "Closed" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "expenses",
    path: "embroidery/expenses",
    title: "Factory expenses",
    subtitle: "Cash / bank expenses for factory operations.",
    searchKeys: ["narration", "category", "vendorName", "status"],
    statusKey: "status",
    statusOptions: [
      { value: "draft", label: "Draft" },
      { value: "posted", label: "Posted" },
    ],
    dateKey: "expenseDate",
    columns: [
      { key: "expenseDate", header: "Date" },
      { key: "category", header: "Category" },
      { key: "amountPkr", header: "Amount" },
      { key: "payMode", header: "Mode" },
      { key: "status", header: "Status" },
      { key: "narration", header: "Narration" },
    ],
    fields: [
      { key: "expenseDate", label: "Date", type: "date", required: true },
      { key: "category", label: "Category", type: "text", placeholder: "electricity / transport / misc" },
      { key: "amountPkr", label: "Amount (PKR)", type: "number", required: true },
      {
        key: "payMode",
        label: "Pay mode",
        type: "select",
        options: [
          { value: "cash", label: "Cash" },
          { value: "bank", label: "Bank" },
          { value: "jazzcash", label: "JazzCash" },
        ],
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "draft", label: "Draft" },
          { value: "posted", label: "Posted" },
        ],
      },
      { key: "vendorName", label: "Vendor name", type: "text" },
      { key: "narration", label: "Narration", type: "textarea" },
    ],
  },
  {
    kind: "maintenance-logs",
    path: "embroidery/maintenance-logs",
    title: "Machine maintenance",
    subtitle: "Preventive and breakdown service logs.",
    searchKeys: ["serviceType", "notes", "status"],
    statusKey: "status",
    statusOptions: [
      { value: "open", label: "Open" },
      { value: "completed", label: "Completed" },
      { value: "overdue", label: "Overdue" },
    ],
    dateKey: "serviceDate",
    columns: [
      { key: "serviceDate", header: "Date" },
      { key: "serviceType", header: "Type" },
      { key: "costPkr", header: "Cost" },
      { key: "nextDueDate", header: "Next due" },
      { key: "status", header: "Status" },
    ],
    fields: [
      { key: "serviceDate", label: "Service date", type: "date", required: true },
      {
        key: "serviceType",
        label: "Service type",
        type: "select",
        options: [
          { value: "preventive", label: "Preventive" },
          { value: "breakdown", label: "Breakdown" },
          { value: "calibration", label: "Calibration" },
        ],
      },
      { key: "costPkr", label: "Cost (PKR)", type: "number" },
      { key: "nextDueDate", label: "Next due", type: "date" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "open", label: "Open" },
          { value: "completed", label: "Completed" },
          { value: "overdue", label: "Overdue" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "salary-slips",
    path: "embroidery/salary-slips",
    title: "Salary slips",
    subtitle: "Monthly operator salary with advances and cuts.",
    searchKeys: ["periodMonth", "status", "notes", "operatorId"],
    statusKey: "status",
    statusOptions: [
      { value: "draft", label: "Draft" },
      { value: "paid", label: "Paid" },
    ],
    columns: [
      { key: "periodMonth", header: "Month" },
      { key: "operatorId", header: "Operator" },
      { key: "grossPkr", header: "Gross" },
      { key: "advancesPkr", header: "Advances" },
      { key: "netPkr", header: "Net" },
      { key: "status", header: "Status" },
    ],
    fields: [
      { key: "operatorId", label: "Operator *", type: "text", required: true },
      { key: "periodMonth", label: "Period (YYYY-MM)", type: "text", placeholder: "2026-11" },
      { key: "grossPkr", label: "Gross (PKR)", type: "number" },
      { key: "advancesPkr", label: "Advances (PKR)", type: "number" },
      { key: "bonusPkr", label: "Bonus (PKR)", type: "number" },
      { key: "cutsPkr", label: "Cuts (PKR)", type: "number" },
      { key: "netPkr", label: "Net (PKR)", type: "number" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "draft", label: "Draft" },
          { value: "paid", label: "Paid" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "eway-records",
    path: "embroidery/eway-records",
    title: "E-way / transport",
    subtitle: "Transport and e-way bill records for CN / deliveries.",
    searchKeys: ["ewayNumber", "docRef", "vehicle", "status"],
    statusKey: "status",
    statusOptions: [
      { value: "active", label: "Active" },
      { value: "expired", label: "Expired" },
      { value: "cancelled", label: "Cancelled" },
    ],
    dateKey: "ewayDate",
    columns: [
      { key: "ewayNumber", header: "E-way #" },
      { key: "ewayDate", header: "Date" },
      { key: "docType", header: "Doc type" },
      { key: "vehicle", header: "Vehicle" },
      { key: "amountPkr", header: "Amount" },
      { key: "status", header: "Status" },
    ],
    fields: [
      { key: "ewayDate", label: "Date", type: "date", required: true },
      {
        key: "docType",
        label: "Doc type",
        type: "select",
        options: [
          { value: "outward_cn", label: "Outward CN" },
          { value: "inward_cn", label: "Inward CN" },
          { value: "invoice", label: "Invoice" },
        ],
      },
      { key: "docRef", label: "Doc ref", type: "text" },
      { key: "vehicle", label: "Vehicle", type: "text" },
      { key: "amountPkr", label: "Amount (PKR)", type: "number" },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: [
          { value: "active", label: "Active" },
          { value: "expired", label: "Expired" },
          { value: "cancelled", label: "Cancelled" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    kind: "brokers",
    path: "embroidery/brokers",
    title: "Broker masters",
    subtitle: "Commission brokers linked to party business.",
    searchKeys: ["code", "name", "phone"],
    statusKey: "active",
    statusOptions: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ],
    columns: [
      { key: "code", header: "Code" },
      { key: "name", header: "Name" },
      { key: "phone", header: "Phone" },
      { key: "commissionPct", header: "Comm %" },
      { key: "active", header: "Active" },
    ],
    fields: [
      { key: "name", label: "Name *", type: "text", required: true },
      { key: "phone", label: "Phone", type: "text" },
      { key: "commissionPct", label: "Commission %", type: "number" },
      {
        key: "active",
        label: "Active",
        type: "select",
        options: [
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ],
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
];

export function getFactoryExtraModule(kind: string): FactoryExtraModuleDef | undefined {
  return factoryExtraModules.find((m) => m.kind === kind);
}
