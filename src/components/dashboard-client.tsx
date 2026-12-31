"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  Layers,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  Users,
  X,
  Zap,
} from "lucide-react";
import { AiSitrepPanel } from "@/components/ai-sitrep-panel";
import { CoverageChart } from "@/components/coverage-chart";
import { DashboardIntakeCard } from "@/components/dashboard-intake-card";
import { DashboardZoneMatrix } from "@/components/dashboard-zone-matrix";
import { useLocale } from "@/components/locale-provider";
import { PartnershipScorecard } from "@/components/partnership-scorecard";
import { RaceSimulator } from "@/components/race-simulator";
import { PriorityBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ZoneSchematicMap } from "@/components/zone-schematic-map";
import { markChecklistStep } from "@/lib/demo-checklist";
import { findRecommendedGapsForSector } from "@/lib/domain/analytics";
import { isLeaseActive, isLeaseExpired } from "@/lib/domain/lease";
import type {
  GapPriority,
  GapStatus,
  GapWithRelations,
  Profile,
  Scenario,
} from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
  formatLocalizedLeg,
  formatLocalizedPriority,
  formatLocalizedStatus,
  localizeOrgName,
  localizeScenario,
} from "@/lib/i18n/formatters";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type KpiFilter =
  | "all"
  | "claimable"
  | "active_leases"
  | "coalition_transit"
  | "verified";

interface LiveToast {
  id: number;
  message: string;
  detail: string;
}

interface DashboardClientProps {
  profile: Profile;
  scenarios: Scenario[];
  initialGaps: GapWithRelations[];
  initialScenarioSlug: string;
  initialStatusFilter?: string;
  initialShowRaceSim?: boolean;
  initialShowAiBrief?: boolean;
}

const VALID_STATUS_FILTERS = new Set([
  "all",
  "open",
  "partially_committed",
  "coalition_ready",
  "in_transit",
  "verified",
]);

