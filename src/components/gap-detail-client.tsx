"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  Printer,
  QrCode,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { GapCoalitionAuditColumn } from "@/components/gap-coalition-audit-column";
import { HandoffQrPass, PrintableWaybill } from "@/components/handoff-qr-pass";
import { useLocale } from "@/components/locale-provider";
import { PartnerMobilizationCard } from "@/components/partner-mobilization-card";
import { RaceSimulator } from "@/components/race-simulator";
import {
  GapStatusBadge,
  PriorityBadge,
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
import { markChecklistStep } from "@/lib/demo-checklist";
import { isLeaseActive, isLeaseExpired } from "@/lib/domain/lease";
import {
  GAP_STATUS_ORDER,
  getCoalitionCompleteness,
} from "@/lib/domain/state-machine";
import type {
  GapWithRelations,
  HandoffLog,
  LegType,
  Profile,
} from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
  formatLocalizedLeaseCountdown,
  formatLocalizedLeg,
  formatLocalizedStatus,
  formatLocalizedTimestamp,
  localizeOrgName,
  localizeScenario,
} from "@/lib/i18n/formatters";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface ConflictPayload {
  message: string;
  lease_expires_at?: string;
  suggested_next_gap?: {
    id: string;
    zone_code: string;
    zone_name: string;
    category: string;
    priority: string;
    quantity_needed: number;
  } | null;
}

  interface GapDetailClientProps {
  profile: Profile;
  gap: GapWithRelations;
  logs: HandoffLog[];
  initialVerifyCode?: string;
  serverChainVerified?: boolean | null;
}

