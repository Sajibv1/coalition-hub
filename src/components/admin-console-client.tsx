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
import { AuditIntegritySeal } from "@/components/audit-integrity-seal";
import { useLocale } from "@/components/locale-provider";
import { RaceSimulator } from "@/components/race-simulator";
import { GapStatusBadge, SectorBadge } from "@/components/status-badges";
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
import { markChecklistStep } from "@/lib/demo-checklist";
import { isLeaseExpired } from "@/lib/domain/lease";
import type {
  GapWithRelations,
  HandoffLog,
  Organization,
  Scenario,
  Sector,
} from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
  formatLocalizedEventType,
  formatLocalizedLeaseCountdown,
  formatLocalizedSector,
  formatLocalizedTimestamp,
  localizeOrgName,
  localizeScenario,
} from "@/lib/i18n/formatters";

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
  const { locale, messages: t } = useLocale();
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
      setFeedback(
        locale === "bn"
          ? "দায়িত্ব লক অবমুক্ত হয়েছে এবং অডিট লগে সংরক্ষিত হয়েছে।"
          : "Lease released and logged to append-only audit trail."
      );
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
      setFeedback(
        locale === "bn" ? "নতুন সংস্থা নিবন্ধিত হয়েছে।" : "Organization registered."
      );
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
      setFeedback(
        locale === "bn"
          ? "নতুন ডেমো দৃশ্যপট সফলভাবে যুক্ত হয়েছে।"
          : "New synthetic scenario preset created."
      );
      router.refresh();
    } finally {
      setSavingScenario(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="destructive">{t.admin.badgeAdmin}</Badge>
            <Badge variant="warning">{t.admin.badgeSynthetic}</Badge>
          </div>
          <div>
            <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-primary">
              {t.admin.eyebrow}
            </div>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">
              {t.admin.title}
            </h1>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <a
            href="/api/export/4w?format=csv"
            onClick={() => markChecklistStep("exported_4w")}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-muted sm:w-auto"
          >
            <Download className="h-4 w-4" />
            {t.dashboard.exportCsv}
          </a>
          <a
            href="/api/export/4w?format=json"
            onClick={() => markChecklistStep("exported_4w")}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3 text-sm font-semibold text-foreground shadow-xs transition-colors hover:bg-muted sm:w-auto"
          >
            <Download className="h-4 w-4" />
            {t.dashboard.exportJson}
          </a>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-ok-border bg-ok-bg p-3 text-sm text-ok"
        >
          {feedback}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-crit-border bg-crit-bg p-3 text-sm text-crit"
        >
          {error}
        </div>
      )}

      {/* Metrics rail */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
          <div className="bg-card p-4 sm:p-5">
            <div className="text-xs font-medium text-muted-foreground">
              {t.admin.totalGaps}
            </div>
            <div className="mt-1.5 text-3xl font-bold tabular-nums tracking-tight">
              {formatLocaleNumber(metrics.totalGaps, locale)}
            </div>
          </div>
          <div className="bg-card p-4 sm:p-5">
            <div className="text-xs font-medium text-muted-foreground">
              {t.admin.activeLeases}
            </div>
            <div className="mt-1.5 text-3xl font-bold tabular-nums tracking-tight text-info">
              {formatLocaleNumber(metrics.activeLeases, locale)}
            </div>
          </div>
          <div className="bg-card p-4 sm:p-5">
            <div className="text-xs font-medium text-muted-foreground">
              {t.admin.stuckExpired}
            </div>
            <div className="mt-1.5 text-3xl font-bold tabular-nums tracking-tight text-warn">
              {formatLocaleNumber(metrics.expiredLeases, locale)}
            </div>
          </div>
          <div className="bg-card p-4 sm:p-5">
            <div className="text-xs font-medium text-muted-foreground">
              {t.admin.verified}
            </div>
            <div className="mt-1.5 text-3xl font-bold tabular-nums tracking-tight text-ok">
              {formatLocaleNumber(metrics.verifiedGaps, locale)}
            </div>
          </div>
        </div>
      </Card>

      {/* Live Concurrency Race Verification */}
      <RaceSimulator onCompleted={() => router.refresh()} />

      {/* Lease Manager */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" strokeWidth={1.75} />
            {t.admin.leaseMgrTitle}
          </CardTitle>
          <CardDescription>{t.admin.leaseMgrDesc}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {/* Mobile Lease Cards */}
          <div className="divide-y divide-border md:hidden">
            {leasedGaps.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                {t.admin.noLeases}
              </div>
            ) : (
              leasedGaps.map((g) => {
                const expired = isLeaseExpired(g.lease_expires_at);
                return (
                  <div key={g.id} className="space-y-2.5 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/gaps/${g.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          <span className="font-mono">{g.zone_code}</span>{" "}
                          <span className="text-foreground">{g.zone_name}</span>
                        </Link>
                        <div className="mt-0.5 text-muted-foreground">
                          {formatLocalizedCategory(g.category, locale)} (
                          {formatLocaleNumber(g.quantity_needed, locale)})
                        </div>
                      </div>
                      <GapStatusBadge status={g.status} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
                      <span className="truncate font-medium text-foreground">
                        {localizeOrgName(g.claimed_by_org?.name, locale)}
                      </span>
                      <span className="font-mono">
                        {expired ? (
                          <Badge variant="warning">{t.dashboard.expired}</Badge>
                        ) : (
                          formatLocalizedLeaseCountdown(g.lease_expires_at, locale)
                        )}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      disabled={releasingId === g.id}
                      onClick={() => void handleForceRelease(g.id)}
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      {releasingId === g.id
                        ? t.admin.releasingBtn
                        : t.admin.releaseBtn}
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Lease Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold text-muted-foreground">
                  <th className="px-4 py-2.5 font-semibold">
                    {t.admin.colZoneItem}
                  </th>
                  <th className="px-4 py-2.5 font-semibold">
                    {t.admin.colHolderOrg}
                  </th>
                  <th className="px-4 py-2.5 font-semibold">
                    {t.admin.colStatus}
                  </th>
                  <th className="px-4 py-2.5 font-semibold">
                    {t.admin.colLease}
                  </th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    {t.admin.colAction}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leasedGaps.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-sm text-muted-foreground"
                    >
                      {t.admin.noLeases}
                    </td>
                  </tr>
                ) : (
                  leasedGaps.map((g) => {
                    const expired = isLeaseExpired(g.lease_expires_at);
                    return (
                      <tr
                        key={g.id}
                        className="transition-colors hover:bg-muted/40"
                      >
                        <td className="px-4 py-3">
                          <Link
                            href={`/gaps/${g.id}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            <span className="font-mono text-xs">{g.zone_code}</span>{" "}
                            <span className="text-foreground">{g.zone_name}</span>
                          </Link>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {formatLocalizedCategory(g.category, locale)} (
                            {formatLocaleNumber(g.quantity_needed, locale)})
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">
                          {localizeOrgName(g.claimed_by_org?.name, locale)}
                        </td>
                        <td className="px-4 py-3">
                          <GapStatusBadge status={g.status} />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {expired ? (
                            <Badge variant="warning">{t.dashboard.expired}</Badge>
                          ) : (
                            formatLocalizedLeaseCountdown(
                              g.lease_expires_at,
                              locale
                            )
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
                              ? t.admin.releasingBtn
                              : t.admin.releaseBtn}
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
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" strokeWidth={1.75} />
              {t.admin.orgsTitle}
              <span className="font-mono text-xs font-normal text-muted-foreground">
                {formatLocaleNumber(organizations.length, locale)}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <ul className="divide-y divide-border rounded-lg border border-border">
              {organizations.map((org) => (
                <li
                  key={org.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                >
                  <span className="truncate font-medium">
                    {localizeOrgName(org.name, locale)}
                  </span>
                  <SectorBadge sector={org.sector} />
                </li>
              ))}
            </ul>

            <form
              onSubmit={handleCreateOrg}
              className="space-y-2.5 border-t border-border pt-4"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                {t.admin.registerOrg}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  required
                  placeholder={t.admin.orgPlaceholder}
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                />
                <Select
                  aria-label="Organization sector"
                  className="sm:w-44"
                  value={orgSector}
                  onChange={(e) => setOrgSector(e.target.value as Sector)}
                >
                  <option value="public">
                    {formatLocalizedSector("public", locale)}
                  </option>
                  <option value="private">
                    {formatLocalizedSector("private", locale)}
                  </option>
                  <option value="civil_society">
                    {formatLocalizedSector("civil_society", locale)}
                  </option>
                </Select>
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={savingOrg}
                className="w-full sm:w-auto"
              >
                <Plus className="h-3.5 w-3.5" />
                {savingOrg ? t.admin.saving : t.admin.addOrgBtn}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" strokeWidth={1.75} />
              {t.admin.scenariosTitle}
              <span className="font-mono text-xs font-normal text-muted-foreground">
                {formatLocaleNumber(scenarios.length, locale)}
              </span>
            </CardTitle>
            <CardDescription>{t.admin.scenariosDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <ul className="divide-y divide-border rounded-lg border border-border">
              {scenarios.map((sc) => {
                const localizedSc = localizeScenario(sc, locale);
                return (
                  <li key={sc.id} className="px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-sm font-semibold">
                        {localizedSc.title}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {sc.slug}
                      </span>
                    </div>
                    <p
                      className="mt-0.5 truncate text-xs text-muted-foreground"
                      title={localizedSc.description}
                    >
                      {localizedSc.description}
                    </p>
                  </li>
                );
              })}
            </ul>

            <form
              onSubmit={handleCreateScenario}
              className="space-y-2.5 border-t border-border pt-4"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                {t.admin.addScenario}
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
                  placeholder={locale === "bn" ? "দৃশ্যপটের শিরোনাম" : "Scenario Title"}
                  value={scTitle}
                  onChange={(e) => setScTitle(e.target.value)}
                />
              </div>
              <Input
                required
                placeholder={
                  locale === "bn"
                    ? "সংক্ষিপ্ত বিবরণ (কমপক্ষে ১০ অক্ষর)"
                    : "Short description (min 10 chars)"
                }
                value={scDesc}
                onChange={(e) => setScDesc(e.target.value)}
              />
              <Button
                type="submit"
                size="sm"
                disabled={savingScenario}
                className="w-full sm:w-auto"
              >
                <Plus className="h-3.5 w-3.5" />
                {savingScenario
                  ? t.admin.creating
                  : t.admin.createScenarioBtn}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* System Audit Logs */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" strokeWidth={1.75} />
            {t.admin.auditTitle}
            <span className="font-mono text-xs font-normal text-muted-foreground">
              {formatLocaleNumber(recentLogs.length, locale)}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {recentLogs.length > 0 && (
            <div className="border-b border-border p-3.5 sm:p-4">
              <AuditIntegritySeal
                scopeId="coalitionhub-system-audit"
                logs={recentLogs}
                compact
              />
            </div>
          )}
          {/* Mobile Audit Event Cards */}
          <div className="divide-y divide-border md:hidden">
            {recentLogs.map((log) => (
              <div key={log.id} className="space-y-1.5 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-mono font-semibold text-foreground">
                    {formatLocalizedEventType(log.event_type, locale)}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {formatLocalizedTimestamp(log.created_at, locale)}
                  </span>
                </div>
                <div className="text-muted-foreground">
                  {log.actor?.full_name ?? "System"} ·{" "}
                  {localizeOrgName(log.actor_org?.name, locale)}
                </div>
                {log.metadata && Object.keys(log.metadata).length > 0 && (
                  <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-sm border border-border bg-muted/40 px-2 py-1 font-mono text-[10px] text-muted-foreground">
                    {JSON.stringify(log.metadata)}
                  </pre>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Audit Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold text-muted-foreground">
                  <th className="px-4 py-2.5 font-semibold">
                    {t.admin.colTimestamp}
                  </th>
                  <th className="px-4 py-2.5 font-semibold">
                    {t.admin.colEvent}
                  </th>
                  <th className="px-4 py-2.5 font-semibold">
                    {t.admin.colActor}
                  </th>
                  <th className="px-4 py-2.5 font-semibold">
                    {t.admin.colOrg}
                  </th>
                  <th className="px-4 py-2.5 font-semibold">
                    {t.admin.colMetadata}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="transition-colors hover:bg-muted/35"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-muted-foreground">
                      {formatLocalizedTimestamp(log.created_at, locale)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-foreground">
                      {formatLocalizedEventType(log.event_type, locale)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {log.actor?.full_name ?? "System"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {localizeOrgName(log.actor_org?.name, locale)}
                    </td>
                    <td
                      className="max-w-md truncate px-4 py-2.5 font-mono text-[11px] text-muted-foreground"
                      title={JSON.stringify(log.metadata)}
                    >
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