export function DashboardClient({
  profile,
  scenarios,
  initialGaps,
  initialScenarioSlug,
  initialStatusFilter = "all",
  initialShowRaceSim = false,
  initialShowAiBrief = false,
}: DashboardClientProps) {
  const router = useRouter();
  const { locale, messages: t } = useLocale();
  const [selectedSlug, setSelectedSlug] = React.useState(initialScenarioSlug);
  const [gaps, setGaps] = React.useState<GapWithRelations[]>(initialGaps);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>(
    VALID_STATUS_FILTERS.has(initialStatusFilter) ? initialStatusFilter : "all"
  );
  const [priorityFilter, setPriorityFilter] = React.useState<string>("all");
  const [kpiFilter, setKpiFilter] = React.useState<KpiFilter>("all");
  const [onlyMyOrg, setOnlyMyOrg] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"table" | "map">("table");
  const [showRaceSim, setShowRaceSim] = React.useState(initialShowRaceSim);
  const [showAiBrief, setShowAiBrief] = React.useState(initialShowAiBrief);
  const [realtimeStatus, setRealtimeStatus] = React.useState<
    "connecting" | "live" | "polling"
  >("connecting");
  const [refreshing, setRefreshing] = React.useState(false);
  const [now, setNow] = React.useState(() => new Date());

  const [toasts, setToasts] = React.useState<LiveToast[]>([]);
  const [highlightedGapIds, setHighlightedGapIds] = React.useState<Set<string>>(
    () => new Set()
  );

  // Coordinator/Admin new gap form toggle
  const [showCreateForm, setShowCreateForm] = React.useState(false);

  const activeScenario =
    scenarios.find((s) => s.slug === selectedSlug) ?? scenarios[0] ?? null;
  const activeScenarioCopy = activeScenario
    ? localizeScenario(activeScenario, locale)
    : null;

  const canCreateGap = profile.role === "admin" || profile.role === "coordinator";

  React.useEffect(() => {
    function handleHashChange() {
      if (window.location.hash === "#race-simulator") {
        setShowRaceSim(true);
      }
    }
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  React.useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const pushToast = React.useCallback((message: string, detail: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [{ id, message, detail }, ...prev].slice(0, 3));
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const highlightGap = React.useCallback((gapId: string | undefined) => {
    if (!gapId) return;
    setHighlightedGapIds((prev) => {
      const next = new Set(prev);
      next.add(gapId);
      return next;
    });
    setTimeout(() => {
      setHighlightedGapIds((prev) => {
        const next = new Set(prev);
        next.delete(gapId);
        return next;
      });
    }, 4000);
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

  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("coalitionhub-live-board")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "gaps" },
        (payload) => {
          const row = (payload.new ?? payload.old) as
            | { id?: string; zone_code?: string; status?: GapStatus }
            | undefined;
          highlightGap(row?.id);
          pushToast(
            payload.eventType === "INSERT"
              ? t.dashboard.toastNewGap
              : t.dashboard.toastBoardUpdate,
            row?.zone_code
              ? `${row.zone_code} · ${row.status ? formatLocalizedStatus(row.status, locale) : ""}`
              : t.dashboard.liveSync
          );
          void fetchLatestGaps();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "coalition_pledges" },
        (payload) => {
          const row = (payload.new ?? payload.old) as
            | { gap_id?: string; leg_type?: string }
            | undefined;
          highlightGap(row?.gap_id);
          pushToast(
            t.dashboard.toastPledgeSynced,
            row?.leg_type ? row.leg_type.replaceAll("_", " ") : t.dashboard.liveSync
          );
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
  }, [fetchLatestGaps, highlightGap, pushToast, locale, t.dashboard]);

  const scenarioGaps = React.useMemo(() => {
    if (!activeScenario) return gaps;
    return gaps.filter((g) => g.scenario_id === activeScenario.id);
  }, [gaps, activeScenario]);

  const claimableRaceOptions = React.useMemo(
    () =>
      scenarioGaps
        .filter(
          (g) =>
            g.status !== "verified" &&
            g.status !== "in_transit" &&
            (!g.claimed_by_org_id || isLeaseExpired(g.lease_expires_at, now))
        )
        .map((g) => ({
          id: g.id,
          zone_code: g.zone_code,
          zone_name: g.zone_name,
          category: g.category,
          status: g.status,
        })),
    [scenarioGaps, now]
  );

  const recommendedMatches = React.useMemo(
    () =>
      findRecommendedGapsForSector(
        scenarioGaps,
        profile.organization?.sector,
        profile.org_id,
        now,
        3
      ),
    [scenarioGaps, profile.organization?.sector, profile.org_id, now]
  );

  const filteredGaps = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return scenarioGaps.filter((gap) => {
      if (kpiFilter === "claimable") {
        const claimable =
          gap.status === "open" ||
          (gap.status !== "verified" &&
            gap.status !== "in_transit" &&
            isLeaseExpired(gap.lease_expires_at, now));
        if (!claimable) return false;
      } else if (kpiFilter === "active_leases") {
        const activeLease =
          Boolean(gap.claimed_by_org_id) &&
          isLeaseActive(gap.lease_expires_at, now) &&
          gap.status !== "verified";
        if (!activeLease) return false;
      } else if (kpiFilter === "coalition_transit") {
        if (gap.status !== "coalition_ready" && gap.status !== "in_transit") {
          return false;
        }
      } else if (kpiFilter === "verified") {
        if (gap.status !== "verified") return false;
      }

      if (onlyMyOrg && profile.org_id) {
        const involved =
          gap.claimed_by_org_id === profile.org_id ||
          (gap.coalition_pledges ?? []).some((p) => p.org_id === profile.org_id);
        if (!involved) return false;
      }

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
        formatLocalizedCategory(gap.category, locale).toLowerCase().includes(q) ||
        (gap.claimed_by_org?.name?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    scenarioGaps,
    search,
    statusFilter,
    priorityFilter,
    kpiFilter,
    onlyMyOrg,
    profile.org_id,
    now,
    locale,
  ]);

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

  const hasActiveFilters =
    search.trim() !== "" ||
    statusFilter !== "all" ||
    priorityFilter !== "all" ||
    kpiFilter !== "all" ||
    onlyMyOrg;

  function clearFilters() {
    setSearch("");
    setStatusFilter("all");
    setPriorityFilter("all");
    setKpiFilter("all");
    setOnlyMyOrg(false);
  }

  function toggleKpiFilter(next: KpiFilter) {
    setKpiFilter((prev) => (prev === next ? "all" : next));
  }

  function handleScenarioChange(slug: string) {
    setSelectedSlug(slug);
    setKpiFilter("all");
    markChecklistStep("expired_lease_inspected");
    router.replace(`/dashboard?scenario=${encodeURIComponent(slug)}`, {
      scroll: false,
    });
  }

  const scenarioQuery = activeScenario
    ? `&scenario=${encodeURIComponent(activeScenario.slug)}`
    : "";

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      {/* Realtime Live Toasts (positioned cleanly above mobile Judge Tour pill) */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-16 left-3 right-3 z-40 flex flex-col gap-2 sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-sm print:hidden"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="flex items-start gap-2.5 rounded-lg border border-primary/25 bg-card/95 p-3 text-xs shadow-lg backdrop-blur"
            >
              <Radio className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-pulse text-ok" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-foreground">
                  {toast.message}
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {toast.detail}
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() =>
                  setToasts((prev) => prev.filter((item) => item.id !== toast.id))
                }
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  realtimeStatus === "live"
                    ? "animate-pulse bg-ok"
                    : "bg-muted-foreground/50"
                )}
              />
              {realtimeStatus === "live"
                ? t.dashboard.liveSync
                : t.dashboard.syncReady}
            </span>
            {activeScenario?.is_synthetic && (
              <Badge variant="warning">{t.brand.syntheticShort}</Badge>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              aria-label="Refresh gaps"
              onClick={() => void fetchLatestGaps()}
              disabled={refreshing}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              />
            </Button>
          </div>
          <h1 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
            {activeScenarioCopy?.title ?? t.nav.liveBoard}
          </h1>
          {activeScenarioCopy?.description && (
            <p
              className="line-clamp-2 max-w-2xl text-xs text-muted-foreground sm:truncate"
              title={activeScenarioCopy.description}
            >
              {activeScenarioCopy.description}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {canCreateGap && (
            <Button
              onClick={() => setShowCreateForm((v) => !v)}
              className="col-span-2 w-full sm:w-auto"
            >
              {showCreateForm ? (
                <>
                  <X className="h-4 w-4" /> {t.dashboard.close}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" /> {t.dashboard.logGap}
                </>
              )}
            </Button>
          )}
          <Button
            variant={showAiBrief ? "secondary" : "outline"}
            onClick={() => setShowAiBrief((v) => !v)}
            className="w-full sm:w-auto"
          >
            <Bot className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate">
              {locale === "bn" ? "এআই সারসংক্ষেপ" : "AI Brief"}
            </span>
          </Button>
          <Button
            variant={showRaceSim ? "secondary" : "outline"}
            onClick={() => setShowRaceSim((v) => !v)}
            className="w-full sm:w-auto"
          >
            <Zap className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate">{t.dashboard.raceTest}</span>
          </Button>
          <a
            href={`/api/export/4w?format=csv${scenarioQuery}`}
            onClick={() => markChecklistStep("exported_4w")}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-muted sm:w-auto"
          >
            <Download className="h-4 w-4" />
            {t.dashboard.exportCsv}
          </a>
          <a
            href={`/api/export/4w?format=json${scenarioQuery}`}
            onClick={() => markChecklistStep("exported_4w")}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-muted sm:w-auto"
          >
            <Download className="h-4 w-4" />
            {t.dashboard.exportJson}
          </a>
        </div>
      </div>

      {/* Scenario tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-border">
        <span className="mr-2 hidden shrink-0 items-center gap-1.5 pb-2.5 text-xs font-medium text-muted-foreground sm:inline-flex">
          <Layers className="h-3.5 w-3.5" />
          {t.dashboard.scenarioLabel}
        </span>
        {scenarios.map((sc) => {
          const active = sc.slug === activeScenario?.slug;
          const localizedSc = localizeScenario(sc, locale);
          return (
            <button
              key={sc.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleScenarioChange(sc.slug)}
              className={cn(
                "relative shrink-0 cursor-pointer whitespace-nowrap px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {localizedSc.title}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-0.5 rounded-t-sm bg-primary"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Live AI Situation Brief Panel */}
      {showAiBrief && activeScenario && (
        <AiSitrepPanel
          scenarioId={activeScenario.id}
          scenarioTitle={activeScenarioCopy?.title ?? activeScenario.title}
          gaps={scenarioGaps}
        />
      )}

      {/* Live 409 Concurrency Race Simulator Drawer */}
      {showRaceSim && (
        <div id="race-simulator">
          <RaceSimulator
            claimableGaps={claimableRaceOptions}
            onCompleted={() => void fetchLatestGaps()}
          />
        </div>
      )}

      {/* Create Gap Form (Single + AI Extractor OR Bulk CSV Import) */}
      {showCreateForm && canCreateGap && activeScenario && (
        <DashboardIntakeCard
          activeScenario={activeScenario}
          activeScenarioTitle={activeScenarioCopy?.title ?? activeScenario.title}
          existingZoneCodes={scenarioGaps.map((g) => g.zone_code)}
          onClose={() => setShowCreateForm(false)}
          onCreated={fetchLatestGaps}
          onBulkImported={(_count, toastHeadline) => {
            setShowCreateForm(false);
            pushToast(
              toastHeadline,
              activeScenarioCopy?.title ?? activeScenario.title
            );
            void fetchLatestGaps();
          }}
        />
      )}

      {/* Sector-Aware "Needs Your Leg" Smart Matching Strip */}
      {recommendedMatches.length > 0 && profile.organization && (
        <Card className="border-primary/25 bg-primary-soft/35">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-md border border-primary/20 bg-card text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {t.dashboard.recommendedFor}{" "}
                    {localizeOrgName(profile.organization.name, locale, true)}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t.dashboard.recommendedDescPrefix}{" "}
                    <strong className="font-medium text-foreground">
                      {
                        formatLocalizedLeg(
                          recommendedMatches[0].recommendedLeg,
                          locale
                        ).label
                      }
                    </strong>{" "}
                    {t.dashboard.recommendedDescSuffix}
                  </p>
                </div>
              </div>
              <Badge variant="info">{t.dashboard.sectorMatch}</Badge>
            </div>

            <div className="mt-3.5 grid gap-2.5 md:grid-cols-3">
              {recommendedMatches.map((match) => {
                const legLabel = formatLocalizedLeg(
                  match.recommendedLeg,
                  locale
                ).shortLabel;
                const matchReason =
                  locale === "bn"
                    ? match.unlocksCoalitionReady
                      ? `শেষ ধাপ! '${legLabel}' দিলেই জোট প্রস্তুত হবে`
                      : `এই এলাকায় '${legLabel}' অংশটি প্রয়োজন`
                    : match.reason;

                return (
                  <Link
                    key={match.gap.id}
                    href={`/gaps/${match.gap.id}`}
                    className="group flex flex-col justify-between rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-primary">
                          {match.gap.zone_code}
                        </span>
                        {match.unlocksCoalitionReady ? (
                          <Badge variant="success">
                            {t.dashboard.finalLegBadge}
                          </Badge>
                        ) : (
                          <PriorityBadge priority={match.gap.priority} />
                        )}
                      </div>
                      <div className="mt-1 truncate text-sm font-semibold text-foreground group-hover:text-primary">
                        {match.gap.zone_name}
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {formatLocalizedCategory(match.gap.category, locale)} ·{" "}
                        {formatLocaleNumber(match.gap.quantity_needed, locale)}{" "}
                        {t.dashboard.units}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2 text-[11px]">
                      <span className="truncate font-medium text-muted-foreground">
                        {matchReason}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Clickable Summary rail + coverage chart */}
      <Card className="overflow-hidden">
        <div className="grid lg:grid-cols-12">
          <div className="grid grid-cols-2 divide-x divide-y divide-border sm:grid-cols-4 sm:divide-y-0 lg:col-span-7">
            <button
              type="button"
              onClick={() => toggleKpiFilter("claimable")}
              aria-pressed={kpiFilter === "claimable"}
              className={cn(
                "flex cursor-pointer flex-col justify-center p-4 text-left transition-colors hover:bg-muted/40 sm:p-5",
                kpiFilter === "claimable" && "bg-warn-bg/60 ring-2 ring-inset ring-warn"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t.dashboard.kpiClaimable}
                </span>
                <AlertTriangle className="h-3.5 w-3.5 text-warn" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-warn">
                {formatLocaleNumber(stats.openOrExpired, locale)}
              </div>
              <span className="mt-1 text-[10px] text-muted-foreground">
                {kpiFilter === "claimable"
                  ? t.dashboard.filterActive
                  : t.dashboard.clickToFilter}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleKpiFilter("active_leases")}
              aria-pressed={kpiFilter === "active_leases"}
              className={cn(
                "flex cursor-pointer flex-col justify-center p-4 text-left transition-colors hover:bg-muted/40 sm:p-5",
                kpiFilter === "active_leases" &&
                  "bg-info-bg/60 ring-2 ring-inset ring-info"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t.dashboard.kpiActiveLeases}
                </span>
                <Clock className="h-3.5 w-3.5 text-info" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-info">
                {formatLocaleNumber(stats.activeLeases, locale)}
              </div>
              <span className="mt-1 text-[10px] text-muted-foreground">
                {kpiFilter === "active_leases"
                  ? t.dashboard.filterActive
                  : t.dashboard.clickToFilter}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleKpiFilter("coalition_transit")}
              aria-pressed={kpiFilter === "coalition_transit"}
              className={cn(
                "flex cursor-pointer flex-col justify-center p-4 text-left transition-colors hover:bg-muted/40 sm:p-5",
                kpiFilter === "coalition_transit" &&
                  "bg-coal-bg/60 ring-2 ring-inset ring-coal"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t.dashboard.kpiCoalitionTransit}
                </span>
                <Users className="h-3.5 w-3.5 text-coal" strokeWidth={1.75} />
              </div>
              <div className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-coal">
                {formatLocaleNumber(stats.coalitionReady, locale)}
              </div>
              <span className="mt-1 text-[10px] text-muted-foreground">
                {kpiFilter === "coalition_transit"
                  ? t.dashboard.filterActive
                  : t.dashboard.clickToFilter}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleKpiFilter("verified")}
              aria-pressed={kpiFilter === "verified"}
              className={cn(
                "flex cursor-pointer flex-col justify-center p-4 text-left transition-colors hover:bg-muted/40 sm:p-5",
                kpiFilter === "verified" && "bg-ok-bg/60 ring-2 ring-inset ring-ok"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t.dashboard.kpiVerified}
                </span>
                <CheckCircle2 className="h-3.5 w-3.5 text-ok" strokeWidth={1.75} />
              </div>
              <div className="mt-2 flex items-baseline gap-1 text-3xl font-bold tabular-nums tracking-tight text-ok">
                {formatLocaleNumber(stats.verified, locale)}
                <span className="text-sm font-medium text-muted-foreground">
                  / {formatLocaleNumber(stats.total, locale)}
                </span>
              </div>
              <span className="mt-1 text-[10px] text-muted-foreground">
                {kpiFilter === "verified"
                  ? t.dashboard.filterActive
                  : t.dashboard.clickToFilter}
              </span>
            </button>
          </div>

          <div className="border-t border-border p-4 sm:p-5 lg:col-span-5 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                <Activity className="h-4 w-4 text-primary" strokeWidth={1.75} />
                {t.dashboard.coveragePipeline}
              </h2>
              <span className="font-mono text-[11px] text-muted-foreground">
                {formatLocaleNumber(stats.total, locale)} {t.dashboard.gapsUnit}
              </span>
            </div>
            <div className="mt-2">
              <CoverageChart gaps={scenarioGaps} />
            </div>
          </div>
        </div>
      </Card>

      {/* UN SDG 17.17 Partnership Impact Scorecard */}
      <PartnershipScorecard
        gaps={scenarioGaps}
        scenarioTitle={activeScenarioCopy?.title}
      />

      {/* Zone Coverage Matrix / Interactive Schematic Zone Map */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:p-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight">
                {viewMode === "table"
                  ? t.dashboard.matrixTitle
                  : t.dashboard.mapTitle}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {viewMode === "table"
                  ? t.dashboard.matrixHint
                  : t.dashboard.mapHint}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Board view mode"
                className="inline-flex h-9 flex-1 shrink-0 rounded-md border border-input bg-muted/40 p-0.5 sm:flex-initial"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                  className={cn(
                    "inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-2.5 text-xs font-semibold transition-colors sm:flex-initial",
                    viewMode === "table"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  {t.dashboard.viewMatrix}
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "map"}
                  onClick={() => setViewMode("map")}
                  className={cn(
                    "inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-2.5 text-xs font-semibold transition-colors sm:flex-initial",
                    viewMode === "map"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Compass className="h-3.5 w-3.5" />
                  {t.dashboard.viewMap}
                </button>
              </div>

              {profile.org_id && (
                <Button
                  type="button"
                  size="sm"
                  variant={onlyMyOrg ? "default" : "outline"}
                  onClick={() => setOnlyMyOrg((v) => !v)}
                  className="h-9 shrink-0"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  {t.dashboard.myOrg}
                </Button>
              )}
            </div>

            <div className="relative w-full sm:w-48">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t.dashboard.searchPlaceholder}
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Select
                aria-label={t.dashboard.colStatus}
                className="w-full sm:w-36"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">{t.dashboard.allStatuses}</option>
                <option value="open">{formatLocalizedStatus("open", locale)}</option>
                <option value="partially_committed">
                  {formatLocalizedStatus("partially_committed", locale)}
                </option>
                <option value="coalition_ready">
                  {formatLocalizedStatus("coalition_ready", locale)}
                </option>
                <option value="in_transit">
                  {formatLocalizedStatus("in_transit", locale)}
                </option>
                <option value="verified">
                  {formatLocalizedStatus("verified", locale)}
                </option>
              </Select>
              <Select
                aria-label={t.dashboard.colPriority}
                className="w-full sm:w-32"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="all">{t.dashboard.allPriority}</option>
                <option value="critical">
                  {formatLocalizedPriority("critical", locale)}
                </option>
                <option value="high">
                  {formatLocalizedPriority("high", locale)}
                </option>
                <option value="medium">
                  {formatLocalizedPriority("medium", locale)}
                </option>
              </Select>
            </div>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="w-full sm:w-auto"
              >
                {t.dashboard.reset}
              </Button>
            )}
          </div>
        </div>

        {viewMode === "map" ? (
          <ZoneSchematicMap
            gaps={filteredGaps}
            now={now}
            highlightedGapIds={highlightedGapIds}
          />
        ) : (
          <DashboardZoneMatrix
            filteredGaps={filteredGaps}
            now={now}
            highlightedGapIds={highlightedGapIds}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={clearFilters}
          />
        )}
      </Card>
    </div>
  );
}
