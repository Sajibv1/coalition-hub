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
  Copy,
  GitFork,
  History,
  KeyRound,
  Lock,
  Package,
  ShieldCheck,
  Truck,
  Unlock,
  Users,
} from "lucide-react";
import {
  GapStatusBadge,
  PriorityBadge,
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
import {
  formatLeaseCountdown,
  isLeaseActive,
  isLeaseExpired,
} from "@/lib/domain/lease";
import {
  GAP_STATUS_LABELS,
  GAP_STATUS_ORDER,
  getCoalitionCompleteness,
  LEG_METADATA,
  REQUIRED_COALITION_LEGS,
} from "@/lib/domain/state-machine";
import type {
  GapWithRelations,
  HandoffLog,
  LegType,
  Profile,
} from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/client";
import { cn, formatCategory, formatTimestamp } from "@/lib/utils";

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
}

export function GapDetailClient({ profile, gap, logs }: GapDetailClientProps) {
  const router = useRouter();
  const [leaseHours, setLeaseHours] = React.useState("6");
  const [claiming, setClaiming] = React.useState(false);
  const [releasing, setReleasing] = React.useState(false);
  const [conflict, setConflict] = React.useState<ConflictPayload | null>(null);
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  // Coalition leg pledge state
  const [pledgeNotes, setPledgeNotes] = React.useState<Record<LegType, string>>({
    funding_transport: "",
    supplies: "",
    last_mile_delivery: "",
  });
  const [pledgingLeg, setPledgingLeg] = React.useState<LegType | null>(null);

  // Handoff code issue / verify state
  const [issuingCode, setIssuingCode] = React.useState(false);
  const [issuedCode, setIssuedCode] = React.useState<string | null>(null);
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [verifyCodeInput, setVerifyCodeInput] = React.useState("");
  const [custodianNote, setCustodianNote] = React.useState("");
  const [verifying, setVerifying] = React.useState(false);

  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);

  // Subscribe to realtime changes for this specific gap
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

  const pledges = gap.coalition_pledges ?? [];
  const pledgeByLeg = new Map(pledges.map((p) => [p.leg_type, p]));
  const completeness = getCoalitionCompleteness(pledges.map((p) => p.leg_type));

  const canReleaseLease =
    gap.status !== "verified" &&
    Boolean(gap.claimed_by_org_id) &&
    (profile.role === "admin" ||
      profile.role === "coordinator" ||
      ownedByMyOrg);

  const canIssueHandoff =
    gap.status !== "verified" &&
    gap.status !== "open" &&
    (profile.role === "admin" ||
      profile.role === "coordinator" ||
      ownedByMyOrg);

  const currentStepIndex = GAP_STATUS_ORDER.indexOf(gap.status);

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
        setConflict({
          message:
            json.message ??
            json.error ??
            "Gap is currently locked by another organization.",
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
        ownedByMyOrg
          ? "Atomic lease renewed successfully."
          : "Atomic claim lease secured! Other organizations are blocked from double-serving until expiry."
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
      const json = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok) {
        setActionError(json.error ?? json.message ?? "Failed to release lease.");
        return;
      }
      setActionMessage("Lease released. Gap is open for other partners to claim.");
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
      setActionMessage(
        json.gap_status === "coalition_ready"
          ? "All 3 coalition legs filled! Gap automatically advanced to Coalition Ready."
          : `Pledged '${LEG_METADATA[leg].label}' on behalf of ${profile.organization?.name ?? "your organization"}.`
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
      setActionMessage(
        "Short-lived handoff verification code issued (SHA-256 hash stored). Gap moved to In Transit."
      );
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
      setActionMessage(
        json.message ?? "Handoff verified and locked in the append-only audit log."
      );
      router.refresh();
    } finally {
      setVerifying(false);
    }
  }

  async function copyIssuedCode() {
    if (!issuedCode) return;
    try {
      await navigator.clipboard.writeText(issuedCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  const legIcons: Record<LegType, React.ElementType> = {
    funding_transport: Truck,
    supplies: Package,
    last_mile_delivery: Users,
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb + Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href={
              gap.scenario?.slug
                ? `/dashboard?scenario=${encodeURIComponent(gap.scenario.slug)}`
                : "/dashboard"
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Zone Coverage Matrix
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-primary/10 px-2.5 py-0.5 font-mono text-xs font-bold text-primary">
              {gap.zone_code}
            </span>
            <PriorityBadge priority={gap.priority} />
            <GapStatusBadge status={gap.status} />
            {gap.scenario?.is_synthetic && (
              <Badge variant="warning">Synthetic Scenario</Badge>
            )}
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {gap.zone_name} — {formatCategory(gap.category)}
          </h1>
          <p className="text-sm text-muted-foreground">
            Scenario: <strong className="text-foreground">{gap.scenario?.title}</strong>{" "}
            · Quantity needed:{" "}
            <strong className="font-mono text-foreground">
              {gap.quantity_needed.toLocaleString()} units
            </strong>
          </p>
        </div>
      </div>

      {/* State Machine Progress Stepper */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {GAP_STATUS_ORDER.map((step, idx) => {
              const reached = idx <= currentStepIndex;
              const current = idx === currentStepIndex;
              return (
                <div
                  key={step}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                    current
                      ? "border-primary bg-primary/10 text-primary"
                      : reached
                        ? "border-emerald-300 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "border-border bg-muted/40 text-muted-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px]",
                      current
                        ? "bg-primary text-primary-foreground"
                        : reached
                          ? "bg-emerald-600 text-white"
                          : "bg-secondary text-secondary-foreground"
                    )}
                  >
                    {idx + 1}
                  </span>
                  <span className="truncate">{GAP_STATUS_LABELS[step]}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Feedback banners */}
      {actionMessage && (
        <div className="flex items-start gap-2.5 rounded-lg border border-emerald-300 bg-emerald-50 p-3.5 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 p-3.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* 409 Conflict Resolution Card */}
      {conflict && (
        <Card className="border-red-300 bg-red-50/70 dark:border-red-900 dark:bg-red-950/35">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="destructive">HTTP 409 Conflict</Badge>
              <CardTitle className="text-red-900 dark:text-red-200">
                Double-Serving Prevented by PostgreSQL Row Lock
              </CardTitle>
            </div>
            <CardDescription className="text-red-800 dark:text-red-300">
              {conflict.message}
              {conflict.lease_expires_at && (
                <>
                  {" "}
                  Active lease expires{" "}
                  <strong className="font-mono">
                    {formatTimestamp(conflict.lease_expires_at)}
                  </strong>{" "}
                  ({formatLeaseCountdown(conflict.lease_expires_at, now)}).
                </>
              )}
            </CardDescription>
          </CardHeader>
          {conflict.suggested_next_gap && (
            <CardContent className="pt-0">
              <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-card p-3.5 sm:flex-row sm:items-center">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Suggested Next Unfilled Gap in Same Scenario
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-foreground">
                    <span className="font-mono text-primary">
                      {conflict.suggested_next_gap.zone_code}
                    </span>{" "}
                    · {conflict.suggested_next_gap.zone_name} —{" "}
                    {formatCategory(conflict.suggested_next_gap.category)} (
                    {conflict.suggested_next_gap.quantity_needed} units)
                  </div>
                </div>
                <Link
                  href={`/gaps/${conflict.suggested_next_gap.id}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Redirect to Next Gap
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {/* Main Grid: Atomic Lease + Handoff (Left) & 3-Leg Coalition + Logs (Right) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-6 lg:col-span-5">
          {/* 1. Atomic Claim Lease Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-primary" />
                  Atomic Claim Lease
                </CardTitle>
                <Badge variant={leaseActive ? "info" : leaseExpired ? "warning" : "secondary"}>
                  {gap.status === "verified"
                    ? "Verified"
                    : leaseActive
                      ? "Locked"
                      : leaseExpired
                        ? "Expired"
                        : "Unclaimed"}
                </Badge>
              </div>
              <CardDescription>
                PostgreSQL <code className="font-mono text-xs">FOR UPDATE</code>{" "}
                row lock prevents simultaneous double-claiming. Unfulfilled leases
                automatically re-open on expiry.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Current Holder</span>
                  <span className="font-semibold text-foreground">
                    {gap.claimed_by_org?.name ?? "None"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Lease Window</span>
                  <span className="font-mono text-xs font-semibold text-foreground">
                    {gap.status === "verified"
                      ? "Closed (Verified)"
                      : formatLeaseCountdown(gap.lease_expires_at, now)}
                  </span>
                </div>
                {gap.lease_expires_at && gap.status !== "verified" && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Expires At</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {formatTimestamp(gap.lease_expires_at)}
                    </span>
                  </div>
                )}
              </div>

              {gap.status !== "verified" && gap.status !== "in_transit" && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Select
                      aria-label="Lease duration hours"
                      value={leaseHours}
                      onChange={(e) => setLeaseHours(e.target.value)}
                      className="w-32"
                    >
                      <option value="2">2h window</option>
                      <option value="6">6h window</option>
                      <option value="12">12h window</option>
                      <option value="24">24h window</option>
                    </Select>
                    <Button
                      className="flex-1"
                      onClick={handleClaimLease}
                      disabled={claiming}
                    >
                      <Clock className="h-4 w-4" />
                      {claiming
                        ? "Acquiring Lock..."
                        : ownedByMyOrg && leaseActive
                          ? "Renew Atomic Lease"
                          : "Claim Atomic Lease"}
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
                      <Unlock className="h-3.5 w-3.5" />
                      {releasing ? "Releasing..." : "Release Lease Early"}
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
                <KeyRound className="h-4 w-4 text-primary" />
                Chain-of-Custody Verification
              </CardTitle>
              <CardDescription>
                Warehouse → Transporter → Local Coordinator. Codes are SHA-256
                hashed and verified with constant-time comparison.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {gap.status === "verified" ? (
                <div className="flex items-center gap-2.5 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                  <ShieldCheck className="h-5 w-5 shrink-0" />
                  Physical handoff verified and sealed in the append-only audit log.
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Custodian Note (Optional)
                    </label>
                    <Input
                      placeholder="e.g., Truck #04 dispatched from Central Depot"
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
                      <KeyRound className="h-4 w-4" />
                      {issuingCode
                        ? "Issuing Verification Code..."
                        : gap.status === "in_transit"
                          ? "Re-Issue Fresh Handoff Code"
                          : "Dispatch & Issue Handoff Code"}
                    </Button>
                  )}

                  {issuedCode && (
                    <div className="rounded-lg border border-indigo-300 bg-indigo-50 p-3.5 dark:border-indigo-800 dark:bg-indigo-950/50">
                      <div className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                        One-Time Handoff Code (share with receiving coordinator):
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <code className="font-mono text-xl font-bold tracking-widest text-indigo-950 dark:text-white">
                          {issuedCode}
                        </code>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={copyIssuedCode}
                        >
                          {copiedCode ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}

                  {gap.status === "in_transit" && (
                    <form
                      onSubmit={handleVerifyHandoff}
                      className="space-y-2.5 border-t border-border pt-3"
                    >
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Confirm Physical Arrival Code
                      </label>
                      <div className="flex gap-2">
                        <Input
                          required
                          placeholder="CH-XXXXXX"
                          className="font-mono uppercase"
                          value={verifyCodeInput}
                          onChange={(e) => setVerifyCodeInput(e.target.value)}
                        />
                        <Button type="submit" disabled={verifying}>
                          {verifying ? "Verifying..." : "Verify"}
                        </Button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Tip: On the seeded <em>Bridge Point Relief Hub</em> in-transit
                        gap, try demo code <code className="font-mono font-semibold">CH-7492</code>.
                      </p>
                    </form>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-6 lg:col-span-7">
          {/* 3. 3-Leg Split Coalition Fulfillment Panel */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <GitFork className="h-4 w-4 text-primary" />
                  Split Coalition Fulfillment ({completeness}%)
                </CardTitle>
                <Badge variant={completeness === 100 ? "success" : "info"}>
                  {pledges.length} / {REQUIRED_COALITION_LEGS.length} Legs Committed
                </Badge>
              </div>
              <CardDescription>
                Multiple organizations co-own a single regional need across
                funding/transport, supplies, and last-mile delivery. Unique
                database constraint on <code className="font-mono text-xs">(gap_id, leg_type)</code>{" "}
                blocks duplicate pledges.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {REQUIRED_COALITION_LEGS.map((leg) => {
                const meta = LEG_METADATA[leg];
                const existing = pledgeByLeg.get(leg);
                const Icon = legIcons[leg];

                return (
                  <div
                    key={leg}
                    className={cn(
                      "rounded-xl border p-4 transition-colors",
                      existing
                        ? "border-emerald-300/80 bg-emerald-50/40 dark:border-emerald-900/70 dark:bg-emerald-950/25"
                        : "border-border bg-muted/30"
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <span
                          className={cn(
                            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                            existing
                              ? "bg-emerald-600 text-white"
                              : "bg-secondary text-secondary-foreground"
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {meta.label}
                            </span>
                            <Badge variant="outline" className="text-[10px]">
                              Best fit: {meta.recommendedSectorLabel}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {meta.description}
                          </p>
                        </div>
                      </div>

                      {existing ? (
                        <Badge variant="success" className="capitalize">
                          {existing.status}
                        </Badge>
                      ) : (
                        <Badge variant="warning">Open Leg</Badge>
                      )}
                    </div>

                    {existing ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">
                            {existing.organization?.name ?? "Partner Org"}
                          </span>
                          {existing.organization?.sector && (
                            <SectorBadge sector={existing.organization.sector} />
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {formatTimestamp(existing.created_at)}
                        </span>
                        {existing.note && (
                          <div className="w-full rounded bg-card/80 px-2.5 py-1.5 text-xs text-muted-foreground border border-border/70">
                            {existing.note}
                          </div>
                        )}
                      </div>
                    ) : (
                      gap.status !== "verified" &&
                      gap.status !== "in_transit" && (
                        <div className="mt-3 flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row">
                          <Input
                            placeholder={`Commit note for ${meta.shortLabel} (e.g., vehicle / warehouse stock)`}
                            value={pledgeNotes[leg]}
                            onChange={(e) =>
                              setPledgeNotes((prev) => ({
                                ...prev,
                                [leg]: e.target.value,
                              }))
                            }
                          />
                          <Button
                            size="sm"
                            className="shrink-0"
                            disabled={pledgingLeg !== null}
                            onClick={() => void handlePledgeLeg(leg)}
                          >
                            {pledgingLeg === leg
                              ? "Committing..."
                              : `Pledge ${meta.shortLabel}`}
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
                <History className="h-4 w-4 text-primary" />
                Append-Only Audit Trail ({logs.length})
              </CardTitle>
              <CardDescription>
                Immutable <code className="font-mono text-xs">handoff_logs</code>{" "}
                events enforced by RLS (INSERT &amp; SELECT only — no updates or
                deletes).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No audit events logged yet.
                </p>
              ) : (
                <ol className="space-y-3 border-l-2 border-border pl-4">
                  {logs.map((entry) => (
                    <li key={entry.id} className="relative text-xs">
                      <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-card" />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-foreground">
                          {entry.event_type}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {formatTimestamp(entry.created_at)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-muted-foreground">
                        {entry.actor?.full_name ?? "System"} ·{" "}
                        {entry.actor_org?.name ?? "Coordination Network"}
                      </div>
                      {entry.metadata &&
                        Object.keys(entry.metadata).length > 0 && (
                          <pre className="mt-1 overflow-x-auto rounded bg-muted/60 px-2 py-1 font-mono text-[11px] text-muted-foreground">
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
      </div>
    </div>
  );
}
