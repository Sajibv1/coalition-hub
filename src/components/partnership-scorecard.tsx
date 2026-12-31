"use client";

import * as React from "react";
import { Building2, Globe2, Handshake, PackageCheck } from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { computePartnershipMetrics } from "@/lib/domain/analytics";
import type { GapWithRelations, Sector } from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedSector,
} from "@/lib/i18n/formatters";

interface PartnershipScorecardProps {
  gaps: readonly GapWithRelations[];
  scenarioTitle?: string;
}

const SECTOR_BAR_CONFIG: readonly {
  sector: Sector;
  barClass: string;
  dotClass: string;
}[] = [
  { sector: "public", barClass: "bg-info", dotClass: "bg-info" },
  { sector: "private", barClass: "bg-coal", dotClass: "bg-coal" },
  { sector: "civil_society", barClass: "bg-ok", dotClass: "bg-ok" },
];

export function PartnershipScorecard({
  gaps,
  scenarioTitle,
}: PartnershipScorecardProps) {
  const { locale, messages: t } = useLocale();
  const m = React.useMemo(() => computePartnershipMetrics(gaps), [gaps]);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-border py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Globe2 className="h-4 w-4 text-primary" strokeWidth={1.75} />
            {t.scorecard.title}
          </CardTitle>
          <div className="flex items-center gap-1.5">
            {scenarioTitle && (
              <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
                {scenarioTitle}
              </span>
            )}
            <Badge variant="default">{t.scorecard.badge}</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="grid gap-5 p-4 sm:p-5 lg:grid-cols-12">
        {/* Three compact SDG impact metrics */}
        <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-3 sm:gap-3 lg:col-span-6">
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Handshake className="h-3.5 w-3.5 text-coal" strokeWidth={1.75} />
              {t.scorecard.multiSector}
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-2xl font-bold tabular-nums tracking-tight text-foreground">
                {formatLocaleNumber(m.multiSectorCoalitions, locale)}
              </span>
              <span className="text-xs text-muted-foreground">
                / {formatLocaleNumber(m.totalGaps, locale)}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {formatLocaleNumber(m.triSectorCoalitions, locale)}{" "}
              {t.scorecard.triSectorSuffix}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <PackageCheck className="h-3.5 w-3.5 text-ok" strokeWidth={1.75} />
              {t.scorecard.unitsMobilized}
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-2xl font-bold tabular-nums tracking-tight text-ok">
                {formatLocaleNumber(m.mobilizationRatePct, locale)}%
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
              {formatLocaleNumber(m.unitsMobilized, locale)} /{" "}
              {formatLocaleNumber(m.totalUnitsNeeded, locale)}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Building2 className="h-3.5 w-3.5 text-info" strokeWidth={1.75} />
              {t.scorecard.activePartners}
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-2xl font-bold tabular-nums tracking-tight text-info">
                {formatLocaleNumber(m.uniqueParticipatingOrgs, locale)}
              </span>
              <span className="text-xs text-muted-foreground">
                {t.scorecard.orgsUnit}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {formatLocaleNumber(m.totalPledges, locale)}{" "}
              {t.scorecard.legPledgesSuffix}
            </p>
          </div>
        </div>

        {/* Cross-sector pledge balance bar */}
        <div className="flex flex-col justify-center space-y-2.5 lg:col-span-6 lg:border-l lg:border-border lg:pl-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">
              {t.scorecard.sectorBalance}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {formatLocaleNumber(m.totalPledges, locale)}{" "}
              {t.scorecard.totalLegsSuffix}
            </span>
          </div>

          <div
            className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={t.scorecard.sectorBalance}
          >
            {m.totalPledges > 0 ? (
              SECTOR_BAR_CONFIG.map((cfg) => {
                const count = m.sectorPledgeCounts[cfg.sector];
                const pct = (count / m.totalPledges) * 100;
                if (pct <= 0) return null;
                return (
                  <div
                    key={cfg.sector}
                    className={`${cfg.barClass} transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                    title={`${formatLocalizedSector(cfg.sector, locale)}: ${formatLocaleNumber(count, locale)} (${formatLocaleNumber(Math.round(pct), locale)}%)`}
                  />
                );
              })
            ) : (
              <div className="h-full w-full bg-border/60" />
            )}
          </div>

          <div className="grid grid-cols-1 gap-1.5 pt-0.5 sm:grid-cols-3 sm:gap-2">
            {SECTOR_BAR_CONFIG.map((cfg) => {
              const count = m.sectorPledgeCounts[cfg.sector];
              const pct =
                m.totalPledges > 0 ? Math.round((count / m.totalPledges) * 100) : 0;
              return (
                <div
                  key={cfg.sector}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground sm:text-[11px]"
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${cfg.dotClass}`} />
                  <span className="truncate">
                    {formatLocalizedSector(cfg.sector, locale)}
                  </span>
                  <span className="ml-auto shrink-0 font-mono font-semibold text-foreground">
                    {formatLocaleNumber(count, locale)}
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      ({formatLocaleNumber(pct, locale)}%)
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
