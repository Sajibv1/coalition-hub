"use client";

import * as React from "react";
import {
  GitFork,
  History,
  Loader2,
  Package,
  Truck,
  Users,
} from "lucide-react";
import { AuditIntegritySeal } from "@/components/audit-integrity-seal";
import { useLocale } from "@/components/locale-provider";
import { SectorBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { REQUIRED_COALITION_LEGS } from "@/lib/domain/state-machine";
import type {
  CoalitionPledge,
  GapWithRelations,
  HandoffLog,
  LegType,
} from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedEventType,
  formatLocalizedLeg,
  formatLocalizedPledgeStatus,
  formatLocalizedTimestamp,
  localizeOrgName,
} from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils";

const LEG_ICONS: Record<LegType, React.ElementType> = {
  funding_transport: Truck,
  supplies: Package,
  last_mile_delivery: Users,
};

interface GapCoalitionAuditColumnProps {
  gap: GapWithRelations;
  pledges: CoalitionPledge[];
  pledgeByLeg: Map<LegType, CoalitionPledge>;
  completeness: number;
  pledgingLeg: LegType | null;
  pledgeNotes: Record<LegType, string>;
  onPledgeNoteChange: (leg: LegType, value: string) => void;
  onPledgeLeg: (leg: LegType) => void;
  logs: HandoffLog[];
  serverChainVerified?: boolean | null;
}

export function GapCoalitionAuditColumn({
  gap,
  pledges,
  pledgeByLeg,
  completeness,
  pledgingLeg,
  pledgeNotes,
  onPledgeNoteChange,
  onPledgeLeg,
  logs,
  serverChainVerified = null,
}: GapCoalitionAuditColumnProps) {
  const { locale, messages: t } = useLocale();

  return (
    <div className="min-w-0 space-y-5 lg:col-span-7">
      {/* 3. 3-Leg Split Coalition Fulfillment Panel */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <GitFork className="h-4 w-4 text-primary" strokeWidth={1.75} />
              {t.gapDetail.coalitionTitle} (
              {formatLocaleNumber(completeness, locale)}%)
            </CardTitle>
            <Badge variant={completeness === 100 ? "success" : "info"}>
              {formatLocaleNumber(pledges.length, locale)} /{" "}
              {formatLocaleNumber(REQUIRED_COALITION_LEGS.length, locale)}{" "}
              {t.gapDetail.legsUnit}
            </Badge>
          </div>
          <div className="space-y-2">
            <CardDescription>{t.gapDetail.coalitionDesc}</CardDescription>
            <div className="flex gap-1" aria-hidden="true">
              {REQUIRED_COALITION_LEGS.map((leg) => (
                <div
                  key={leg}
                  className={cn(
                    "h-1 flex-1 rounded-full",
                    pledgeByLeg.has(leg) ? "bg-ok" : "bg-border"
                  )}
                />
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {REQUIRED_COALITION_LEGS.map((leg) => {
            const meta = formatLocalizedLeg(leg, locale);
            const existing = pledgeByLeg.get(leg);
            const Icon = LEG_ICONS[leg];

            return (
              <div
                key={leg}
                title={meta.description}
                className={cn(
                  "rounded-lg border p-4 transition-colors",
                  existing
                    ? "border-ok-border/80 bg-ok-bg/45"
                    : "border-border bg-muted/25"
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border",
                        existing
                          ? "border-ok-border bg-ok text-background"
                          : "border-border bg-card text-muted-foreground"
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {meta.label}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {meta.recommendedSectorLabel}
                        </Badge>
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {meta.description}
                      </div>
                    </div>
                  </div>

                  {existing ? (
                    <Badge variant="success">
                      {formatLocalizedPledgeStatus(existing.status, locale)}
                    </Badge>
                  ) : (
                    <Badge variant="warning">{t.map.openLeg}</Badge>
                  )}
                </div>

                {existing ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ok-border/60 pt-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {localizeOrgName(existing.organization?.name, locale)}
                      </span>
                      {existing.organization?.sector && (
                        <SectorBadge sector={existing.organization.sector} />
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {formatLocalizedTimestamp(existing.created_at, locale)}
                    </span>
                    {existing.note && (
                      <div className="w-full rounded-sm border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground">
                        {existing.note}
                      </div>
                    )}
                  </div>
                ) : (
                  gap.status !== "verified" &&
                  gap.status !== "in_transit" && (
                    <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row">
                      <Input
                        placeholder={t.gapDetail.pledgeNotePlaceholder}
                        value={pledgeNotes[leg]}
                        onChange={(e) => onPledgeNoteChange(leg, e.target.value)}
                      />
                      <Button
                        size="sm"
                        className="h-9 shrink-0"
                        disabled={pledgingLeg !== null}
                        onClick={() => onPledgeLeg(leg)}
                      >
                        {pledgingLeg === leg && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        {pledgingLeg === leg
                          ? t.gapDetail.committing
                          : `${t.gapDetail.pledgeBtnPrefix} ${meta.shortLabel}`}
                      </Button>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* 4. Append-Only Handoff Audit Trail */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" strokeWidth={1.75} />
            {t.gapDetail.auditTrailTitle} (
            {formatLocaleNumber(logs.length, locale)})
          </CardTitle>
          <CardDescription>{t.gapDetail.auditTrailDesc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <AuditIntegritySeal
            scopeId={gap.id}
            logs={logs}
            compact
            serverChainVerified={serverChainVerified}
          />
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.gapDetail.noAuditEvents}
            </p>
          ) : (
            <ol className="space-y-4 border-l border-border pl-5">
              {logs.map((entry) => (
                <li key={entry.id} className="relative text-xs">
                  <span className="absolute -left-[25px] top-1 h-2 w-2 rounded-full bg-primary ring-4 ring-card" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-foreground">
                      {formatLocalizedEventType(entry.event_type, locale)}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {formatLocalizedTimestamp(entry.created_at, locale)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-muted-foreground">
                    {entry.actor?.full_name ?? "System"} ·{" "}
                    {localizeOrgName(entry.actor_org?.name, locale)}
                  </div>
                  {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                    <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap break-all rounded-sm border border-border bg-muted/50 px-2 py-1.5 font-mono text-[11px] text-muted-foreground sm:whitespace-pre sm:break-normal">
                      {JSON.stringify(entry.metadata)}
                    </pre>
                  )}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
