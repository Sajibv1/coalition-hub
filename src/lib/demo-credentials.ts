import type { Sector, UserRole } from "./domain/types";

export interface DemoAccount {
  label: string;
  role: UserRole;
  orgName: string;
  sector: Sector;
  email: string;
  password: string;
  permissionsSummary: string;
}

/**
 * Pre-created synthetic RBAC demo accounts seeded by scripts/seed.mjs.
 * Documented verbatim on /login, /docs, README.md, and the hackathon submission form
 * so evaluators can test every role immediately with zero sign-up or email verification.
 */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    label: "System Admin",
    role: "admin",
    orgName: "District Coordination Secretariat (Synthetic)",
    sector: "public",
    email: "admin@coalitionhub.demo",
    password: "Spark2026!Admin",
    permissionsSummary:
      "Full access: manage scenarios & organizations, release stuck leases, view all audit logs, export 4W reports.",
  },
  {
    label: "Field Coordinator",
    role: "coordinator",
    orgName: "District Coordination Secretariat (Synthetic)",
    sector: "public",
    email: "coordinator@coalitionhub.demo",
    password: "Spark2026!Coord",
    permissionsSummary:
      "Create & verify regional gaps, issue/confirm handoff verification codes, view coverage matrix, export 4W reports.",
  },
  {
    label: "NGO Partner (Supplies)",
    role: "partner",
    orgName: "Delta Civil Relief Network (Synthetic)",
    sector: "civil_society",
    email: "ngo@coalitionhub.demo",
    password: "Spark2026!Partner",
    permissionsSummary:
      "Browse open gaps, atomically claim leases, pledge split coalition legs, submit handoff verification codes.",
  },
  {
    label: "Corporate CSR Partner (Transport)",
    role: "partner",
    orgName: "Apex Logistics & CSR Corp (Synthetic)",
    sector: "private",
    email: "corporate@coalitionhub.demo",
    password: "Spark2026!Corp",
    permissionsSummary:
      "Second independent partner org for testing 409 claim-lease conflicts and multi-sector split coalitions.",
  },
] as const;
