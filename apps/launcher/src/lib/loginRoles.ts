import { POPS_ROLE_TEMPLATES, type PopsRole } from "@platform/contracts";
import type { BusinessSystemId } from "./businessSystems";

export type LoginRoleOption = {
  id: PopsRole;
  label: string;
  description: string;
  /** Suggested demo email for local seeds (optional). */
  demoEmail?: string;
};

const POPS_ROLES: readonly PopsRole[] = [
  "admin",
  "manager",
  "cashier",
  "waiter",
  "kitchen",
  "accountant",
  "hr",
  "rider",
  "teacher",
  "student",
  "parent",
  "digitizer",
  "machine_operator",
  "qc",
  "production_manager",
];

function isPopsRole(value: string | undefined | null): value is PopsRole {
  return Boolean(value && (POPS_ROLES as readonly string[]).includes(value));
}

const STAFF_DESCRIPTIONS: Partial<Record<Exclude<PopsRole, "admin">, string>> = {
  manager: "Branch operations, inventory, and floor oversight",
  cashier: "POS checkout, payments, and cash drawer",
  waiter: "Table service and kitchen tickets",
  kitchen: "Pending orders / KOT display",
  accountant: "Accounting, ledgers, and closing reports",
  hr: "Employees, attendance, and payroll",
  rider: "Delivery orders and rider mobile access",
  teacher: "Classes, attendance, assignments, and marks",
  student: "Own timetable, attendance, fees, and results",
  parent: "Linked children attendance, fees, and results",
  digitizer: "Design digitizing and file prep",
  machine_operator: "Machine operation and job progress",
  qc: "QC, materials, and floor operations",
  production_manager: "Jobs, machines, and production board oversight",
};

const DEMO_EMAIL: Partial<Record<PopsRole, string>> = {
  admin: "admin.restaurant@pops.demo",
  manager: "manager1@platform.local",
  cashier: "cashier1@platform.local",
  waiter: "waiter1@platform.local",
  kitchen: "kitchen1@platform.local",
  accountant: "accountant1@platform.local",
  hr: "hr1@platform.local",
  rider: "rider1@platform.local",
  teacher: "teacher.education@pops.demo",
  student: "student.education@pops.demo",
  parent: "parent.education@pops.demo",
};

/** Demo password matching Railway / production seed (SEED_USER_PASSWORD). */
export const DEMO_OWNER_PASSWORD = "Owner@12345";
/** Demo staff password matching Railway / production seed (Staff@12345). */
export const DEMO_STAFF_PASSWORD = "Staff@12345";
export const DEMO_SUPER_ADMIN_EMAIL = "superadmin@pops.platform";
export const DEMO_SUPER_ADMIN_PASSWORD = "Owner@12345";

const DEMO_ADMIN_EMAIL_BY_SYSTEM: Record<BusinessSystemId, string> = {
  restaurant: "admin.restaurant@pops.demo",
  "ice-cream-bar": "admin.icecream@pops.demo",
  pharmacy: "admin.pharmacy@pops.demo",
  distribution: "admin.distribution@pops.demo",
  "general-store": "admin.store@pops.demo",
  education: "admin.education@pops.demo",
  mobizone: "admin.mobizone@pops.demo",
  embroidery: "admin.embroidery@factory.demo",
  taqreeb: "admin.taqreeb@hall.demo",
};

function restaurantStaff(): LoginRoleOption[] {
  const byId = Object.fromEntries(POPS_ROLE_TEMPLATES.map((r) => [r.id, r.label])) as Record<
    PopsRole,
    string
  >;
  return (["manager", "cashier", "waiter", "kitchen", "accountant", "hr", "rider"] as const).map(
    (id) => ({
      id,
      label: id === "kitchen" ? "Pending orders" : (byId[id] ?? id),
      description: STAFF_DESCRIPTIONS[id] ?? `${id} access`,
      demoEmail: DEMO_EMAIL[id],
    }),
  );
}

