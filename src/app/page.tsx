import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  GitFork,
  Layers,
  Lock,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const SCENARIO_PRESETS = [
  {
    badge: "Primary Demo",
    title: "Monsoon Response — Synthetic District",
    slug: "monsoon-response-synthetic",
    zones: "4 synthetic upazilas · 7 active gaps",
    detail:
      "Public coordinators log ward-level water, ration, and medical needs while NGOs and corporate CSR fleets claim atomic leases and co-fulfill legs.",
  },
  {
    badge: "Swap Test #2",
    title: "Winter Blanket Drive — Northern Belt",
    slug: "winter-blanket-northern",
    zones: "3 synthetic cold-wave clusters · 3 gaps",
    detail:
      "Identical schema, state machine, and 4W export applied to seasonal blanket sourcing, highway freight sponsorship, and union parishad distribution.",
  },
  {
    badge: "Swap Test #3",
    title: "Rural Mobile Medical Camp",
    slug: "rural-mobile-medical",
    zones: "3 synthetic health posts · 3 gaps",
    detail:
      "Coordinates diagnostic kits, 4x4 mobile clinic vehicles, and local health post reception with zero custom code changes.",
  },
];

const DIFFERENTIATORS = [
  {
    icon: Lock,
    tag: "Concurrency Control",
    title: "Atomic Claim Leases with Auto-Expiry",
    body: "Every regional gap is guarded by a PostgreSQL FOR UPDATE transaction lock. If two partner orgs claim simultaneously, one secures the lease and the second gets a clean 409 Conflict plus the highest-priority unfilled gap in the same scenario.",
  },
  {
    icon: GitFork,
    tag: "Multi-Sector State Machine",
    title: "3-Leg Split Coalition Fulfillment",
    body: "A single need rarely belongs to one org. Private CSR sponsors Funding & Transport, NGOs supply inventory, and public coordinators / volunteers own Last-Mile Delivery — advancing gaps from Open → Partially Committed → Coalition Ready → In Transit → Verified.",
  },
  {
    icon: FileSpreadsheet,
    tag: "Accountability & Interop",
    title: "Chain-of-Custody & One-Click 4W Export",
    body: "Short-lived hashed verification codes (Warehouse → Transporter → Local Coordinator) record immutable proof in handoff_logs. Export Who/What/Where/When matrices in CSV (with formula-injection neutralization) or JSON in one click.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-7 shadow-xs sm:p-11">
        <div className="max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">UN SDG 17 · Target 17.17</Badge>
            <Badge variant="info">Public · Private CSR · Civil Society</Badge>
            <Badge variant="warning">100% Synthetic Demo Data</Badge>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            Eliminate double-serving. Turn fragmented aid into{" "}
            <span className="text-primary">verified multi-sector coalitions</span>.
          </h1>

          <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            <strong>CoalitionHub</strong> is scenario-agnostic partnership &amp;
            resource coordination infrastructure. Public coordination offices,
            private corporate CSR logistics partners, and civil society NGOs
            share one real-time clearinghouse backed by atomic PostgreSQL
            leases, split-leg coalition pledges, cryptographic handoff codes,
            and live 4W reporting.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-90"
            >
              Open Live Coverage Board
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-11 items-center gap-2 rounded-md border border-input bg-background px-5 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <Users className="h-4 w-4" />
              Test Pre-Created RBAC Roles
            </Link>
            <Link
              href="/docs"
              className="inline-flex h-11 items-center gap-2 rounded-md px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <BookOpen className="h-4 w-4" />
              Read /docs &amp; Disclosures
            </Link>
          </div>
        </div>

        {/* Sector triangle summary */}
        <div className="mt-8 grid gap-3 border-t border-border pt-6 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-lg bg-muted/60 p-3.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Public Office / Field Coordinator
              </div>
              <div className="mt-0.5 text-sm font-medium text-foreground">
                Verifies regional gaps, owns last-mile reception, confirms physical handoff codes.
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-lg bg-muted/60 p-3.5">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Private / Corporate CSR Partner
              </div>
              <div className="mt-0.5 text-sm font-medium text-foreground">
                Pledges funding &amp; logistics fleets (trucks, cold-chain vans) without duplicating NGOs.
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-lg bg-muted/60 p-3.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Civil Society / NGO Partner
              </div>
              <div className="mt-0.5 text-sm font-medium text-foreground">
                Claims time-bounded atomic leases, commits verified supplies, and tracks audit proofs.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Core Differentiators */}
      <section className="mt-12 space-y-5">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Beyond CRUD
          </span>
          <h2 className="text-2xl font-bold tracking-tight">
            Three Engineering Mechanisms Built for Real-World Coordination
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {DIFFERENTIATORS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <Badge variant="outline">{item.tag}</Badge>
                  </div>
                  <CardTitle className="text-lg">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Scenario-Agnostic Swap Test */}
      <section className="mt-12 space-y-5">
        <div className="flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Layers className="h-3.5 w-3.5" />
            Scenario-Agnostic Infrastructure (Passes the Swap Test)
          </span>
          <h2 className="text-2xl font-bold tracking-tight">
            One Platform, Three Pre-Seeded Synthetic Partnership Scenarios
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Switch scenarios on the live dashboard with zero schema or component
            changes. Every scenario below is seeded with 100% synthetic data for
            immediate evaluation.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {SCENARIO_PRESETS.map((sc) => (
            <Card key={sc.slug} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary">{sc.badge}</Badge>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {sc.zones}
                  </span>
                </div>
                <CardTitle className="pt-1">{sc.title}</CardTitle>
                <CardDescription>{sc.detail}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  href={`/dashboard?scenario=${sc.slug}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                >
                  Inspect scenario board
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
