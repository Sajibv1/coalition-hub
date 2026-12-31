"use client";

import * as React from "react";
import { Check, Copy, MessageSquareShare, Send } from "lucide-react";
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
import { getMissingLegs } from "@/lib/domain/state-machine";
import type { GapWithRelations } from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
  formatLocalizedLeg,
  formatLocalizedPriority,
} from "@/lib/i18n/formatters";

interface PartnerMobilizationCardProps {
  gap: GapWithRelations;
}

export function PartnerMobilizationCard({ gap }: PartnerMobilizationCardProps) {
  const { locale } = useLocale();
  const isBn = locale === "bn";
  const [copied, setCopied] = React.useState(false);

  const pledgedLegs = (gap.coalition_pledges ?? []).map((p) => p.leg_type);
  const missingLegs = getMissingLegs(pledgedLegs);

  if (
    gap.status === "verified" ||
    gap.status === "in_transit" ||
    missingLegs.length === 0
  ) {
    return null;
  }

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://coalitionhub.demo";
  const gapUrl = `${origin}/gaps/${gap.id}`;
  const missingLegLabels = missingLegs
    .map((l) => formatLocalizedLeg(l, locale).label)
    .join(", ");
  const missingSectorLabels = missingLegs
    .map((l) => formatLocalizedLeg(l, locale).recommendedSectorLabel)
    .join(" / ");

  const messageText = isBn
    ? `[কোয়ালিশনহাব সমন্বয় আহ্বান]\nএলাকা: ${gap.zone_code} · ${gap.zone_name}\nপ্রয়োজন: ${formatLocalizedCategory(gap.category, "bn")} (${formatLocaleNumber(gap.quantity_needed, "bn")} ইউনিট · ${formatLocalizedPriority(gap.priority, "bn")})\nবাকি ধাপ: ${missingLegLabels}\nআহ্বানকৃত খাত: ${missingSectorLabels}\nসরাসরি অংশ নিন: ${gapUrl}`
    : `[CoalitionHub Partner Callout]\nZone: ${gap.zone_code} · ${gap.zone_name}\nNeed: ${formatLocalizedCategory(gap.category, "en")} (${formatLocaleNumber(gap.quantity_needed, "en")} units · ${formatLocalizedPriority(gap.priority, "en")})\nStill needed: ${missingLegLabels}\nCalling: ${missingSectorLabels}\nJoin this coalition: ${gapUrl}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(messageText)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <Card className="border-primary/25 bg-primary-soft/25">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <MessageSquareShare
              className="h-4 w-4 text-primary"
              strokeWidth={1.75}
            />
            {isBn ? "সহযোগী সংস্থা আহ্বান বার্তা" : "Mobilize Missing Partner"}
          </CardTitle>
          <Badge variant="info">
            {isBn
              ? `${formatLocaleNumber(missingLegs.length, "bn")}টি ধাপ বাকি`
              : `${missingLegs.length} leg${missingLegs.length > 1 ? "s" : ""} open`}
          </Badge>
        </div>
        <CardDescription>
          {isBn
            ? "বাকি ধাপটি পূরণ করতে সরাসরি হোয়াটসঅ্যাপ বা এসএমএসে এই বার্তাটি পাঠান।"
            : "Share this pre-formatted callout on WhatsApp or SMS to recruit the missing sector."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-card p-3 font-sans text-xs leading-relaxed text-foreground">
          {messageText}
        </pre>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleCopy()}
            className="w-full sm:flex-1"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-ok" />
                {isBn ? "বার্তা কপি হয়েছে" : "Callout Copied"}
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                {isBn ? "বার্তা কপি করুন" : "Copy Callout"}
              </>
            )}
          </Button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-ok px-3 text-xs font-semibold text-white transition-opacity hover:opacity-90 sm:flex-1"
          >
            <Send className="h-3.5 w-3.5" />
            {isBn ? "হোয়াটসঅ্যাপে পাঠান" : "Share on WhatsApp"}
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
