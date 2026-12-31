"use client";

import * as React from "react";
import QRCode from "qrcode";
import { Check, Copy, Printer, QrCode, ShieldCheck } from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import { REQUIRED_COALITION_LEGS } from "@/lib/domain/state-machine";
import type { GapWithRelations, HandoffLog } from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
  formatLocalizedEventType,
  formatLocalizedLeg,
  formatLocalizedPledgeStatus,
  formatLocalizedPriority,
  formatLocalizedStatus,
  formatLocalizedTimestamp,
  localizeOrgName,
  localizeScenario,
} from "@/lib/i18n/formatters";

interface HandoffQrPassProps {
  gap: GapWithRelations;
  code: string;
  custodianNote?: string;
  onPrintWaybill: () => void;
}

export function HandoffQrPass({
  gap,
  code,
  custodianNote,
  onPrintWaybill,
}: HandoffQrPassProps) {
  const { messages: t } = useLocale();
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://coalitionhub.demo";
    const verifyUrl = `${origin}/gaps/${gap.id}?verify=${encodeURIComponent(code)}`;

    QRCode.toDataURL(verifyUrl, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0b1b2b",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [gap.id, code]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="rounded-lg border border-coal-border bg-coal-bg/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-coal">
          <QrCode className="h-3.5 w-3.5" />
          {t.gapDetail.qrTitle}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">
          {t.gapDetail.qrVerified}
        </span>
      </div>

      <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
        {qrDataUrl && (
          <div className="shrink-0 overflow-hidden rounded-md border border-border bg-white p-1.5 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt={`QR code for handoff verification code ${code}`}
              width={116}
              height={116}
              className="block h-[116px] w-[116px]"
            />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
          <div>
            <div className="text-[11px] text-muted-foreground">
              {t.gapDetail.qrHint}
            </div>
            <code className="mt-0.5 block font-mono text-xl font-bold tracking-[0.16em] text-foreground">
              {code}
            </code>
          </div>

          {custodianNote && (
            <div className="truncate text-[11px] text-muted-foreground">
              {custodianNote}
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-1.5 pt-1 sm:justify-start">
            <Button size="sm" variant="outline" onClick={() => void handleCopy()}>
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-ok" />
                  {t.gapDetail.copiedBtn}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {t.gapDetail.copyBtn}
                </>
              )}
            </Button>
            <Button size="sm" variant="secondary" onClick={onPrintWaybill}>
              <Printer className="h-3.5 w-3.5" />
              {t.gapDetail.printWaybill}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PrintableWaybillProps {
  gap: GapWithRelations;
  logs: readonly HandoffLog[];
  activeCode?: string | null;
  custodianNote?: string;
}

export function PrintableWaybill({
  gap,
  logs,
  activeCode,
  custodianNote,
}: PrintableWaybillProps) {
  const { locale, messages: t } = useLocale();
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const pledgeByLeg = new Map(
    (gap.coalition_pledges ?? []).map((p) => [p.leg_type, p])
  );
  const scenarioCopy = gap.scenario
    ? localizeScenario(gap.scenario, locale)
    : null;
  const isBn = locale === "bn";

  React.useEffect(() => {
    let active = true;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://coalitionhub.demo";
    const targetUrl = activeCode
      ? `${origin}/gaps/${gap.id}?verify=${encodeURIComponent(activeCode)}`
      : `${origin}/gaps/${gap.id}`;

    QRCode.toDataURL(targetUrl, {
      width: 160,
      margin: 1,
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [gap.id, activeCode]);

  return (
    <section
      aria-label={t.gapDetail.printWaybill}
      className="hidden print:block print:bg-white print:p-2 print:text-black"
    >
      <div className="border-b-2 border-black pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] font-semibold uppercase tracking-widest">
              {t.gapDetail.waybillHeader}
            </div>
            <h1 className="mt-1 text-2xl font-bold">
              {gap.zone_code}: {gap.zone_name}
            </h1>
            <p className="mt-0.5 text-xs">
              {scenarioCopy?.title ?? t.brand.name} ·{" "}
              {gap.scenario?.is_synthetic ? t.brand.syntheticBadge : "Live"}
            </p>
          </div>
          {qrDataUrl && (
            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="Waybill verification QR code"
                width={104}
                height={104}
                className="mx-auto block h-[104px] w-[104px] border border-black p-1"
              />
              <div className="mt-1 font-mono text-[10px] font-bold">
                {activeCode ?? (isBn ? "স্ক্যান করুন" : "SCAN TO OPEN GAP")}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Consignment summary */}
      <div className="mt-4 grid grid-cols-4 gap-3 border border-black p-3 text-xs">
        <div>
          <div className="text-[10px] uppercase text-gray-600">
            {t.dashboard.colResource}
          </div>
          <div className="mt-0.5 font-bold">
            {formatLocalizedCategory(gap.category, locale)}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-gray-600">
            {t.dashboard.quantity}
          </div>
          <div className="mt-0.5 font-mono font-bold">
            {formatLocaleNumber(gap.quantity_needed, locale)} {t.dashboard.units}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-gray-600">
            {t.dashboard.colPriority}
          </div>
          <div className="mt-0.5 font-bold">
            {formatLocalizedPriority(gap.priority, locale)}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-gray-600">
            {t.dashboard.colStatus}
          </div>
          <div className="mt-0.5 font-bold">
            {formatLocalizedStatus(gap.status, locale)}
          </div>
        </div>
      </div>

      {/* Coalition 3-leg roster */}
      <div className="mt-4">
        <h2 className="text-xs font-bold uppercase tracking-wider">
          {t.gapDetail.waybillRoster}
        </h2>
        <table className="mt-2 w-full border-collapse border border-black text-left text-xs">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-black px-2.5 py-1.5">
                {isBn ? "ধাপ" : "Coalition Leg"}
              </th>
              <th className="border border-black px-2.5 py-1.5">
                {isBn ? "সহযোগী সংস্থা" : "Partner Organization"}
              </th>
              <th className="border border-black px-2.5 py-1.5">
                {t.dashboard.colStatus}
              </th>
              <th className="border border-black px-2.5 py-1.5">
                {isBn ? "মন্তব্য" : "Dispatch Note"}
              </th>
            </tr>
          </thead>
          <tbody>
            {REQUIRED_COALITION_LEGS.map((leg) => {
              const pledge = pledgeByLeg.get(leg);
              const legInfo = formatLocalizedLeg(leg, locale);
              return (
                <tr key={leg}>
                  <td className="border border-black px-2.5 py-1.5 font-semibold">
                    {legInfo.label}
                  </td>
                  <td className="border border-black px-2.5 py-1.5">
                    {pledge?.organization?.name
                      ? localizeOrgName(pledge.organization.name, locale)
                      : isBn
                        ? "নির্ধারিত নয়"
                        : "Unassigned"}
                  </td>
                  <td className="border border-black px-2.5 py-1.5">
                    {pledge
                      ? formatLocalizedPledgeStatus(pledge.status, locale)
                      : t.map.openLeg}
                  </td>
                  <td className="border border-black px-2.5 py-1.5">
                    {pledge?.note ?? "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Custodian chain sign-off */}
      <div className="mt-4 border border-black p-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-bold uppercase">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t.gapDetail.waybillSignoff}
          </span>
          <span className="font-mono text-[10px]">ID: {gap.id}</span>
        </div>
        {custodianNote && (
          <p className="mt-1.5 text-xs">
            <strong>{t.gapDetail.custodianNoteLabel}:</strong> {custodianNote}
          </p>
        )}
        <div className="mt-6 grid grid-cols-3 gap-6 text-[11px]">
          <div className="border-t border-black pt-1.5">
            <div className="font-semibold">
              {isBn ? "১. গুদাম প্রেরণ" : "1. Warehouse Dispatch"}
            </div>
            <div className="text-[10px] text-gray-600">
              {isBn ? "নাম / সময় / স্বাক্ষর" : "Name / Time / Signature"}
            </div>
          </div>
          <div className="border-t border-black pt-1.5">
            <div className="font-semibold">
              {isBn ? "২. পরিবহন দায়িত্ব" : "2. Transporter / CSR Carrier"}
            </div>
            <div className="text-[10px] text-gray-600">
              {isBn ? "গাড়ি নং / সময় / স্বাক্ষর" : "Vehicle / Time / Signature"}
            </div>
          </div>
          <div className="border-t border-black pt-1.5">
            <div className="font-semibold">
              {isBn ? "৩. মাঠ সমন্বয়কারী গ্রহণ" : "3. Local Coordinator Arrival"}
            </div>
            <div className="text-[10px] text-gray-600">
              {isBn ? "কোড যাচাই / স্বাক্ষর" : "Code Verified / Signature"}
            </div>
          </div>
        </div>
      </div>

      {/* Recent audit trail */}
      {logs.length > 0 && (
        <div className="mt-4 text-[11px]">
          <div className="font-bold uppercase tracking-wider">
            {t.gapDetail.waybillAudit} ({formatLocaleNumber(logs.length, locale)})
          </div>
          <ul className="mt-1.5 space-y-1 font-mono text-[10px]">
            {logs.slice(0, 6).map((l) => (
              <li key={l.id}>
                [{formatLocalizedTimestamp(l.created_at, locale)}]{" "}
                {formatLocalizedEventType(l.event_type, locale)}:{" "}
                {l.actor?.full_name ?? "System"} (
                {localizeOrgName(l.actor_org?.name, locale)})
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
