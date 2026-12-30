"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { CoverageChart } from "@/components/coverage-chart";
import { GapStatusBadge, PriorityBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatLeaseCountdown, isLeaseActive, isLeaseExpired } from "@/lib/domain/lease";
import { LEG_METADATA, REQUIRED_COALITION_LEGS } from "@/lib/domain/state-machine";
import type {
  GapPriority,
  GapStatus,
  GapWithRelations,
  Profile,
  Scenario,
} from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/client";
import { cn, formatCategory } from "@/lib/utils";

interface DashboardClientProps {
  profile: Profile;
  scenarios: Scenario[];
  initialGaps: GapWithRelations[];
  initialScenarioSlug: string;
}

export function DashboardClient({
  profile,
  scenarios,
  initialGaps,
  initialScenarioSlug,
}: DashboardClientProps) {
  const router = useRouter();
  const [selectedSlug, setSelectedSlug] = React.useState(initialScenarioSlug);
  const [gaps, setGaps] = React.useState<GapWithRelations[]>(initialGaps);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [priorityFilter, setPriorityFilter] = React.useState<string>("all");
  const [realtimeStatus, setRealtimeStatus] = React.useState<
    "connecting" | "live" | "polling"
  >("connecting");
  const [refreshing, setRefreshing] = React.useState(false);
  const [now, setNow] = React.useState(() => new Date());

  // Coordinator/Admin new gap form state
  const [showCreateForm, setShowCreateForm] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [zoneCode, setZoneCode] = React.useState("");
  const [zoneName, setZoneName] = React.useState("");
  const [category, setCategory] = React.useState("water_kits");
  const [quantityNeeded, setQuantityNeeded] = React.useState("100");
  const [priority, setPriority] = React.useState<GapPriority>("high");

  const activeScenario =
    scenarios.find((s) => s.slug === selectedSlug) ?? scenarios[0] ?? null;

  const canCreateGap = profile.role === "admin" || profile.role === "coordinator";

  // Refresh lease countdowns every 30s
  React.useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const fetchLatestGaps = React.useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/gaps", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { gaps: GapWithRelations[] };
        setGaps(json.gaps ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Live Supabase Realtime subscription on gaps & coalition_pledges
  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("coalitionhub-live-board")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "gaps" },
        () => {
          void fetchLatestGaps();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "coalition_pledges" },
        () => {
          void fetchLatestGaps();
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("live");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRealtimeStatus("polling");
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchLatestGaps]);

  const scenarioGaps = React.useMemo(() => {
    if (!activeScenario) return gaps;
    return gaps.filter((g) => g.scenario_id === activeScenario.id);
  }, [gaps, activeScenario]);

  const filteredGaps = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return scenarioGaps.filter((gap) => {
      if (statusFilter !== "all" && gap.status !== (statusFilter as GapStatus)) {
        return false;
      }
      if (
        priorityFilter !== "all" &&
        gap.priority !== (priorityFilter as GapPriority)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        gap.zone_code.toLowerCase().includes(q) ||
        gap.zone_name.toLowerCase().includes(q) ||
        gap.category.toLowerCase().includes(q) ||
        (gap.claimed_by_org?.name?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [scenarioGaps, search, statusFilter, priorityFilter]);

  const stats = React.useMemo(() => {
    const openOrExpired = scenarioGaps.filter(
      (g) =>
        g.status === "open" ||
        (g.status !== "verified" &&
          g.status !== "in_transit" &&
          isLeaseExpired(g.lease_expires_at, now))
    ).length;
    const activeLeases = scenarioGaps.filter(
      (g) =>
        g.claimed_by_org_id &&
        isLeaseActive(g.lease_expires_at, now) &&
        g.status !== "verified"
    ).length;
    const coalitionReady = scenarioGaps.filter(
      (g) => g.status === "coalition_ready" || g.status === "in_transit"
    ).length;
    const verified = scenarioGaps.filter((g) => g.status === "verified").length;

    return {
      total: scenarioGaps.length,
      openOrExpired,
      activeLeases,
      coalitionReady,
      verified,
    };
  }, [scenarioGaps, now]);

  function handleScenarioChange(slug: string) {
    setSelectedSlug(slug);
    router.replace(`/dashboard?scenario=${encodeURIComponent(slug)}`, {
      scroll: false,
    });
  }

  async function handleCreateGap(e: React.FormEvent) {
    e.preventDefault();
    if (!activeScenario) return;
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/gaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario_id: activeScenario.id,
          zone_code: zoneCode,
          zone_name: zoneName,
          category,
          quantity_needed: Number(quantityNeeded),
          priority,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setCreateError(json.error ?? "Failed to create regional gap.");
        return;
      }
      setZoneCode("");
      setZoneName("");
      setQuantityNeeded("100");
      setShowCreateForm(false);
      await fetchLatestGaps();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Scenario Switcher */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">Live Zone Coverage Matrix</Badge>
            <Badge
              variant={realtimeStatus === "live" ? "success" : "secondary"}
              className="gap-1.5"
            >
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  realtimeStatus === "live"
                    ? "bg-emerald-500 animate-pulse"
                    : "bg-slate-400"
                )}
              />
              {realtimeStatus === "live" ? "Realtime Sync Active" : "Sync Ready"}
            </Badge>
            {activeScenario?.is_synthetic && (
              <Badge variant="warning">Synthetic Demo Scenario</Badge>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {activeScenario?.title ?? "CoalitionHub Operations Board"}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {activeScenario?.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreateGap && (
            <Button onClick={() => setShowCreateForm((v) => !v)}>
              {showCreateForm ? (
                <>
                  <X className="h-4 w-4" /> Close Form
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" /> Log Regional Gap
                </>
              )}
            </Button>
          )}
          <a
            href={`/api/export/4w?format=csv${activeScenario ? `&scenario=${encodeURIComponent(activeScenario.slug)}` : ""}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-card px-3.5 text-sm font-medium text-foreground shadow-xs hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            4W CSV
          </a>
          <a
            href={`/api/export/4w?format=json${activeScenario ? `&scenario=${encodeURIComponent(activeScenario.slug)}` : ""}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-card px-3.5 text-sm font-medium text-foreground shadow-xs hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            4W JSON
          </a>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Refresh gaps"
            onClick={() => void fetchLatestGaps()}
            disabled={refreshing}
          >
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Scenario Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          <Layers className="h-3.5 w-3.5" />
          Scenario Preset:
        </span>
        {scenarios.map((sc) => {
          const active = sc.slug === activeScenario?.slug;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => handleScenarioChange(sc.slug)}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                active
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {sc.title}
            </button>
          );
        })}
      </div>

      {/* Coordinator/Admin Create Gap Form */}
      {showCreateForm && canCreateGap && (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>Log Verified Regional Gap</CardTitle>
            <CardDescription>
              Creates an open gap in <strong>{activeScenario?.title}</strong>{" "}
              available for atomic partner lease claiming and 3-leg coalition pledges.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateGap} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Zone Code
                </label>
                <Input
                  required
                  placeholder="UPZ-04-W02"
                  value={zoneCode}
                  onChange={(e) => setZoneCode(e.target.value)}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-muted-foreground">
                  Zone Name (Synthetic)
                </label>
                <Input
                  required
                  placeholder="East Ferry Landing (Synthetic)"
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Category
                </label>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="water_kits">Water Kits</option>
                  <option value="dry_ration_packs">Dry Ration Packs</option>
                  <option value="blankets">Blankets</option>
                  <option value="medical_packs">Medical Packs</option>
                  <option value="shelter_tarps">Shelter Tarps</option>
                  <option value="diagnostic_kits">Diagnostic Kits</option>
                  <option value="cold_chain_boxes">Cold Chain Boxes</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Quantity
                </label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={quantityNeeded}
                  onChange={(e) => setQuantityNeeded(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Priority
                </label>
                <Select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as GapPriority)}
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                </Select>
              </div>

              {createError && (
                <div className="sm:col-span-2 lg:col-span-6 text-xs text-destructive">
                  {createError}
                </div>
              )}

              <div className="sm:col-span-2 lg:col-span-6 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreateForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={creating}>
                  {creating ? "Publishing..." : "Publish Regional Gap"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* KPI Row + Compact Coverage Chart */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Claimable Now
                </div>
                <div className="mt-1 text-3xl font-bold text-amber-600 dark:text-amber-400">
                  {stats.openOrExpired}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Open or expired-lease gaps
                </div>
              </div>
              <AlertTriangle className="h-8 w-8 text-amber-500/70" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Active Atomic Leases
                </div>
                <div className="mt-1 text-3xl font-bold text-sky-600 dark:text-sky-400">
                  {stats.activeLeases}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Protected against double-serving
                </div>
              </div>
              <Clock className="h-8 w-8 text-sky-500/70" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Coalition Ready / Transit
                </div>
                <div className="mt-1 text-3xl font-bold text-indigo-600 dark:text-indigo-400">
                  {stats.coalitionReady}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Multi-sector legs aligned
                </div>
              </div>
              <Users className="h-8 w-8 text-indigo-500/70" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Verified Handoffs
                </div>
                <div className="mt-1 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                  {stats.verified}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Out of {stats.total} scenario gaps
                </div>
              </div>
              <CheckCircle2 className="h-8 w-8 text-emerald-500/70" />
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-1.5 text-sm">
                <Activity className="h-4 w-4 text-primary" />
                Scenario Coverage Pipeline
              </CardTitle>
              <span className="text-xs text-muted-foreground">
                {stats.total} gaps
              </span>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <CoverageChart gaps={scenarioGaps} />
          </CardContent>
        </Card>
      </div>

      {/* Filters + Zone Coverage Matrix */}
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Zone Coverage Matrix</CardTitle>
              <CardDescription>
                Click any row to claim an atomic lease, pledge a split coalition
                leg, or verify physical handoff codes.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search zone, item, org..."
                  className="pl-8"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select
                aria-label="Filter by status"
                className="w-40"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="partially_committed">Partially Committed</option>
                <option value="coalition_ready">Coalition Ready</option>
                <option value="in_transit">In Transit</option>
                <option value="verified">Verified</option>
              </Select>
              <Select
                aria-label="Filter by priority"
                className="w-32"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="all">All Priority</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-border bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Zone</th>
                  <th className="px-4 py-3">Resource &amp; Qty</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Atomic Lease</th>
                  <th className="px-4 py-3">3-Leg Coalition</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredGaps.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-sm text-muted-foreground"
                    >
                      No gaps match the selected filters in this scenario.
                    </td>
                  </tr>
                ) : (
                  filteredGaps.map((gap) => {
                    const leaseActive = isLeaseActive(gap.lease_expires_at, now);
                    const leaseExpired =
                      Boolean(gap.claimed_by_org_id) &&
                      isLeaseExpired(gap.lease_expires_at, now) &&
                      gap.status !== "verified";
                    const pledgedSet = new Set(
                      (gap.coalition_pledges ?? []).map((p) => p.leg_type)
                    );

                    return (
                      <tr
                        key={gap.id}
                        className="transition-colors hover:bg-muted/35"
                      >
                        <td className="px-4 py-3.5 align-middle">
                          <div className="font-mono text-xs font-semibold text-primary">
                            {gap.zone_code}
                          </div>
                          <div className="font-medium text-foreground">
                            {gap.zone_name}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <div className="font-medium">
                            {formatCategory(gap.category)}
                          </div>
                          <div className="font-mono text-xs text-muted-foreground">
                            {gap.quantity_needed.toLocaleString()} units
                          </div>
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <PriorityBadge priority={gap.priority} />
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <GapStatusBadge status={gap.status} />
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          {gap.status === "verified" ? (
                            <span className="text-xs text-emerald-700 dark:text-emerald-400">
                              Completed
                            </span>
                          ) : leaseActive && gap.claimed_by_org ? (
                            <div className="space-y-0.5">
                              <div className="text-xs font-semibold text-foreground">
                                {gap.claimed_by_org.name}
                              </div>
                              <div className="font-mono text-[11px] text-sky-700 dark:text-sky-300">
                                {formatLeaseCountdown(gap.lease_expires_at, now)}
                              </div>
                            </div>
                          ) : leaseExpired ? (
                            <Badge variant="warning">Expired · Re-opened</Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Unclaimed
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex flex-wrap gap-1">
                            {REQUIRED_COALITION_LEGS.map((leg) => {
                              const filled = pledgedSet.has(leg);
                              return (
                                <span
                                  key={leg}
                                  className={cn(
                                    "rounded px-2 py-0.5 text-[11px] font-medium border",
                                    filled
                                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                      : "border-border bg-muted/50 text-muted-foreground"
                                  )}
                                >
                                  {LEG_METADATA[leg].shortLabel}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right align-middle">
                          <Link
                            href={`/gaps/${gap.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-input bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors"
                          >
                            Open
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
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
    </div>
  );
}
