"use client";

import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Search } from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { GapStatusBadge, PriorityBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isLeaseActive, isLeaseExpired } from "@/lib/domain/lease";
import { REQUIRED_COALITION_LEGS } from "@/lib/domain/state-machine";
import type { GapWithRelations } from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
  formatLocalizedLeaseCountdown,
  formatLocalizedLeg,
  localizeOrgName,
} from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils";

interface DashboardZoneMatrixProps {
  filteredGaps: GapWithRelations[];
  now: Date;
  highlightedGapIds: Set<string>;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

export function DashboardZoneMatrix({
  filteredGaps,
  now,
  highlightedGapIds,
  hasActiveFilters,
  onClearFilters,
}: DashboardZoneMatrixProps) {
  const { locale, messages: t } = useLocale();

  return (
    <>
      {/* Mobile Card List (replaces wide horizontal table on phones) */}
      <div className="divide-y divide-border md:hidden">
        {filteredGaps.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                <Search className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {t.dashboard.noMatches}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t.dashboard.noMatchesHint}
                </p>
              </div>
              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={onClearFilters}>
                  {t.dashboard.clearFilters}
                </Button>
              )}
            </div>
          </div>
        ) : (
          filteredGaps.map((gap) => {
            const leaseActive = isLeaseActive(gap.lease_expires_at, now);
            const leaseExpired =
              Boolean(gap.claimed_by_org_id) &&
              isLeaseExpired(gap.lease_expires_at, now) &&
              gap.status !== "verified";
            const pledgeByLeg = new Map(
              (gap.coalition_pledges ?? []).map((p) => [p.leg_type, p])
            );
            const isHighlighted = highlightedGapIds.has(gap.id);

            return (
              <div
                key={gap.id}
                className={cn(
                  "space-y-3 p-4 transition-colors",
                  isHighlighted && "bg-primary-soft/60"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-primary">
                        {gap.zone_code}
                      </span>
                      <PriorityBadge priority={gap.priority} />
                    </div>
                    <div className="mt-1 text-sm font-semibold text-foreground">
                      {gap.zone_name}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {formatLocalizedCategory(gap.category, locale)} ·{" "}
                      <span className="font-mono tabular-nums text-foreground">
                        {formatLocaleNumber(gap.quantity_needed, locale)}{" "}
                        {t.dashboard.units}
                      </span>
                    </div>
                  </div>
                  <GapStatusBadge status={gap.status} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">
                    {t.dashboard.colLease}
                  </span>
                  {gap.status === "verified" ? (
                    <span className="inline-flex items-center gap-1 font-medium text-ok">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t.dashboard.done}
                    </span>
                  ) : leaseActive && gap.claimed_by_org ? (
                    <span className="truncate font-medium text-foreground">
                      {localizeOrgName(gap.claimed_by_org.name, locale, true)}{" "}
                      <span className="font-mono text-[11px] text-info">
                        (
                        {formatLocalizedLeaseCountdown(
                          gap.lease_expires_at,
                          locale,
                          now
                        )}
                        )
                      </span>
                    </span>
                  ) : leaseExpired ? (
                    <Badge variant="warning">{t.dashboard.expired}</Badge>
                  ) : (
                    <span className="text-muted-foreground">
                      {t.dashboard.unclaimed}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {REQUIRED_COALITION_LEGS.map((leg) => {
                      const filled = pledgeByLeg.has(leg);
                      const legInfo = formatLocalizedLeg(leg, locale);
                      return (
                        <span
                          key={leg}
                          className={cn(
                            "rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold",
                            filled
                              ? "border-ok-border bg-ok-bg text-ok"
                              : "border-border bg-muted/60 text-muted-foreground"
                          )}
                        >
                          {legInfo.shortLabel}
                        </span>
                      );
                    })}
                  </div>
                  <Link
                    href={`/gaps/${gap.id}`}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    {t.dashboard.openAction}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop & Tablet Tabular Matrix */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[820px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold text-muted-foreground">
              <th className="px-4 py-2.5 font-semibold">{t.dashboard.colZone}</th>
              <th className="px-4 py-2.5 font-semibold">
                {t.dashboard.colResource}
              </th>
              <th className="px-4 py-2.5 font-semibold">
                {t.dashboard.colPriority}
              </th>
              <th className="px-4 py-2.5 font-semibold">
                {t.dashboard.colStatus}
              </th>
              <th className="px-4 py-2.5 font-semibold">
                {t.dashboard.colLease}
              </th>
              <th className="px-4 py-2.5 font-semibold">
                {t.dashboard.colCoalition}
              </th>
              <th className="px-4 py-2.5 text-right">
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredGaps.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center">
                  <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                      <Search className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {t.dashboard.noMatches}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {t.dashboard.noMatchesHint}
                      </p>
                    </div>
                    {hasActiveFilters && (
                      <Button variant="outline" size="sm" onClick={onClearFilters}>
                        {t.dashboard.clearFilters}
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              filteredGaps.map((gap) => {
                const leaseActive = isLeaseActive(gap.lease_expires_at, now);
                const leaseExpired =
                  Boolean(gap.claimed_by_org_id) &&
                  isLeaseExpired(gap.lease_expires_at, now) &&
                  gap.status !== "verified";
                const pledgeByLeg = new Map(
                  (gap.coalition_pledges ?? []).map((p) => [p.leg_type, p])
                );
                const isHighlighted = highlightedGapIds.has(gap.id);

                return (
                  <tr
                    key={gap.id}
                    className={cn(
                      "transition-colors hover:bg-muted/45",
                      isHighlighted && "bg-primary-soft/60"
                    )}
                  >
                    <td className="px-4 py-3 align-middle">
                      <div className="font-mono text-[11px] font-semibold text-primary">
                        {gap.zone_code}
                      </div>
                      <div className="mt-0.5 font-medium text-foreground">
                        {gap.zone_name}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="font-medium">
                        {formatLocalizedCategory(gap.category, locale)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                        {formatLocaleNumber(gap.quantity_needed, locale)}{" "}
                        {t.dashboard.units}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <PriorityBadge priority={gap.priority} />
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <GapStatusBadge status={gap.status} />
                    </td>
                    <td className="px-4 py-3 align-middle">
                      {gap.status === "verified" ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ok">
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                          />
                          {t.dashboard.done}
                        </span>
                      ) : leaseActive && gap.claimed_by_org ? (
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-foreground">
                            {localizeOrgName(gap.claimed_by_org.name, locale)}
                          </div>
                          <div className="font-mono text-[11px] text-info">
                            {formatLocalizedLeaseCountdown(
                              gap.lease_expires_at,
                              locale,
                              now
                            )}
                          </div>
                        </div>
                      ) : leaseExpired ? (
                        <Badge variant="warning">{t.dashboard.expired}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {t.dashboard.unclaimed}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="flex flex-wrap gap-1">
                        {REQUIRED_COALITION_LEGS.map((leg) => {
                          const pledge = pledgeByLeg.get(leg);
                          const filled = Boolean(pledge);
                          const legInfo = formatLocalizedLeg(leg, locale);
                          const tooltip = filled
                            ? `${legInfo.label}: ${localizeOrgName(pledge?.organization?.name, locale)}${pledge?.note ? ` (${pledge.note})` : ""}`
                            : `${legInfo.label}: ${t.map.openLeg} (${legInfo.recommendedSectorLabel})`;

                          return (
                            <span
                              key={leg}
                              title={tooltip}
                              className={cn(
                                "rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold",
                                filled
                                  ? "border-ok-border bg-ok-bg text-ok"
                                  : "border-border bg-muted/60 text-muted-foreground"
                              )}
                            >
                              {legInfo.shortLabel}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right align-middle">
                      <Link
                        href={`/gaps/${gap.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-input bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                      >
                        {t.dashboard.openAction}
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
    </>
  );
}
