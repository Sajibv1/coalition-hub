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
    permissionsSummary: "Scenarios · orgs · lease override · 4W export",
  },
  {
    label: "Field Coordinator",
    role: "coordinator",
    orgName: "District Coordination Secretariat (Synthetic)",
    sector: "public",
    email: "coordinator@coalitionhub.demo",
    password: "Spark2026!Coord",
    permissionsSummary: "Log gaps · issue & verify codes · 4W export",
  },
  {
    label: "NGO Partner (Supplies)",
    role: "partner",
    orgName: "Delta Civil Relief Network (Synthetic)",
    sector: "civil_society",
    email: "ngo@coalitionhub.demo",
    password: "Spark2026!Partner",
    permissionsSummary: "Claim leases · pledge supplies · verify codes",
  },
  {
    label: "Corporate CSR Partner (Transport)",
    role: "partner",
    orgName: "Apex Logistics & CSR Corp (Synthetic)",
    sector: "private",
    email: "corporate@coalitionhub.demo",
    password: "Spark2026!Corp",
    permissionsSummary: "Claim leases · pledge transport · test 409s",
  },
] as const;
