"use client";

import * as React from "react";
import { Bot, Loader2, Sparkles } from "lucide-react";
import { BulkCsvImporter } from "@/components/bulk-csv-importer";
import { useLocale } from "@/components/locale-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { GAP_CATEGORIES } from "@/lib/domain/categories";
import type { GapPriority, Scenario } from "@/lib/domain/types";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
  formatLocalizedPriority,
} from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils";

interface DashboardIntakeCardProps {
  activeScenario: Scenario;
  activeScenarioTitle: string;
  existingZoneCodes: string[];
  onClose: () => void;
  onCreated: () => Promise<void> | void;
  onBulkImported: (count: number, scenarioTitle: string) => void;
}

export function DashboardIntakeCard({
  activeScenario,
  activeScenarioTitle,
  existingZoneCodes,
  onClose,
  onCreated,
  onBulkImported,
}: DashboardIntakeCardProps) {
  const { locale, messages: t } = useLocale();
  const [createMode, setCreateMode] = React.useState<"single" | "bulk">("single");
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [fieldMessage, setFieldMessage] = React.useState("");
  const [parsingFieldMsg, setParsingFieldMsg] = React.useState(false);
  const [aiParseNote, setAiParseNote] = React.useState<string | null>(null);
  const [aiParseError, setAiParseError] = React.useState<string | null>(null);
  const [zoneCode, setZoneCode] = React.useState("");
  const [zoneName, setZoneName] = React.useState("");
  const [category, setCategory] = React.useState("water_kits");
  const [quantityNeeded, setQuantityNeeded] = React.useState("100");
  const [priority, setPriority] = React.useState<GapPriority>("high");

  async function handleParseFieldMessage() {
    if (!fieldMessage.trim()) return;
    setParsingFieldMsg(true);
    setAiParseError(null);
    setAiParseNote(null);
    try {
      const res = await fetch("/api/ai/parse-gap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: fieldMessage,
          scenario_title: activeScenario.title,
          locale,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        model?: string;
        extracted?: {
          zone_code: string;
          zone_name: string;
          category: string;
          quantity_needed: number;
          priority: GapPriority;
          rationale: string;
        };
        error?: string;
      };
      if (!res.ok || !json.extracted) {
        setAiParseError(
          json.error ?? "Could not extract structured fields from message."
        );
        return;
      }
      setZoneCode(json.extracted.zone_code);
      setZoneName(json.extracted.zone_name);
      setCategory(json.extracted.category);
      setQuantityNeeded(String(json.extracted.quantity_needed));
      setPriority(json.extracted.priority);
      setAiParseNote(
        `${json.extracted.rationale} (${json.model ?? "gpt-4o-mini"})`
      );
    } catch (err) {
      setAiParseError(
        err instanceof Error ? err.message : "Network error while parsing message."
      );
    } finally {
      setParsingFieldMsg(false);
    }
  }

  async function handleCreateGap(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      const res = await fetch("/api/gaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario_id: activeScenario.id,
          zone_code: zoneCode,
          zone_name: zoneName,
          category,
          quantity_needed: Number(quantityNeeded),
          priority,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setCreateError(json.error ?? "Failed to create regional gap.");
        return;
      }
      setZoneCode("");
      setZoneName("");
      setQuantityNeeded("100");
      setFieldMessage("");
      setAiParseNote(null);
      setAiParseError(null);
      onClose();
      await onCreated();
    } finally {
      setCreating(false);
    }
  }

  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>{t.dashboard.createTitle}</CardTitle>
            <CardDescription>
              {t.dashboard.createDescPrefix}{" "}
              <strong className="font-medium text-foreground">
                {activeScenarioTitle}
              </strong>
              .
            </CardDescription>
          </div>
          <div
            role="group"
            aria-label="Gap intake mode"
            className="inline-flex h-8 rounded-md border border-input bg-muted/40 p-0.5 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => setCreateMode("single")}
              className={cn(
                "cursor-pointer rounded-sm px-2.5 transition-colors",
                createMode === "single"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {locale === "bn" ? "একক / এআই" : "Single / AI"}
            </button>
            <button
              type="button"
              onClick={() => setCreateMode("bulk")}
              className={cn(
                "cursor-pointer rounded-sm px-2.5 transition-colors",
                createMode === "bulk"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {locale === "bn" ? "বাল্ক CSV" : "Bulk CSV"}
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {createMode === "bulk" ? (
          <BulkCsvImporter
            scenarioId={activeScenario.id}
            existingZoneCodes={existingZoneCodes}
            onCancel={onClose}
            onImported={(count) => {
              onBulkImported(
                count,
                locale === "bn"
                  ? `${formatLocaleNumber(count, locale)}টি চাহিদা যুক্ত হয়েছে`
                  : `Imported ${count} regional gaps`
              );
            }}
          />
        ) : (
          <>
            {/* AI Field Message Extractor (English / Bangla / Banglish) */}
            <div className="space-y-2.5 rounded-lg border border-primary/20 bg-primary-soft/35 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Bot className="h-3.5 w-3.5 text-primary" />
                  {locale === "bn"
                    ? "মাঠের মেসেজ থেকে স্বয়ংক্রিয় পূরণ (OpenAI)"
                    : "Extract from WhatsApp / SMS Field Report (OpenAI)"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setFieldMessage(
                        "Urgent! East Ferry Ward 02 (UPZ-04-W02) embankment breached, around 350 families need drinking water kits immediately."
                      )
                    }
                    className="cursor-pointer rounded-sm border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground"
                  >
                    Sample EN
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFieldMessage(
                        "জরুরি: উত্তর চর ৫ নং ওয়ার্ডে (UPZ-05-W05) প্রায় ২২০টি পরিবারের জন্য শুকনো খাবার প্যাকেট আজই দরকার।"
                      )
                    }
                    className="cursor-pointer rounded-sm border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground"
                  >
                    নমুনা বাংলা
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <textarea
                  aria-label="Raw field report message"
                  rows={2}
                  placeholder={
                    locale === "bn"
                      ? "বাংলা, ইংরেজি বা বাংলিশ মাঠের বার্তা এখানে পেস্ট করুন..."
                      : "Paste any Bangla, English, or Banglish field report here..."
                  }
                  value={fieldMessage}
                  onChange={(e) => setFieldMessage(e.target.value)}
                  className="min-h-[60px] w-full flex-1 resize-y rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={parsingFieldMsg || fieldMessage.trim().length < 8}
                  onClick={() => void handleParseFieldMessage()}
                  className="h-9 w-full shrink-0 sm:w-auto"
                >
                  {parsingFieldMsg ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {locale === "bn" ? "বিশ্লেষণ হচ্ছে..." : "Extracting..."}
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      {locale === "bn" ? "এআই দিয়ে পূরণ" : "Fill with AI"}
                    </>
                  )}
                </Button>
              </div>

              {aiParseNote && (
                <div className="rounded-md border border-ok-border bg-ok-bg px-2.5 py-1.5 text-[11px] text-ok">
                  <strong>
                    {locale === "bn"
                      ? "ফর্ম পূরণ হয়েছে (প্রকাশের আগে যাচাই করুন):"
                      : "Pre-filled for review:"}
                  </strong>{" "}
                  {aiParseNote}
                </div>
              )}

              {aiParseError && (
                <div
                  role="alert"
                  className="rounded-md border border-crit-border bg-crit-bg px-2.5 py-1.5 text-[11px] text-crit"
                >
                  {aiParseError}
                </div>
              )}
            </div>

            <form
              onSubmit={handleCreateGap}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
            >
              <div className="space-y-1">
                <label
                  htmlFor="gap-zone-code"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t.dashboard.zoneCode}
                </label>
                <Input
                  id="gap-zone-code"
                  required
                  placeholder="UPZ-04-W02"
                  value={zoneCode}
                  onChange={(e) => setZoneCode(e.target.value)}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label
                  htmlFor="gap-zone-name"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t.dashboard.zoneName}
                </label>
                <Input
                  id="gap-zone-name"
                  required
                  placeholder={
                    locale === "bn" ? "পূর্ব খেয়াঘাট ওয়ার্ড" : "East Ferry Landing"
                  }
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="gap-category"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t.dashboard.category}
                </label>
                <Select
                  id="gap-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {GAP_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatLocalizedCategory(cat, locale)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="gap-quantity"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t.dashboard.quantity}
                </label>
                <Input
                  id="gap-quantity"
                  type="number"
                  min={1}
                  required
                  value={quantityNeeded}
                  onChange={(e) => setQuantityNeeded(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="gap-priority"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {t.dashboard.priority}
                </label>
                <Select
                  id="gap-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as GapPriority)}
                >
                  <option value="critical">
                    {formatLocalizedPriority("critical", locale)}
                  </option>
                  <option value="high">
                    {formatLocalizedPriority("high", locale)}
                  </option>
                  <option value="medium">
                    {formatLocalizedPriority("medium", locale)}
                  </option>
                </Select>
              </div>

              {createError && (
                <div
                  role="alert"
                  className="text-xs font-medium text-crit sm:col-span-2 lg:col-span-6"
                >
                  {createError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1 sm:col-span-2 lg:col-span-6">
                <Button type="button" variant="outline" onClick={onClose}>
                  {t.dashboard.cancel}
                </Button>
                <Button type="submit" disabled={creating}>
                  {creating ? t.dashboard.publishing : t.dashboard.publishGap}
                </Button>
              </div>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
