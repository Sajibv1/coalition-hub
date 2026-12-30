"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Download,
  History,
  Layers,
  Plus,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import {
  GapStatusBadge,
  SectorBadge,
} from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatLeaseCountdown, isLeaseExpired } from "@/lib/domain/lease";
import type {
  GapWithRelations,
  HandoffLog,
  Organization,
  Scenario,
  Sector,
} from "@/lib/domain/types";
import { formatCategory, formatTimestamp } from "@/lib/utils";

interface AdminConsoleClientProps {
  organizations: Organization[];
  scenarios: Scenario[];
  leasedGaps: GapWithRelations[];
  recentLogs: HandoffLog[];
  metrics: {
    totalGaps: number;
    verifiedGaps: number;
    activeLeases: number;
    expiredLeases: number;
  };
}

export function AdminConsoleClient({
  organizations,
  scenarios,
  leasedGaps,
  recentLogs,
  metrics,
}: AdminConsoleClientProps) {
  const router = useRouter();
  const [releasingId, setReleasingId] = React.useState<string | null>(null);
  const [orgName, setOrgName] = React.useState("");
  const [orgSector, setOrgSector] = React.useState<Sector>("civil_society");
  const [savingOrg, setSavingOrg] = React.useState(false);

  const [scSlug, setScSlug] = React.useState("");
  const [scTitle, setScTitle] = React.useState("");
  const [scDesc, setScDesc] = React.useState("");
  const [savingScenario, setSavingScenario] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function handleForceRelease(gapId: string) {
    setReleasingId(gapId);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch(`/api/gaps/${gapId}/claim`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "admin_stuck_lease_release" }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to release lease.");
        return;
      }
      setFeedback("Lease released and logged to append-only audit trail.");
      router.refresh();
    } finally {
      setReleasingId(null);
    }
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    setSavingOrg(true);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: orgName, sector: orgSector }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not add organization.");
        return;
      }
      setOrgName("");
      setFeedback("Organization registered.");
      router.refresh();
    } finally {
      setSavingOrg(false);
    }
  }

  async function handleCreateScenario(e: React.FormEvent) {
    e.preventDefault();
    setSavingScenario(true);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: scSlug,
          title: scTitle,
          description: scDesc,
          is_synthetic: true,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not create scenario.");
        return;
      }
      setScSlug("");
      setScTitle("");
      setScDesc("");
      setFeedback("New synthetic scenario preset created.");
      router.refresh();
    } finally {
      setSavingScenario(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="destructive">System Admin Console</Badge>
            <Badge variant="warning">Synthetic Dataset</Badge>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Coalition Governance &amp; Lease Operations
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/export/4w?format=csv"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-card px-3.5 text-sm font-medium hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            Export All 4W CSV
          </a>
          <a
            href="/api/export/4w?format=json"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-card px-3.5 text-sm font-medium hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            Export All 4W JSON
          </a>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Gaps Tracked
            </div>
            <div className="mt-1 text-3xl font-bold">{metrics.totalGaps}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Active Leases
            </div>
            <div className="mt-1 text-3xl font-bold text-sky-600 dark:text-sky-400">
              {metrics.activeLeases}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Expired / Stuck Leases
            </div>
            <div className="mt-1 text-3xl font-bold text-amber-600 dark:text-amber-400">
              {metrics.expiredLeases}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Verified Handoffs
            </div>
            <div className="mt-1 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
              {metrics.verifiedGaps}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Lease Manager */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Active &amp; Stuck Lease Override
          </CardTitle>
          <CardDescription>
            Inspect every claimed gap and force-release stalled leases via the
            atomic <code className="font-mono text-xs">release_gap_lease</code>{" "}
            RPC.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-border bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Zone / Item</th>
                  <th className="px-4 py-3">Holder Org</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Lease State</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leasedGaps.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-muted-foreground"
                    >
                      No active or stuck leases at the moment.
                    </td>
                  </tr>
                ) : (
                  leasedGaps.map((g) => {
                    const expired = isLeaseExpired(g.lease_expires_at);
                    return (
                      <tr key={g.id}>
                        <td className="px-4 py-3">
                          <Link
                            href={`/gaps/${g.id}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {g.zone_code} — {g.zone_name}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {formatCategory(g.category)} ({g.quantity_needed})
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">
                          {g.claimed_by_org?.name ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <GapStatusBadge status={g.status} />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {expired ? (
                            <Badge variant="warning">Expired</Badge>
                          ) : (
                            formatLeaseCountdown(g.lease_expires_at)
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={releasingId === g.id}
                            onClick={() => void handleForceRelease(g.id)}
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            {releasingId === g.id
                              ? "Releasing..."
                              : "Release Lease"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Orgs & Scenarios side-by-side */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              Partner Organizations ({organizations.length})
            </CardTitle>
            <CardDescription>
              Public offices, private corporate CSR partners, and civil society
              groups participating in coalitions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="divide-y divide-border rounded-lg border border-border">
              {organizations.map((org) => (
                <li
                  key={org.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium">{org.name}</span>
                  <SectorBadge sector={org.sector} />
                </li>
              ))}
            </ul>

            <form onSubmit={handleCreateOrg} className="space-y-2.5 border-t border-border pt-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Register Organization
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  required
                  placeholder="Organization name (synthetic)"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                />
                <Select
                  className="sm:w-44"
                  value={orgSector}
                  onChange={(e) => setOrgSector(e.target.value as Sector)}
                >
                  <option value="public">Public Office</option>
                  <option value="private">Private / CSR</option>
                  <option value="civil_society">Civil Society / NGO</option>
                </Select>
              </div>
              <Button type="submit" size="sm" disabled={savingOrg}>
                <Plus className="h-3.5 w-3.5" />
                {savingOrg ? "Saving..." : "Add Organization"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              Scenario Presets ({scenarios.length})
            </CardTitle>
            <CardDescription>
              Any new scenario immediately inherits the full Zone Coverage Matrix,
              atomic lease engine, and 4W exporter.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="divide-y divide-border rounded-lg border border-border">
              {scenarios.map((sc) => (
                <li key={sc.id} className="px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{sc.title}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {sc.slug}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {sc.description}
                  </p>
                </li>
              ))}
            </ul>

            <form onSubmit={handleCreateScenario} className="space-y-2.5 border-t border-border pt-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Add Scenario Preset
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  required
                  placeholder="slug-e-g-school-solar"
                  value={scSlug}
                  onChange={(e) => setScSlug(e.target.value)}
                />
                <Input
                  required
                  placeholder="Scenario Title"
                  value={scTitle}
                  onChange={(e) => setScTitle(e.target.value)}
                />
              </div>
              <Input
                required
                placeholder="Short scenario description (min 10 chars)"
                value={scDesc}
                onChange={(e) => setScDesc(e.target.value)}
              />
              <Button type="submit" size="sm" disabled={savingScenario}>
                <Plus className="h-3.5 w-3.5" />
                {savingScenario ? "Creating..." : "Create Scenario"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* System Audit Logs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Latest System Audit Events ({recentLogs.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-border bg-muted/50 font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Event</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Organization</th>
                  <th className="px-4 py-2.5">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 font-mono text-muted-foreground">
                      {formatTimestamp(log.created_at)}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-foreground">
                      {log.event_type}
                    </td>
                    <td className="px-4 py-2.5">
                      {log.actor?.full_name ?? "System"}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {log.actor_org?.name ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                      {JSON.stringify(log.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
