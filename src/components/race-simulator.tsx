"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { markChecklistStep } from "@/lib/demo-checklist";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
  localizeOrgName,
} from "@/lib/i18n/formatters";

export interface RaceTargetOption {
  id: string;
  zone_code: string;
  zone_name: string;
  category: string;
  status: string;
}

interface RaceParticipant {
  label: string;
  org_name: string;
  sector: string;
  http_status: number;
  ok: boolean;
  latency_ms: number;
  message: string;
  lease_expires_at: string | null;
  suggested_next_gap: {
    id: string;
    zone_code: string;
    zone_name: string;
    category: string;
    priority: string;
    quantity_needed: number;
  } | null;
}

interface RaceTestResponse {
  ok: boolean;
  synthetic_demo: boolean;
  executed_at: string;
  serialized_correctly: boolean;
  auto_released: boolean;
  target_gap: {
    id: string;
    zone_code: string;
    zone_name: string;
    category: string;
    scenario_title: string;
  };
  participants: RaceParticipant[];
  error?: string;
}

interface RaceSimulatorProps {
  fixedGapId?: string;
  fixedGapLabel?: string;
  claimableGaps?: RaceTargetOption[];
  onCompleted?: () => void;
  compact?: boolean;
}

export function RaceSimulator({
  fixedGapId,
  fixedGapLabel,
  claimableGaps = [],
  onCompleted,
  compact = false,
}: RaceSimulatorProps) {
  const { locale, messages: t } = useLocale();
  const [selectedGapId, setSelectedGapId] = React.useState(
    fixedGapId ?? claimableGaps[0]?.id ?? ""
  );
  const [autoRelease, setAutoRelease] = React.useState(true);
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<RaceTestResponse | null>(null);

  const effectiveGapId =
    fixedGapId ??
    (claimableGaps.some((g) => g.id === selectedGapId)
      ? selectedGapId
      : claimableGaps[0]?.id ?? "");

  async function handleRunRace() {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/demo/race-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gap_id: effectiveGapId || undefined,
          auto_release: autoRelease,
          lease_hours: 6,
        }),
      });
      const json = (await res.json()) as RaceTestResponse;
      if (!res.ok) {
        setError(json.error ?? "Race test could not execute.");
        return;
      }
      setResult(json);
      markChecklistStep("race_tested");
      onCompleted?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error while executing race."
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <Card className="border-primary/25">
      <CardHeader className={compact ? "pb-3" : undefined}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" strokeWidth={1.75} />
            {t.race.title}
          </CardTitle>
          <Badge variant="warning">{t.race.badge}</Badge>
        </div>
        <CardDescription>{t.race.desc}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {fixedGapId ? (
            <div className="flex-1 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {t.race.targetLabel}:{" "}
              <span className="font-semibold text-foreground">
                {fixedGapLabel ?? fixedGapId}
              </span>
            </div>
          ) : claimableGaps.length > 0 ? (
            <Select
              aria-label={t.race.targetLabel}
              value={effectiveGapId}
              onChange={(e) => setSelectedGapId(e.target.value)}
              className="flex-1"
            >
              {claimableGaps.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.zone_code} · {g.zone_name} (
                  {formatLocalizedCategory(g.category, locale)})
                </option>
              ))}
            </Select>
          ) : (
            <div className="flex-1 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {t.race.autoSelect}
            </div>
          )}

          <Button
            type="button"
            onClick={() => void handleRunRace()}
            disabled={running}
            className="w-full shrink-0 sm:w-auto"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t.race.runningBtn}
              </>
            ) : result ? (
              <>
                <RotateCcw className="h-4 w-4" />
                {t.race.runAgainBtn}
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                {t.race.runBtn}
              </>
            )}
          </Button>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={autoRelease}
            onChange={(e) => setAutoRelease(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-input accent-primary"
          />
          <span>{t.race.autoReleaseLabel}</span>
        </label>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-crit-border bg-crit-bg p-3 text-xs text-crit"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="space-y-3 border-t border-border pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ok-border bg-ok-bg px-3 py-2 text-xs text-ok">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {result.serialized_correctly
                  ? t.race.serializedBanner
                  : t.race.completedBanner}
              </span>
              <span className="font-mono text-[11px]">
                {result.target_gap.zone_code} ·{" "}
                {result.auto_released ? t.race.autoReleased : t.race.leaseHeld}
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {result.participants.map((p) => {
                const won = p.http_status === 200;
                return (
                  <div
                    key={p.label}
                    className={
                      won
                        ? "rounded-lg border border-ok-border bg-ok-bg/40 p-3.5"
                        : "rounded-lg border border-crit-border bg-crit-bg/40 p-3.5"
                    }
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-xs font-semibold text-foreground">
                        {localizeOrgName(p.org_name, locale, true)}
                      </span>
                      <Badge variant={won ? "success" : "destructive"}>
                        HTTP {p.http_status}
                      </Badge>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                      {won ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-ok" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-crit" />
                      )}
                      <span>{formatLocaleNumber(p.latency_ms, locale)} ms</span>
                      <span>·</span>
                      <span className="truncate">{p.message}</span>
                    </div>

                    {!won && p.suggested_next_gap && (
                      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-2">
                        <div className="min-w-0 text-[11px]">
                          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                            {t.race.redirectedLabel}
                          </div>
                          <div className="truncate font-medium text-foreground">
                            {p.suggested_next_gap.zone_code} ·{" "}
                            {p.suggested_next_gap.zone_name}
                          </div>
                        </div>
                        <Link
                          href={`/gaps/${p.suggested_next_gap.id}`}
                          className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-primary px-2 py-1 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
                        >
                          {t.race.openBtn}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
