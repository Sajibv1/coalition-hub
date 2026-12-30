import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  KeyRound,
  Lock,
  Terminal,
} from "lucide-react";
import { RoleBadge, SectorBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DEMO_ACCOUNTS } from "@/lib/demo-credentials";

export const metadata = {
  title: "Documentation & Disclosures — CoalitionHub (/docs)",
  description:
    "Project overview, UN SDG 17.17 alignment, RBAC demo credentials, simulation labels, third-party & AI disclosures, setup steps, and known limitations.",
};

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="space-y-2 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">SEU CS Spark 2026 · Round 1</Badge>
          <Badge variant="info">Domain C · UN SDG 17 (Target 17.17)</Badge>
          <Badge variant="warning">100% Synthetic Data</Badge>
        </div>
        <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight">
          <BookOpen className="h-7 w-7 text-primary" />
          CoalitionHub Documentation &amp; Disclosures
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Complete evaluator guide covering product architecture, pre-created
          RBAC credentials, explicitly labeled simulations, third-party &amp;
          generative AI disclosures, repeatable testing, and known limitations.
        </p>
      </div>

      {/* 1. Overview & SDG Alignment */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">1. Project Overview &amp; UN SDG 17 Alignment</CardTitle>
          <CardDescription>
            Domain C — UN SDG 17: Partnerships for the Goals · Target 17.17
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p>
            <strong className="text-foreground">UN Target 17.17:</strong>{" "}
            <em>
              &ldquo;Encourage and promote effective public, public-private and
              civil society partnerships, building on the experience and
              resourcing strategies of partnerships.&rdquo;
            </em>
          </p>
          <p>
            <strong className="text-foreground">Problem Statement:</strong>{" "}
            During regional service delivery and community response efforts,
            public coordination offices, corporate CSR donors, and civil society
            NGOs coordinate over disconnected spreadsheets and messaging chats.
            This produces two costly failure modes: (1) high-visibility zones
            get double-served while remote zones remain uncovered, and (2)
            organizations that only have one resource piece (e.g., supplies
            without transport trucks, or trucks without local ward rosters)
            cannot assemble verifiable multi-party fulfillment chains.
          </p>
          <p>
            <strong className="text-foreground">Solution:</strong>{" "}
            CoalitionHub is a scenario-agnostic multi-organization resource &amp;
            partnership clearinghouse. It proves generality across three
            distinct pre-seeded scenarios (
            <em>Monsoon Response — Synthetic District</em>,{" "}
            <em>Winter Blanket Drive — Northern Belt</em>, and{" "}
            <em>Rural Mobile Medical Camp</em>) using the exact same database
            schema, concurrency lock, coalition state machine, and 4W exporter.
          </p>
        </CardContent>
      </Card>

      {/* 2. Pre-Created RBAC Demo Credentials */}
      <Card id="demo-credentials">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <KeyRound className="h-5 w-5 text-primary" />
            2. Pre-Created RBAC Demo Credentials
          </CardTitle>
          <CardDescription>
            All accounts are pre-provisioned in Supabase Auth with email
            confirmation bypassed so judges can sign in immediately on{" "}
            <Link href="/login" className="text-primary underline">
              /login
            </Link>{" "}
            with zero registration.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-y border-border bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Sector &amp; Organization</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Password</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {DEMO_ACCOUNTS.map((acc) => (
                  <tr key={acc.email}>
                    <td className="px-4 py-3">
                      <RoleBadge role={acc.role} />
                      <div className="mt-1 text-xs font-medium text-foreground">
                        {acc.label}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <SectorBadge sector={acc.sector} />
                      <div className="mt-1 text-xs text-muted-foreground">
                        {acc.orgName}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{acc.email}</td>
                    <td className="px-4 py-3 font-mono text-xs">{acc.password}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border p-4 text-xs text-muted-foreground">
            <strong>Handoff Demo Tip:</strong> On the seeded{" "}
            <em>Bridge Point Relief Hub (UPZ-03-W06)</em> gap (status:{" "}
            <code className="font-mono">in_transit</code>), evaluators can test
            verification directly using pre-hashed demo code{" "}
            <code className="font-mono font-semibold text-foreground">CH-7492</code>{" "}
            or issue a brand-new code on any <code className="font-mono">coalition_ready</code>{" "}
            gap.
          </div>
        </CardContent>
      </Card>

      {/* 3. Explicit Simulation & Synthetic Data Labeling */}
      <Card className="border-amber-300/80 dark:border-amber-800/70">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            3. Explicit Labeling of Synthetic Data &amp; Simulations
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-sm text-muted-foreground">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong className="text-foreground">100% Synthetic Dataset:</strong>{" "}
              All 3 scenarios, 4 organizations, 4 demo user accounts, zone codes
              (e.g., <code className="font-mono">UPZ-01-W03</code>), and 13
              initial regional gaps are 100% synthetic demonstration records
              created by <code className="font-mono">scripts/seed.mjs</code>.
              Zero real personal data (no real NIDs, phone numbers, addresses,
              or real people) exists anywhere in the repository or database.
            </li>
            <li>
              <strong className="text-foreground">Simulated Expired Lease:</strong>{" "}
              The seeded gap <em>Embankment Sector 04 (UPZ-02-W04)</em> is
              deliberately initialized with a past{" "}
              <code className="font-mono">lease_expires_at</code> timestamp to
              demonstrate automatic re-opening of stalled leases without waiting
              6 real-time hours.
            </li>
            <li>
              <strong className="text-foreground">Handoff Code Delivery:</strong>{" "}
              In production, issued handoff codes (<code className="font-mono">CH-XXXXXX</code>)
              would be relayed via SMS/messaging gateway to field coordinators.
              In this Round 1 build, codes are displayed once in the UI for
              immediate live verification while only their SHA-256 hash is stored
              in PostgreSQL. No external SMS/email gateway is simulated as real.
            </li>
            <li>
              <strong className="text-foreground">Real vs. Synthetic Mechanics:</strong>{" "}
              PostgreSQL <code className="font-mono">FOR UPDATE</code> atomic
              claim leases, <code className="font-mono">409 Conflict</code>{" "}
              concurrency handling, Supabase Auth + RLS policies, Supabase
              Realtime updates, SHA-256 constant-time handoff verification, and
              CSV formula-injection sanitization are all real, live backend
              implementations.
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* 4. Engineering Architecture & Security */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Database className="h-5 w-5 text-primary" />
            4. Core Architecture &amp; Security Controls
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 text-sm text-muted-foreground">
          <div className="rounded-lg border border-border bg-muted/35 p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Lock className="h-4 w-4 text-primary" />
              Atomic Concurrency (PostgreSQL RPC)
            </div>
            <p className="text-xs leading-relaxed">
              <code className="font-mono">claim_gap_lease</code> locks the
              target row with <code className="font-mono">SELECT ... FOR UPDATE</code>,
              blocks competing organizations while{" "}
              <code className="font-mono">lease_expires_at &gt; now()</code>,
              and returns HTTP <code className="font-mono">409 Conflict</code>{" "}
              paired with the next highest-priority open gap in the same
              scenario.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-muted/35 p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Defense-in-Depth Auth &amp; RLS
            </div>
            <p className="text-xs leading-relaxed">
              Next.js 16 <code className="font-mono">src/proxy.ts</code>{" "}
              refreshes cookies and guards UI routes, while every Server
              Component and API Route independently verifies JWT claims via{" "}
              <code className="font-mono">supabase.auth.getClaims()</code> and
              enforces role checks. Every PostgreSQL table has RLS enabled, and{" "}
              <code className="font-mono">handoff_logs</code> is strictly
              append-only.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-muted/35 p-4 space-y-1.5">
            <div className="font-semibold text-foreground">
              Input Validation &amp; CSV Injection Defense
            </div>
            <p className="text-xs leading-relaxed">
              Every POST/DELETE payload is validated with{" "}
              <code className="font-mono">zod</code>. The 4W CSV exporter (
              <code className="font-mono">/api/export/4w</code>) prefixes any
              cell starting with <code className="font-mono">=</code>,{" "}
              <code className="font-mono">+</code>,{" "}
              <code className="font-mono">-</code>,{" "}
              <code className="font-mono">@</code>, tab, or CR with a single
              quote to neutralize spreadsheet formula injection.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-muted/35 p-4 space-y-1.5">
            <div className="font-semibold text-foreground">
              Security Headers &amp; Regional Co-Location
            </div>
            <p className="text-xs leading-relaxed">
              <code className="font-mono">next.config.ts</code> sets{" "}
              <code className="font-mono">X-Content-Type-Options: nosniff</code>,{" "}
              <code className="font-mono">X-Frame-Options: DENY</code>,{" "}
              <code className="font-mono">Referrer-Policy</code>, and{" "}
              <code className="font-mono">Permissions-Policy</code>.{" "}
              <code className="font-mono">vercel.json</code> pins deployment to{" "}
              <code className="font-mono">sin1</code> (Singapore) alongside
              Supabase <code className="font-mono">ap-southeast-1</code>.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 5. Mandatory Third-Party & Generative AI Disclosures */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Cpu className="h-5 w-5 text-primary" />
            5. Mandatory Third-Party &amp; Generative AI Disclosures
          </CardTitle>
          <CardDescription>
            Clear separation of third-party libraries, managed services, and AI
            coding assistance from team engineering work (Section 3.4).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <div>
            <h3 className="font-semibold text-foreground">
              Third-Party Open-Source Libraries &amp; Cloud Services
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs sm:text-sm">
              <li>
                <strong>Next.js 16.5.3 &amp; React 19:</strong> Full-stack App
                Router framework, SSR, and route handlers.
              </li>
              <li>
                <strong>Supabase (PostgreSQL, Auth, Realtime) &amp; @supabase/ssr:</strong>{" "}
                Managed database, Row-Level Security, JWT claim verification,
                and real-time table change streaming.
              </li>
              <li>
                <strong>Tailwind CSS v4, tw-animate-css, lucide-react, next-themes, recharts:</strong>{" "}
                Styling tokens, accessible icon set, light/dark theme switching,
                and compact coverage bar chart.
              </li>
              <li>
                <strong>Zod &amp; Vitest:</strong> Runtime request schema
                validation and unit test runner.
              </li>
              <li>
                <strong>Vercel (Hobby Plan, sin1):</strong> Production HTTPS
                hosting.
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-foreground">
              Generative AI Assistance vs. Team Engineering Contributions
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs sm:text-sm">
              <li>
                <strong>Generative AI Tool Contribution:</strong> An AI coding
                assistant (Antigravity / Gemini) was used during the 24-hour
                round to accelerate boilerplate scaffolding, TypeScript
                component drafting, SQL migration templates, and unit test
                generation.
              </li>
              <li>
                <strong>Team Contribution:</strong> Our team defined the UN SDG
                17.17 domain framing, chose the three core coordination
                mechanisms (atomic claim leases, split 3-leg coalitions,
                chain-of-custody + 4W exports), reviewed and modified all
                generated SQL/RLS/TypeScript code, configured Supabase and
                Vercel infrastructure, verified RBAC security and live race
                tests, and recorded the live demonstration video.
              </li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* 6. Local Setup & Repeatable Tests */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Terminal className="h-5 w-5 text-primary" />
            6. System Setup &amp; Repeatable Verification Tests
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <pre className="overflow-x-auto rounded-lg border border-border bg-muted/60 p-4 font-mono text-xs text-foreground">
{`# 1. Install dependencies
npm install

# 2. Configure environment variables (never commit .env.local)
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY

# 3. Apply SQL migration in Supabase SQL Editor:
#    supabase/migrations/202612310001_initial_schema.sql

# 4. Seed 100% synthetic scenarios, organizations, and 4 RBAC demo accounts
node --env-file=.env.local scripts/seed.mjs

# 5. Run pure domain logic unit tests (state machine, lease expiry, CSV injection, handoff hash)
npm test

# 6. Start dev server & run repeatable live concurrency test (2 simultaneous org claims -> one 200, one 409)
npm run dev
node --env-file=.env.local tests/claim-race.mjs`}
          </pre>
        </CardContent>
      </Card>

      {/* 7. Known Limitations */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">7. Known Limitations &amp; Roadmap</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>
              <strong>No Real-World SMS/Offline Sync Yet:</strong> Handoff codes
              are currently exchanged through the web UI rather than SMS or
              offline-first PWA queues for low-connectivity wards.
            </li>
            <li>
              <strong>Tabular Matrix Over Geospatial Tiles:</strong> We
              deliberately chose a fast, mobile-accessible Zone Coverage Matrix
              over heavy map tiles for Round 1 reliability; GeoJSON ward layers
              are planned for Round 2.
            </li>
            <li>
              <strong>Manual Lease Re-Opening Visibility:</strong> Expired
              leases automatically allow re-claiming in SQL and UI without a
              background cron daemon; a scheduled notification worker for
              expiring leases is planned post-MVP.
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