export function GapDetailClient({
  profile,
  gap,
  logs,
  initialVerifyCode = "",
  serverChainVerified = null,
}: GapDetailClientProps) {
  const router = useRouter();
  const { locale, messages: t } = useLocale();
  const [leaseHours, setLeaseHours] = React.useState("6");
  const [claiming, setClaiming] = React.useState(false);
  const [releasing, setReleasing] = React.useState(false);
  const [conflict, setConflict] = React.useState<ConflictPayload | null>(null);
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const [pledgeNotes, setPledgeNotes] = React.useState<Record<LegType, string>>({
    funding_transport: "",
    supplies: "",
    last_mile_delivery: "",
  });
  const [pledgingLeg, setPledgingLeg] = React.useState<LegType | null>(null);

  const [issuingCode, setIssuingCode] = React.useState(false);
  const [issuedCode, setIssuedCode] = React.useState<string | null>(null);
  const [showDemoQr, setShowDemoQr] = React.useState(false);
  const [verifyCodeInput, setVerifyCodeInput] = React.useState(initialVerifyCode);
  const [custodianNote, setCustodianNote] = React.useState("");
  const [verifying, setVerifying] = React.useState(false);

  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  React.useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`gap-detail-${gap.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "gaps",
          filter: `id=eq.${gap.id}`,
        },
        () => router.refresh()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "coalition_pledges",
          filter: `gap_id=eq.${gap.id}`,
        },
        () => router.refresh()
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "handoff_logs",
          filter: `gap_id=eq.${gap.id}`,
        },
        () => router.refresh()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [gap.id, router]);

  const leaseActive = isLeaseActive(gap.lease_expires_at, now);
  const leaseExpired =
    Boolean(gap.claimed_by_org_id) &&
    isLeaseExpired(gap.lease_expires_at, now) &&
    gap.status !== "verified";
  const ownedByMyOrg =
    Boolean(profile.org_id) && gap.claimed_by_org_id === profile.org_id;

  const isSeededDemoInTransit =
    gap.zone_code === "UPZ-03-W06" && gap.status === "in_transit";
  const activePassCode =
    issuedCode ?? (showDemoQr && isSeededDemoInTransit ? "CH-7492" : null);

  React.useEffect(() => {
    if (leaseExpired) {
      markChecklistStep("expired_lease_inspected");
    }
  }, [leaseExpired]);

  function handlePrintWaybill() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  const pledges = gap.coalition_pledges ?? [];
  const pledgeByLeg = new Map(pledges.map((p) => [p.leg_type, p]));
  const completeness = getCoalitionCompleteness(pledges.map((p) => p.leg_type));

  const canReleaseLease =
    gap.status !== "verified" &&
    gap.status !== "in_transit" &&
    Boolean(gap.claimed_by_org_id) &&
    (profile.role === "admin" ||
      profile.role === "coordinator" ||
      ownedByMyOrg);

  const canIssueHandoff =
    gap.status !== "verified" &&
    gap.status !== "open" &&
    (profile.role === "admin" ||
      profile.role === "coordinator" ||
      (ownedByMyOrg && leaseActive));

  const currentStepIndex = GAP_STATUS_ORDER.indexOf(gap.status);
  const scenarioCopy = gap.scenario
    ? localizeScenario(gap.scenario, locale)
    : null;

  async function handleClaimLease() {
    setClaiming(true);
    setConflict(null);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/gaps/${gap.id}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lease_hours: Number(leaseHours) }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        lease_expires_at?: string;
        suggested_next_gap?: ConflictPayload["suggested_next_gap"];
      };

      if (res.status === 409) {
        markChecklistStep("race_tested");
        setConflict({
          message: json.message ?? json.error ?? t.gapDetail.conflictTitle,
          lease_expires_at: json.lease_expires_at,
          suggested_next_gap: json.suggested_next_gap ?? null,
        });
        return;
      }

      if (!res.ok) {
        setActionError(json.error ?? json.message ?? "Could not claim lease.");
        return;
      }

      setActionMessage(
        ownedByMyOrg ? t.gapDetail.leaseRenewedMsg : t.gapDetail.leaseSecuredMsg
      );
      router.refresh();
    } finally {
      setClaiming(false);
    }
  }

  async function handleReleaseLease() {
    setReleasing(true);
    setConflict(null);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/gaps/${gap.id}/claim`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "released_via_ui" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setActionError(json.error ?? json.message ?? "Failed to release lease.");
        return;
      }
      setActionMessage(t.gapDetail.leaseReleasedMsg);
      router.refresh();
    } finally {
      setReleasing(false);
    }
  }

  async function handlePledgeLeg(leg: LegType) {
    setPledgingLeg(leg);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/gaps/${gap.id}/pledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leg_type: leg,
          note: pledgeNotes[leg],
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        gap_status?: string;
      };
      if (!res.ok) {
        setActionError(json.error ?? "Could not record coalition pledge.");
        return;
      }
      setPledgeNotes((prev) => ({ ...prev, [leg]: "" }));
      markChecklistStep("coalition_pledged");
      const legShort = formatLocalizedLeg(leg, locale).shortLabel;
      setActionMessage(
        json.gap_status === "coalition_ready"
          ? t.gapDetail.allLegsReadyMsg
          : locale === "bn"
            ? `'${legShort}' ধাপের দায়িত্ব নিশ্চিত হয়েছে।`
            : `Pledged ${legShort} for ${profile.organization?.name ?? "your org"}.`
      );
      router.refresh();
    } finally {
      setPledgingLeg(null);
    }
  }

  async function handleIssueHandoff() {
    setIssuingCode(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/gaps/${gap.id}/handoff`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "issue",
          expires_hours: 6,
          custodian_note: custodianNote || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        handoff_code?: string;
        error?: string;
      };
      if (!res.ok) {
        setActionError(json.error ?? "Failed to issue handoff code.");
        return;
      }
      setIssuedCode(json.handoff_code ?? null);
      setActionMessage(t.gapDetail.codeIssuedMsg);
      router.refresh();
    } finally {
      setIssuingCode(false);
    }
  }

  async function handleVerifyHandoff(e: React.FormEvent) {
    e.preventDefault();
    setVerifying(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/gaps/${gap.id}/handoff`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          code: verifyCodeInput,
          custodian_note: custodianNote || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setActionError(json.error ?? "Verification failed.");
        return;
      }
      setVerifyCodeInput("");
      setIssuedCode(null);
      markChecklistStep("handoff_verified");
      setActionMessage(t.gapDetail.verifiedBanner);
      router.refresh();
    } finally {
      setVerifying(false);
    }
  }

  return (
    <>
      <PrintableWaybill
        gap={gap}
        logs={logs}
        activeCode={activePassCode}
        custodianNote={custodianNote || undefined}
      />

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8 print:hidden">
        {/* Breadcrumb + Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-2">
            <Link
              href={
                gap.scenario?.slug
                  ? `/dashboard?scenario=${encodeURIComponent(gap.scenario.slug)}`
                  : "/dashboard"
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.gapDetail.backToBoard}
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-sm border border-primary/20 bg-primary-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                {gap.zone_code}
              </span>
              <PriorityBadge priority={gap.priority} />
              <GapStatusBadge status={gap.status} />
              {gap.scenario?.is_synthetic && (
                <Badge variant="warning">{t.brand.syntheticTag}</Badge>
              )}
            </div>

            <h1 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
              {gap.zone_name}{" "}
              <span className="font-normal text-muted-foreground">
                · {formatLocalizedCategory(gap.category, locale)}
              </span>
            </h1>
            <p className="text-sm text-muted-foreground">
              {scenarioCopy?.title}{" "}
              <span className="mx-1 text-border">/</span>{" "}
              <strong className="font-mono font-semibold text-foreground">
                {formatLocaleNumber(gap.quantity_needed, locale)}{" "}
                {t.dashboard.units}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrintWaybill}
              className="w-full sm:w-auto"
            >
              <Printer className="h-4 w-4" />
              {t.gapDetail.printWaybill}
            </Button>
          </div>
        </div>

        {/* State Machine Progress Stepper */}
        <Card className="overflow-hidden">
          <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-5">
            {GAP_STATUS_ORDER.map((step, idx) => {
              const reached = idx <= currentStepIndex;
              const current = idx === currentStepIndex;
              const isLast = idx === GAP_STATUS_ORDER.length - 1;
              return (
                <div
                  key={step}
                  className={cn(
                    "bg-card px-3.5 py-3 sm:px-4",
                    current && "bg-primary-soft",
                    isLast && "col-span-2 sm:col-span-1"
                  )}
                >
                  <div
                    className={cn(
                      "h-1 rounded-full",
                      current ? "bg-primary" : reached ? "bg-ok" : "bg-border"
                    )}
                  />
                  <div className="mt-2.5 flex items-center gap-2">
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-semibold",
                        current
                          ? "bg-primary text-primary-foreground"
                          : reached
                            ? "bg-ok text-background"
                            : "bg-secondary text-muted-foreground"
                      )}
                    >
                      {reached ? (
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      ) : (
                        formatLocaleNumber(idx + 1, locale)
                      )}
                    </span>
                    <span
                      className={cn(
                        "truncate text-xs font-semibold",
                        current
                          ? "text-primary"
                          : reached
                            ? "text-foreground"
                            : "text-muted-foreground"
                      )}
                    >
                      {formatLocalizedStatus(step, locale)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Feedback banners */}
        {actionMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-ok-border bg-ok-bg p-3.5 text-sm text-ok"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{actionMessage}</span>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-crit-border bg-crit-bg p-3.5 text-sm text-crit"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{actionError}</span>
          </div>
        )}

        {/* 409 Conflict Resolution Card */}
        {conflict && (
          <Card className="border-crit-border bg-crit-bg/60">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="destructive">HTTP 409 Conflict</Badge>
                <CardTitle className="text-crit">
                  {t.gapDetail.conflictTitle}
                </CardTitle>
              </div>
              <CardDescription className="text-foreground/80">
                {conflict.message}
                {conflict.lease_expires_at && (
                  <>
                    {" "}
                    {t.gapDetail.leaseExpiresAt}{" "}
                    <strong className="font-mono">
                      {formatLocalizedTimestamp(conflict.lease_expires_at, locale)}
                    </strong>{" "}
                    (
                    {formatLocalizedLeaseCountdown(
                      conflict.lease_expires_at,
                      locale,
                      now
                    )}
                    ).
                  </>
                )}
              </CardDescription>
            </CardHeader>
            {conflict.suggested_next_gap && (
              <CardContent className="pt-0">
                <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-card p-3.5 sm:flex-row sm:items-center">
                  <div>
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
                      {t.gapDetail.suggestedNextGap}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-foreground">
                      <span className="font-mono text-primary">
                        {conflict.suggested_next_gap.zone_code}
                      </span>{" "}
                      · {conflict.suggested_next_gap.zone_name} ·{" "}
                      {formatLocalizedCategory(
                        conflict.suggested_next_gap.category,
                        locale
                      )}{" "}
                      (
                      {formatLocaleNumber(
                        conflict.suggested_next_gap.quantity_needed,
                        locale
                      )}{" "}
                      {t.dashboard.units})
                    </div>
                  </div>
                  <Link
                    href={`/gaps/${conflict.suggested_next_gap.id}`}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    {t.gapDetail.openNextGap}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </CardContent>
            )}
          </Card>
        )}

        {/* Main Grid */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Column */}
          <div className="min-w-0 space-y-5 lg:col-span-5">
            {/* 1. Atomic Claim Lease Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-primary" strokeWidth={1.75} />
                    {t.gapDetail.leaseCardTitle}
                  </CardTitle>
                  <Badge
                    variant={
                      leaseActive
                        ? "info"
                        : leaseExpired
                          ? "warning"
                          : "secondary"
                    }
                  >
                    {gap.status === "verified"
                      ? t.gapDetail.verified
                      : leaseActive
                        ? t.gapDetail.locked
                        : leaseExpired
                          ? t.gapDetail.expired
                          : t.gapDetail.unclaimed}
                  </Badge>
                </div>
                <CardDescription>{t.gapDetail.leaseCardDesc}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <dl className="divide-y divide-border rounded-lg border border-border bg-muted/35 text-sm">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <dt className="text-xs text-muted-foreground">
                      {t.gapDetail.holder}
                    </dt>
                    <dd className="truncate font-semibold text-foreground">
                      {localizeOrgName(gap.claimed_by_org?.name, locale)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <dt className="text-xs text-muted-foreground">
                      {t.gapDetail.window}
                    </dt>
                    <dd className="font-mono text-xs font-semibold text-foreground">
                      {gap.status === "verified"
                        ? t.gapDetail.closed
                        : formatLocalizedLeaseCountdown(
                            gap.lease_expires_at,
                            locale,
                            now
                          )}
                    </dd>
                  </div>
                  {gap.lease_expires_at && gap.status !== "verified" && (
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <dt className="text-xs text-muted-foreground">
                        {t.gapDetail.expires}
                      </dt>
                      <dd className="font-mono text-xs text-muted-foreground">
                        {formatLocalizedTimestamp(gap.lease_expires_at, locale)}
                      </dd>
                    </div>
                  )}
                </dl>

                {gap.status !== "verified" && gap.status !== "in_transit" && (
                  <div className="space-y-2.5">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Select
                        aria-label="Lease duration hours"
                        value={leaseHours}
                        onChange={(e) => setLeaseHours(e.target.value)}
                        className="w-full shrink-0 sm:w-36"
                      >
                        <option value="2">
                          {formatLocaleNumber(2, locale)} {t.gapDetail.hoursWindow}
                        </option>
                        <option value="6">
                          {formatLocaleNumber(6, locale)} {t.gapDetail.hoursWindow}
                        </option>
                        <option value="12">
                          {formatLocaleNumber(12, locale)} {t.gapDetail.hoursWindow}
                        </option>
                        <option value="24">
                          {formatLocaleNumber(24, locale)} {t.gapDetail.hoursWindow}
                        </option>
                      </Select>
                      <Button
                        className="flex-1"
                        onClick={handleClaimLease}
                        disabled={claiming}
                      >
                        {claiming ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Clock className="h-4 w-4" />
                        )}
                        {claiming
                          ? t.gapDetail.claiming
                          : ownedByMyOrg && leaseActive
                            ? t.gapDetail.renewLease
                            : t.gapDetail.claimLease}
                      </Button>
                    </div>

                    {canReleaseLease && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={handleReleaseLease}
                        disabled={releasing}
                      >
                        {releasing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5" />
                        )}
                        {releasing
                          ? t.gapDetail.releasing
                          : t.gapDetail.releaseLease}
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 2. Chain-of-Custody Handoff Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-primary" strokeWidth={1.75} />
                  {t.gapDetail.custodyTitle}
                </CardTitle>
                <CardDescription>{t.gapDetail.custodyDesc}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {gap.status === "verified" ? (
                  <div className="flex items-center gap-2.5 rounded-lg border border-ok-border bg-ok-bg p-4 text-sm font-medium text-ok">
                    <ShieldCheck className="h-5 w-5 shrink-0" strokeWidth={1.75} />
                    {t.gapDetail.verifiedBanner}
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="custodian-note"
                        className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground"
                      >
                        {t.gapDetail.custodianNoteLabel}
                      </label>
                      <Input
                        id="custodian-note"
                        placeholder={t.gapDetail.custodianPlaceholder}
                        value={custodianNote}
                        onChange={(e) => setCustodianNote(e.target.value)}
                      />
                    </div>

                    {canIssueHandoff && (
                      <Button
                        variant="secondary"
                        className="w-full"
                        onClick={handleIssueHandoff}
                        disabled={issuingCode}
                      >
                        {issuingCode ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <KeyRound className="h-4 w-4" />
                        )}
                        {issuingCode
                          ? t.gapDetail.issuing
                          : gap.status === "in_transit"
                            ? t.gapDetail.reissueCode
                            : t.gapDetail.dispatchIssue}
                      </Button>
                    )}

                    {activePassCode && (
                      <HandoffQrPass
                        gap={gap}
                        code={activePassCode}
                        custodianNote={custodianNote || undefined}
                        onPrintWaybill={handlePrintWaybill}
                      />
                    )}

                    {gap.status === "in_transit" && (
                      <form
                        onSubmit={handleVerifyHandoff}
                        className="space-y-2.5 border-t border-border pt-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="verify-code"
                            className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground"
                          >
                            {t.gapDetail.confirmArrivalCode}
                          </label>
                          {isSeededDemoInTransit && !issuedCode && (
                            <button
                              type="button"
                              onClick={() => setShowDemoQr((v) => !v)}
                              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                            >
                              <QrCode className="h-3 w-3" />
                              {showDemoQr
                                ? t.gapDetail.hideDemoQr
                                : t.gapDetail.showDemoQr}
                            </button>
                          )}
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Input
                            id="verify-code"
                            required
                            placeholder="CH-XXXXXX"
                            className="font-mono uppercase tracking-wider"
                            value={verifyCodeInput}
                            onChange={(e) => setVerifyCodeInput(e.target.value)}
                          />
                          <Button
                            type="submit"
                            disabled={verifying}
                            className="w-full shrink-0 sm:w-auto"
                          >
                            {verifying && (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            )}
                            {verifying
                              ? t.gapDetail.verifyingBtn
                              : t.gapDetail.verifyBtn}
                          </Button>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {t.gapDetail.demoTip}
                        </p>
                      </form>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Partner Mobilization Card (WhatsApp / SMS Ready) */}
            <PartnerMobilizationCard gap={gap} />

            {/* Compact Live 409 Race Test when gap is claimable & synthetic */}
            {gap.scenario?.is_synthetic &&
              gap.status !== "verified" &&
              gap.status !== "in_transit" &&
              !leaseActive && (
                <RaceSimulator
                  compact
                  fixedGapId={gap.id}
                  fixedGapLabel={`${gap.zone_code} · ${gap.zone_name}`}
                  onCompleted={() => router.refresh()}
                />
              )}
          </div>

          {/* Right Column */}
          <GapCoalitionAuditColumn
            gap={gap}
            pledges={pledges}
            pledgeByLeg={pledgeByLeg}
            completeness={completeness}
            pledgingLeg={pledgingLeg}
            pledgeNotes={pledgeNotes}
            onPledgeNoteChange={(leg, val) =>
              setPledgeNotes((prev) => ({ ...prev, [leg]: val }))
            }
            onPledgeLeg={(leg) => void handlePledgeLeg(leg)}
            logs={logs}
            serverChainVerified={serverChainVerified}
          />
        </div>
      </div>
    </>
  );
}
