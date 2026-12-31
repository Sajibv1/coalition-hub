"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight, Clock, Compass, MapPin, ShieldCheck } from "lucide-react";
import type { MapMarkerPoint } from "@/components/leaflet-map-canvas";
import { useLocale } from "@/components/locale-provider";
import { GapStatusBadge, PriorityBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { getSyntheticZoneCoordinates } from "@/lib/domain/geo";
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

const LeafletMapCanvas = dynamic(
  () =>
    import("@/components/leaflet-map-canvas").then((m) => m.LeafletMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[260px] w-full items-center justify-center bg-muted/40 text-xs text-muted-foreground sm:h-[330px] lg:h-[360px]">
        Loading interactive map...
      </div>
    ),
  }
);

interface ZoneSchematicMapProps {
  gaps: readonly GapWithRelations[];
  now: Date;
  highlightedGapIds?: ReadonlySet<string>;
}

function getZoneVisualTokens(gap: GapWithRelations, now: Date) {
  const leaseExpired =
    Boolean(gap.claimed_by_org_id) &&
    isLeaseExpired(gap.lease_expires_at, now) &&
    gap.status !== "verified";
  const leaseActive =
    Boolean(gap.claimed_by_org_id) &&
    isLeaseActive(gap.lease_expires_at, now) &&
    gap.status !== "verified";

  if (gap.status === "verified") {
    return { colorVar: "var(--ok)", bgVar: "var(--ok-bg)", needsAttention: false };
  }
  if (gap.status === "in_transit") {
    return {
      colorVar: "var(--transit)",
      bgVar: "var(--transit-bg)",
      needsAttention: false,
    };
  }
  if (gap.status === "coalition_ready") {
    return {
      colorVar: "var(--coal)",
      bgVar: "var(--coal-bg)",
      needsAttention: false,
    };
  }
  if (leaseExpired) {
    return {
      colorVar: "var(--warn)",
      bgVar: "var(--warn-bg)",
      needsAttention: true,
    };
  }
  if (leaseActive) {
    return {
      colorVar: "var(--info)",
      bgVar: "var(--info-bg)",
      needsAttention: false,
    };
  }
  if (gap.priority === "critical") {
    return {
      colorVar: "var(--crit)",
      bgVar: "var(--crit-bg)",
      needsAttention: true,
    };
  }
  return {
    colorVar: "var(--warn)",
    bgVar: "var(--warn-bg)",
    needsAttention: true,
  };
}