export function loginRolesForSystem(systemId: BusinessSystemId): {
  admin: LoginRoleOption;
  staff: LoginRoleOption[];
} {
  if (systemId === "pharmacy") {
    return {
      admin: {
        id: "admin",
        label: "Admin",
        description: "Full pharmacy control, users, and inventory",
        demoEmail: DEMO_ADMIN_EMAIL_BY_SYSTEM.pharmacy,
      },
      staff: [
        {
          id: "manager",
          label: "Manager",
          description: STAFF_DESCRIPTIONS.manager,
          demoEmail: DEMO_EMAIL.manager,
        },
        {
          id: "cashier",
          label: "Cashier",
          description: STAFF_DESCRIPTIONS.cashier,
          demoEmail: DEMO_EMAIL.cashier,
        },
        {
          id: "accountant",
          label: "Pharmacist",
          description: "Dispensing and clinical pharmacy workflows",
          demoEmail: DEMO_EMAIL.accountant,
        },
        {
          id: "hr",
          label: "Inventory manager",
          description: "Stock, purchases, and expiry",
          demoEmail: DEMO_EMAIL.hr,
        },
      ],
    };
  }

  if (systemId === "distribution") {
    return {
      admin: {
        id: "admin",
        label: "Admin",
        description: "Full medical distribution control",
        demoEmail: DEMO_ADMIN_EMAIL_BY_SYSTEM.distribution,
      },
      staff: [
        {
          id: "manager",
          label: "Manager",
          description: "Orders, field force, and recovery oversight",
          demoEmail: DEMO_EMAIL.manager,
        },
        {
          id: "cashier",
          label: "Order desk",
          description: "Booking and wholesale invoices",
          demoEmail: DEMO_EMAIL.cashier,
        },
        {
          id: "accountant",
          label: "Collections",
          description: "Trade recovery and receivables",
          demoEmail: DEMO_EMAIL.accountant,
        },
        {
          id: "hr",
          label: "Field force",
          description: "Assignments, visits, and staff",
          demoEmail: DEMO_EMAIL.hr,
        },
      ],
    };
  }

  if (systemId === "ice-cream-bar") {
    return {
      admin: {
        id: "admin",
        label: "Admin",
        description: "Ice cream bar, users, menu, and full POS control",
        demoEmail: DEMO_ADMIN_EMAIL_BY_SYSTEM["ice-cream-bar"],
      },
      staff: restaurantStaff(),
    };
  }

  if (systemId === "general-store") {
    return {
      admin: {
        id: "admin",
        label: "Super admin",
        description: "Full store control and user management",
        demoEmail: DEMO_ADMIN_EMAIL_BY_SYSTEM["general-store"],
      },
      staff: [
        {
          id: "manager",
          label: "Inventory manager",
          description: STAFF_DESCRIPTIONS.manager,
          demoEmail: DEMO_EMAIL.manager,
        },
        {
          id: "cashier",
          label: "Staff",
          description: STAFF_DESCRIPTIONS.cashier,
          demoEmail: DEMO_EMAIL.cashier,
        },
        {
          id: "accountant",
          label: "Accountant",
          description: STAFF_DESCRIPTIONS.accountant,
          demoEmail: DEMO_EMAIL.accountant,
        },
        {
          id: "hr",
          label: "Warehouse manager",
          description: STAFF_DESCRIPTIONS.hr,
          demoEmail: DEMO_EMAIL.hr,
        },
      ],
    };
  }

  if (systemId === "education") {
    return {
      admin: {
        id: "admin",
        label: "Admin",
        description: "Full EducationFlow control, users, fees, and academics",
        demoEmail: DEMO_ADMIN_EMAIL_BY_SYSTEM.education,
      },
      staff: [
        {
          id: "manager",
          label: "Principal / registrar",
          description: "Admissions, academics, teachers, and campus oversight",
          demoEmail: "principal.education@pops.demo",
        },
        {
          id: "teacher",
          label: "Teacher",
          description: "Classes, attendance, assignments, exams, and results",
          demoEmail: "teacher.education@pops.demo",
        },
        {
          id: "accountant",
          label: "Accountant",
          description: "Fees, invoices, payments, refunds, and expenses",
          demoEmail: "accountant.education@pops.demo",
        },
        {
          id: "hr",
          label: "HR / Payroll",
          description: "Staff, leave, and payroll",
          demoEmail: "hr.education@pops.demo",
        },
        {
          id: "cashier",
          label: "Receptionist",
          description: "Front desk enquiries and admissions intake",
          demoEmail: "reception.education@pops.demo",
        },
        {
          id: "student",
          label: "Student",
          description: "Own timetable, attendance, assignments, fees, results",
          demoEmail: "student.education@pops.demo",
        },
        {
          id: "parent",
          label: "Parent",
          description: "Linked children attendance, fees, results, notices",
          demoEmail: "parent.education@pops.demo",
        },
      ],
    };
  }

  if (systemId === "mobizone") {
    return {
      admin: {
        id: "admin",
        label: "Admin",
        description: "Full MobiZone control, users, stock, and buy/sell",
        demoEmail: DEMO_ADMIN_EMAIL_BY_SYSTEM.mobizone,
      },
      staff: [
        {
          id: "manager",
          label: "Manager",
          description: "Stock, purchases, and sales oversight",
          demoEmail: DEMO_EMAIL.manager,
        },
        {
          id: "cashier",
          label: "Staff",
          description: "Counter buy & sell, IMEI scan, receipts",
          demoEmail: DEMO_EMAIL.cashier,
        },
        {
          id: "accountant",
          label: "Accountant",
          description: "Payments, cash/bank, and reports",
          demoEmail: DEMO_EMAIL.accountant,
        },
      ],
    };
  }

  if (systemId === "taqreeb") {
    return {
      admin: {
        id: "admin",
        label: "Admin",
        description: "Full Taqreeb hall control",
        demoEmail: DEMO_ADMIN_EMAIL_BY_SYSTEM.taqreeb,
      },
      staff: [
        {
          id: "manager",
          label: "Events manager",
          description: "Calendar, bookings, and hall operations",
          demoEmail: DEMO_EMAIL.manager,
        },
        {
          id: "cashier",
          label: "Front desk",
          description: "Customer intake and booking payments",
          demoEmail: DEMO_EMAIL.cashier,
        },
        {
          id: "accountant",
          label: "Accountant",
          description: "Finance, invoices, and reports",
          demoEmail: DEMO_EMAIL.accountant,
        },
        {
          id: "hr",
          label: "HR",
          description: "Staff, attendance, and payroll",
          demoEmail: DEMO_EMAIL.hr,
        },
      ],
    };
  }

  if (systemId === "embroidery") {
    const byId = Object.fromEntries(POPS_ROLE_TEMPLATES.map((r) => [r.id, r.label])) as Record<
      PopsRole,
      string
    >;
    return {
      admin: {
        id: "admin",
        label: "Admin",
        description: "Full embroidery factory control",
        demoEmail: DEMO_ADMIN_EMAIL_BY_SYSTEM.embroidery,
      },
      staff: (
        [
          "production_manager",
          "manager",
          "digitizer",
          "machine_operator",
          "qc",
          "cashier",
          "accountant",
          "hr",
        ] as const
      ).map((id) => ({
        id,
        label: byId[id] ?? id,
        description:
          id === "cashier"
            ? "Design intake and job booking"
            : id === "manager"
              ? "Jobs, machines, and production board oversight"
              : id === "accountant"
                ? "Piece-rate and factory accounting"
                : (STAFF_DESCRIPTIONS[id] ?? `${byId[id] ?? id} access`),
        demoEmail:
          id === "production_manager"
            ? "production@factory.demo"
            : id === "digitizer"
              ? "digitizer@factory.demo"
              : id === "machine_operator"
                ? "operator@factory.demo"
                : id === "qc"
                  ? "qc@factory.demo"
                  : id === "cashier"
                    ? "jobs@factory.demo"
                    : DEMO_EMAIL[id],
      })),
    };
  }

  return {
    admin: {
      id: "admin",
      label: "Admin",
      description: "Head office, users & access, and full ERP control",
      demoEmail: DEMO_ADMIN_EMAIL_BY_SYSTEM.restaurant,
    },
    staff: restaurantStaff(),
  };
}

/** Normalize JWT membership role for comparison with the selected login role. */
export function normalizeMembershipRole(role: string | undefined | null): PopsRole | null {
  if (!role) return null;
  if (role === "owner") return "admin";
  if (isPopsRole(role)) return role;
  return null;
}

export function membershipMatchesLoginRole(
  membershipRole: string | undefined | null,
  selectedRole: PopsRole,
): boolean {
  return normalizeMembershipRole(membershipRole) === selectedRole;
}

export function loginPathForRole(role: PopsRole, systemId?: BusinessSystemId | null): string {
  const params = new URLSearchParams({ role });
  if (systemId) params.set("system", systemId);
  return `/login?${params.toString()}`;
}

export function roleSelectPath(systemId: BusinessSystemId): string {
  return `/role?system=${encodeURIComponent(systemId)}`;
}

export function parseLoginRoleParam(value: string | null): PopsRole | null {
  if (!value) return null;
  return isPopsRole(value) ? value : null;
}
