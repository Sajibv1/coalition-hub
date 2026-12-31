"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { SectorBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SitrepResult } from "@/lib/ai/openai";
import type { GapWithRelations } from "@/lib/domain/types";

interface AiSitrepPanelProps {
  scenarioId: string;
  scenarioTitle: string;
  gaps: readonly GapWithRelations[];
}

export function AiSitrepPanel({
  scenarioId,
  scenarioTitle,
  gaps,
}: AiSitrepPanelProps) {
  const { locale } = useLocale();
  const isBn = locale === "bn";

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [modelUsed, setModelUsed] = React.useState<string | null>(null);
  const [brief, setBrief] = React.useState<SitrepResult | null>(null);
  const [copied, setCopied] = React.useState(false);

  const gapIdByZoneCode = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const g of gaps) {
      map.set(g.zone_code.toUpperCase(), g.id);
    }
    return map;
  }, [gaps]);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/sitrep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario_id: scenarioId,
          locale,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        model?: string;
        brief?: SitrepResult;
        error?: string;
      };
      if (!res.ok || !json.brief) {
        setError(
          json.error ??
            (isBn
              ? "এই মুহূর্তে এআই সারসংক্ষেপ তৈরি করা যায়নি।"
              : "Could not generate AI situation brief.")
        );
        return;
      }
      setBrief(json.brief);
      setModelUsed(json.model ?? "gpt-4o-mini");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error while generating brief."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyBrief() {
    if (!brief) return;
    const text = [
      `${scenarioTitle}`,
      brief.headline,
      "",
      brief.shareable_summary,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <Card className="border-primary/25">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-primary" strokeWidth={1.75} />
            {isBn
              ? "এআই সমন্বয় সারসংক্ষেপ ও পরামর্শ"
              : "AI Situation Brief & Bottleneck Advisor"}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="info">
              {isBn ? "OpenAI সহায়ক" : "AI Assisted · OpenAI"}
            </Badge>
            {modelUsed && (
              <span className="rounded-sm border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                {modelUsed}
              </span>
            )}
          </div>
        </div>
        <CardDescription>
          {isBn
            ? "লাইভ বোর্ডের প্রকৃত তথ্য বিশ্লেষণ করে আটকে থাকা এলাকা, পরবর্তী খাতভিত্তিক পদক্ষেপ ও শেয়ারযোগ্য সারসংক্ষেপ তৈরি করে।"
            : "Analyzes live scenario gaps, expired holds, and 2/3 coalitions to surface immediate bottlenecks and a ready-to-share briefing."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={loading || gaps.length === 0}
            className="w-full sm:w-auto"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isBn ? "লাইভ ডেটা বিশ্লেষণ হচ্ছে..." : "Analyzing live board..."}
              </>
            ) : brief ? (
              <>
                <RefreshCw className="h-4 w-4" />
                {isBn ? "পুনরায় তৈরি করুন" : "Regenerate Brief"}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {isBn ? "এআই সারসংক্ষেপ তৈরি করুন" : "Generate Situation Brief"}
              </>
            )}
          </Button>

          {brief && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopyBrief()}
              className="w-full sm:w-auto"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-ok" />
                  {isBn ? "কপি হয়েছে" : "Copied"}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {isBn ? "শেয়ারযোগ্য রিপোর্ট কপি" : "Copy Brief"}
                </>
              )}
            </Button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-crit-border bg-crit-bg p-3 text-xs text-crit"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {brief && (
          <div className="space-y-4 border-t border-border pt-4">
            <div className="rounded-lg border border-primary/20 bg-primary-soft/45 p-3.5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                {isBn ? "বর্তমান পরিস্থিতি" : "Executive Headline"}
              </div>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {brief.headline}
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {/* Bottlenecks */}
              <div className="rounded-lg border border-border bg-muted/30 p-3.5">
                <div className="text-xs font-semibold text-foreground">
                  {isBn ? "জরুরি প্রতিবন্ধকতা" : "Immediate Bottlenecks"}
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                  {brief.bottlenecks.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Recommended Partner Actions */}
              <div className="rounded-lg border border-border bg-muted/30 p-3.5">
                <div className="text-xs font-semibold text-foreground">
                  {isBn ? "খাতভিত্তিক প্রস্তাবিত পদক্ষেপ" : "Recommended Partner Actions"}
                </div>
                <div className="mt-2 space-y-2">
                  {brief.recommended_actions.map((act, idx) => {
                    const targetGapId = gapIdByZoneCode.get(
                      act.zone_code.toUpperCase()
                    );
                    return (
                      <div
                        key={idx}
                        className="rounded-md border border-border bg-card p-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[11px] font-semibold text-primary">
                              {act.zone_code}
                            </span>
                            <SectorBadge sector={act.sector} />
                          </div>
                          {targetGapId && (
                            <Link
                              href={`/gaps/${targetGapId}`}
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                            >
                              {isBn ? "খুলুন" : "Open"}
                              <ArrowUpRight className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                        <p className="mt-1 text-muted-foreground">{act.action}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Shareable summary */}
            <div className="rounded-lg border border-border bg-card p-3.5 text-xs">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {isBn ? "দাতা ও সচিবালয়ের জন্য সারসংক্ষেপ" : "Shareable Briefing Note"}
              </div>
              <p className="mt-1.5 leading-relaxed text-foreground">
                {brief.shareable_summary}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