export function ZoneSchematicMap({
  gaps,
  now,
  highlightedGapIds,
}: ZoneSchematicMapProps) {
  const { locale, messages: t } = useLocale();
  const [selectedId, setSelectedId] = React.useState<string | null>(
    gaps[0]?.id ?? null
  );

  const enrichedZones = React.useMemo(
    () =>
      gaps.map((gap) => {
        const coords = getSyntheticZoneCoordinates(
          gap.zone_code,
          gap.scenario?.slug
        );
        const visual = getZoneVisualTokens(gap, now);
        const pledgedSet = new Set(
          (gap.coalition_pledges ?? []).map((p) => p.leg_type)
        );
        const legsFilled: [boolean, boolean, boolean] = [
          pledgedSet.has("funding_transport"),
          pledgedSet.has("supplies"),
          pledgedSet.has("last_mile_delivery"),
        ];
        const point: MapMarkerPoint = {
          id: gap.id,
          code: gap.zone_code,
          title: `${gap.zone_code} · ${gap.zone_name}`,
          subtitle: `${formatLocalizedCategory(gap.category, locale)} (${formatLocaleNumber(gap.quantity_needed, locale)})`,
          lat: coords.lat,
          lng: coords.lng,
          color: visual.colorVar,
          bg: visual.bgVar,
          pulse: visual.needsAttention || (highlightedGapIds?.has(gap.id) ?? false),
          legsFilled,
        };
        return { gap, coords, visual, point };
      }),
    [gaps, now, highlightedGapIds, locale]
  );

  const markerPoints = React.useMemo(
    () => enrichedZones.map((z) => z.point),
    [enrichedZones]
  );

  const selectedZone =
    enrichedZones.find((z) => z.gap.id === selectedId) ??
    enrichedZones[0] ??
    null;

  if (gaps.length === 0) {
    return (
      <div className="px-4 py-12 text-center text-sm text-muted-foreground">
        {t.map.empty}
      </div>
    );
  }

  return (
    <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-12">
      {/* Real Interactive Leaflet Map */}
      <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-muted/35 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/85 px-3.5 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-foreground">
            <Compass className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>{t.map.title}</span>
            <Badge variant="warning">{t.map.syntheticBadge}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-crit" /> {t.map.legendOpen}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-info" /> {t.map.legendLeased}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-coal" /> {t.map.legendReady}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-ok" /> {t.map.legendVerified}
            </span>
          </div>
        </div>

        <LeafletMapCanvas
          points={markerPoints}
          selectedId={selectedZone?.gap.id ?? null}
          onSelect={setSelectedId}
        />

        {/* Thumb-friendly zone quick-select strip on mobile/tablet */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-border bg-card/90 px-3 py-2 lg:hidden">
          {enrichedZones.map(({ gap, visual }) => {
            const isSelected = selectedZone?.gap.id === gap.id;
            return (
              <button
                key={gap.id}
                type="button"
                onClick={() => setSelectedId(gap.id)}
                className={cn(
                  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors",
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-muted"
                )}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: isSelected ? "currentColor" : visual.colorVar,
                  }}
                />
                {gap.zone_code}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Zone Inspector */}
      {selectedZone && (
        <div className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-4 lg:col-span-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-primary">
                  <MapPin className="h-3.5 w-3.5" />
                  {selectedZone.gap.zone_code}
                </div>
                <h3 className="mt-0.5 text-base font-bold tracking-tight text-foreground">
                  {selectedZone.gap.zone_name}
                </h3>
                <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                  {selectedZone.coords.lat.toFixed(3)}°N,{" "}
                  {selectedZone.coords.lng.toFixed(3)}°E ·{" "}
                  {selectedZone.coords.regionLabel}
                </div>
              </div>
              <PriorityBadge priority={selectedZone.gap.priority} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <GapStatusBadge status={selectedZone.gap.status} />
              <span className="font-mono text-xs text-muted-foreground">
                {formatLocalizedCategory(selectedZone.gap.category, locale)} ·{" "}
                <strong className="text-foreground">
                  {formatLocaleNumber(selectedZone.gap.quantity_needed, locale)}
                </strong>{" "}
                {t.dashboard.units}
              </span>
            </div>

            {/* Lease summary */}
            <div className="rounded-lg border border-border bg-muted/35 p-3 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {t.map.leaseStatus}
                </span>
                <span className="font-mono font-semibold text-foreground">
                  {selectedZone.gap.status === "verified"
                    ? t.map.legendVerified
                    : formatLocalizedLeaseCountdown(
                        selectedZone.gap.lease_expires_at,
                        locale,
                        now
                      )}
                </span>
              </div>
              {selectedZone.gap.claimed_by_org && (
                <div className="mt-1 truncate font-medium text-foreground">
                  {t.map.holder}:{" "}
                  {localizeOrgName(selectedZone.gap.claimed_by_org.name, locale)}
                </div>
              )}
            </div>

            {/* 3-Leg Coalition Breakdown */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t.map.coalitionHeading}
              </div>
              {REQUIRED_COALITION_LEGS.map((leg) => {
                const pledge = (selectedZone.gap.coalition_pledges ?? []).find(
                  (p) => p.leg_type === leg
                );
                const legInfo = formatLocalizedLeg(leg, locale);
                return (
                  <div
                    key={leg}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs",
                      pledge
                        ? "border-ok-border bg-ok-bg/50"
                        : "border-border bg-muted/25"
                    )}
                  >
                    <span className="font-medium text-foreground">
                      {legInfo.shortLabel}
                    </span>
                    {pledge ? (
                      <span className="inline-flex items-center gap-1 truncate text-[11px] font-medium text-ok">
                        <ShieldCheck className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {pledge.organization?.name
                            ? localizeOrgName(
                                pledge.organization.name,
                                locale,
                                true
                              )
                            : t.map.committed}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        {t.map.openLeg}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <Link
            href={`/gaps/${selectedZone.gap.id}`}
            className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t.map.openWorkspace}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
