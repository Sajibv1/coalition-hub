"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Fingerprint,
  ShieldCheck,
} from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  computeAuditIntegrityReport,
  type AuditIntegrityReport,
} from "@/lib/domain/audit-seal";
import type { HandoffLog } from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedEventType,
  formatLocalizedTimestamp,
} from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils";

interface AuditIntegritySealProps {
  scopeId: string;
  logs: readonly HandoffLog[];
  compact?: boolean;
  serverChainVerified?: boolean | null;
}

export function AuditIntegritySeal({
  scopeId,
  logs,
  compact = false,
  serverChainVerified = null,
}: AuditIntegritySealProps) {
  const { locale } = useLocale();
  const isBn = locale === "bn";
  const [report, setReport] = React.useState<AuditIntegrityReport | null>(null);
  const [expanded, setExpanded] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    computeAuditIntegrityReport(scopeId, logs)
      .then((res) => {
        if (active) setReport(res);
      })
      .catch(() => {
        if (active) setReport(null);
      });
    return () => {
      active = false;
    };
  }, [scopeId, logs]);

  if (!report || logs.length === 0) {
    return null;
  }

  async function handleCopyDigest() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(
        `${report.shortFingerprint} | sha256:${report.rootDigest}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  const isBroken = report.chainBroken || serverChainVerified === false;

  return (
    <div
      className={cn(
        "rounded-lg border",
        isBroken
          ? "border-crit-border bg-crit-bg/50"
          : "border-ok-border bg-ok-bg/45",
        compact ? "p-3" : "p-3.5"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-xs font-semibold",
              isBroken ? "text-crit" : "text-ok"
            )}
          >
            {isBroken ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldCheck className="h-4 w-4 shrink-0" />
            )}
            {isBroken
              ? isBn
                ? "অডিট চেইনে অসঙ্গতি ধরা পড়েছে"
                : "Audit Chain Integrity Alert"
              : report.anchorMode === "db_anchored"
                ? isBn
                  ? "ডাটাবেস হ্যাশ-চেইন পুনর্গণনায় যাচাইকৃত"
                  : serverChainVerified
                    ? "SQL + Client SHA-256 Chain Recomputed"
                    : "DB-Anchored SHA-256 Chain Recomputed"
                : isBn
                  ? "অডিট সিল যাচাইকৃত"
                  : "Chain-of-Custody Digest Computed"}
          </span>
          <Badge
            variant={isBroken ? "destructive" : "success"}
            className="font-mono text-[10px]"
          >
            {report.shortFingerprint}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2 text-[11px]"
            onClick={() => void handleCopyDigest()}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-ok" />
                {isBn ? "কপি হয়েছে" : "Copied"}
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                {isBn ? "হ্যাশ কপি" : "Copy Hash"}
              </>
            )}
          </Button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] font-semibold text-foreground hover:bg-muted"
          >
            <Fingerprint className="h-3 w-3 text-primary" />
            {isBn
              ? `${formatLocaleNumber(report.eventCount, "bn")}টি লিংক`
              : `${report.eventCount} links`}
            <ChevronDown
              className={cn(
                "h-3 w-3 transition-transform",
                expanded && "rotate-180"
              )}
            />
          </button>
        </div>
      </div>

      <div className="mt-1.5 truncate font-mono text-[10px] text-muted-foreground">
        SHA-256 Root: <span className="text-foreground">{report.rootDigest}</span>
      </div>

      {expanded && (
        <div className="mt-3 space-y-1.5 border-t border-ok-border/60 pt-2.5">
          {report.links.map((link) => (
            <div
              key={link.logId}
              className="rounded-md border border-border bg-card px-2.5 py-2 text-[11px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-mono font-semibold text-foreground">
                  #{formatLocaleNumber(link.index, locale)}{" "}
                  {formatLocalizedEventType(link.eventType, locale)}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {formatLocalizedTimestamp(link.createdAt, locale)}
                </span>
              </div>
              <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground">
                prev:{link.prevHash.slice(0, 12)}... -&gt; hash:
                <span
                  className={cn(
                    "font-semibold",
                    link.valid ? "text-ok" : "text-crit"
                  )}
                >
                  {link.entryHash.slice(0, 16)}...
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
