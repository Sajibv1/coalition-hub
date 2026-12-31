"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Compass, MapPin } from "lucide-react";
import type { MapMarkerPoint } from "@/components/leaflet-map-canvas";
import { useLocale } from "@/components/locale-provider";
import { Badge } from "@/components/ui/badge";
import { getSyntheticZoneCoordinates } from "@/lib/domain/geo";
import { cn } from "@/lib/utils";

const LeafletMapCanvas = dynamic(
  () =>
    import("@/components/leaflet-map-canvas").then((m) => m.LeafletMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[240px] w-full items-center justify-center bg-muted/40 text-xs text-muted-foreground sm:h-[310px]">
        Loading interactive Bangladesh map...
      </div>
    ),
  }
);

interface SampleMapNode {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
  itemEn: string;
  itemBn: string;
  qtyEn: string;
  qtyBn: string;
  statusEn: string;
  statusBn: string;
  badgeVariant: "destructive" | "warning" | "info" | "violet" | "success";
  colorVar: string;
  bgVar: string;
  pulse: boolean;
  legsFilled: [boolean, boolean, boolean];
  summaryEn: string;
  summaryBn: string;
}

const SAMPLE_MAP_NODES: readonly SampleMapNode[] = [
  {
    id: "n1",
    code: "UPZ-01-W03",
    nameEn: "North Char Ferry Ghat",
    nameBn: "উত্তর চর ফেরিঘাট",
    itemEn: "Water Kits",
    itemBn: "বিশুদ্ধ পানি কিট",
    qtyEn: "450 units",
    qtyBn: "৪৫০ ইউনিট",
    statusEn: "Open · Critical",
    statusBn: "উন্মুক্ত · অতি জরুরি",
    badgeVariant: "destructive",
    colorVar: "var(--crit)",
    bgVar: "var(--crit-bg)",
    pulse: true,
    legsFilled: [false, true, false],
    summaryEn:
      "Supplies pledged by NGO. Needs corporate transport and local delivery.",
    summaryBn: "এনজিও সামগ্রী নিশ্চিত করেছে। পরিবহন ও মাঠ বিতরণ বাকি।",
  },
  {
    id: "n2",
    code: "UPZ-02-W04",
    nameEn: "Embankment Sector 04",
    nameBn: "বেড়িবাঁধ সেক্টর ০৪",
    itemEn: "Shelter Tarps",
    itemBn: "ত্রিপল ও আশ্রয় সামগ্রী",
    qtyEn: "200 units",
    qtyBn: "২০০ ইউনিট",
    statusEn: "Re-opened",
    statusBn: "পুনরায় উন্মুক্ত",
    badgeVariant: "warning",
    colorVar: "var(--warn)",
    bgVar: "var(--warn-bg)",
    pulse: true,
    legsFilled: [false, false, false],
    summaryEn:
      "Previous hold expired automatically so another team can step in immediately.",
    summaryBn: "আগের সময়সীমা শেষ হওয়ায় অন্য দল এখনই দায়িত্ব নিতে পারবে।",
  },
  {
    id: "n3",
    code: "UPZ-02-W01",
    nameEn: "Riverbank Primary School",
    nameBn: "নদীতীর প্রাথমিক বিদ্যালয়",
    itemEn: "Medical Packs",
    itemBn: "জরুরি মেডিকেল কিট",
    qtyEn: "180 units",
    qtyBn: "১৮০ ইউনিট",
    statusEn: "Reserved",
    statusBn: "দায়িত্ব চলমান",
    badgeVariant: "info",
    colorVar: "var(--info)",
    bgVar: "var(--info-bg)",
    pulse: false,
    legsFilled: [true, true, false],
    summaryEn:
      "2 of 3 parts ready. One local delivery pledge completes the coalition.",
    summaryBn: "৩টির মধ্যে ২টি ধাপ প্রস্তুত। স্থানীয় বিতরণ যুক্ত হলেই জোট পূর্ণ।",
  },
  {
    id: "n4",
    code: "UPZ-03-W06",
    nameEn: "Bridge Point Relief Hub",
    nameBn: "ব্রিজ পয়েন্ট ত্রাণ কেন্দ্র",
    itemEn: "Dry Ration Packs",
    itemBn: "শুকনো খাবার প্যাকেট",
    qtyEn: "300 units",
    qtyBn: "৩০০ ইউনিট",
    statusEn: "In Transit",
    statusBn: "পথে আছে",
    badgeVariant: "violet",
    colorVar: "var(--transit)",
    bgVar: "var(--transit-bg)",
    pulse: false,
    legsFilled: [true, true, true],
    summaryEn: "All 3 partners aligned. En route with delivery pass CH-7492.",
    summaryBn: "তিন খাত একসাথে কাজ করছে। CH-7492 কোডসহ চালান পথে আছে।",
  },
  {
    id: "n5",
    code: "UPZ-04-W01",
    nameEn: "South Union Health Post",
    nameBn: "দক্ষিণ ইউনিয়ন স্বাস্থ্যকেন্দ্র",
    itemEn: "Water Kits",
    itemBn: "বিশুদ্ধ পানি কিট",
    qtyEn: "250 units",
    qtyBn: "২৫০ ইউনিট",
    statusEn: "Verified",
    statusBn: "যাচাইকৃত",
    badgeVariant: "success",
    colorVar: "var(--ok)",
    bgVar: "var(--ok-bg)",
    pulse: false,
    legsFilled: [true, true, true],
    summaryEn:
      "Arrival confirmed on site and recorded in the live coordination report.",
    summaryBn: "মাঠপর্যায়ে প্রাপ্তি নিশ্চিত হয়েছে এবং লাইভ রিপোর্টে যুক্ত হয়েছে।",
  },
];

export function LandingMapPreview() {
  const { locale } = useLocale();
  const isBn = locale === "bn";
  const [selectedNodeId, setSelectedNodeId] = React.useState<string>("n1");

  const markerPoints = React.useMemo<MapMarkerPoint[]>(
    () =>
      SAMPLE_MAP_NODES.map((node) => {
        const coords = getSyntheticZoneCoordinates(
          node.code,
          "monsoon-response-synthetic"
        );
        return {
          id: node.id,
          code: node.code,
          title: `${node.code} · ${isBn ? node.nameBn : node.nameEn}`,
          subtitle: `${isBn ? node.itemBn : node.itemEn} (${isBn ? node.qtyBn : node.qtyEn})`,
          lat: coords.lat,
          lng: coords.lng,
          color: node.colorVar,
          bg: node.bgVar,
          pulse: node.pulse,
          legsFilled: node.legsFilled,
        };
      }),
    [isBn]
  );

  const activeNode =
    SAMPLE_MAP_NODES.find((n) => n.id === selectedNodeId) ?? SAMPLE_MAP_NODES[0];
  const activeCoords = getSyntheticZoneCoordinates(
    activeNode.code,
    "monsoon-response-synthetic"
  );

  const legLabels = isBn
    ? ["পরিবহন", "সামগ্রী", "মাঠ বিতরণ"]
    : ["Transport", "Supplies", "Last-Mile"];

  return (
    <section className="mt-12">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
            <Compass className="h-3.5 w-3.5" />
            {isBn ? "তাৎক্ষণিক এলাকা চিত্র" : "Live district visibility"}
          </div>
          <h2 className="mt-1 text-balance text-2xl font-bold tracking-tight sm:text-3xl">
            {isBn
              ? "এক নজরে দেখুন কোন এলাকা ফাঁকা, কোনটি চলমান"
              : "See uncovered wards at a glance"}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
            {isBn
              ? "মানচিত্রের যেকোনো এলাকা বিন্দুতে ক্লিক করে দেখুন কীভাবে একাধিক দল একসাথে কাজ করে।"
              : "Click any pin on this live map preview to see how teams avoid overlap and close gaps together."}
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          {isBn ? "সম্পূর্ণ লাইভ বোর্ড খুলুন" : "Explore full live board"}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-5 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="grid lg:grid-cols-12">
          {/* Real Interactive Leaflet Map */}
          <div className="min-w-0 border-b border-border bg-muted/30 lg:col-span-8 lg:border-b-0 lg:border-r">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/85 px-4 py-2.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-foreground">
                  {isBn
                    ? "বর্ষাকালীন সাড়া (লাইভ মানচিত্র)"
                    : "Monsoon Response (Live Map)"}
                </span>
                <Badge variant="warning">
                  {isBn ? "কৃত্রিম অবস্থান" : "Synthetic pins"}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-crit" />
                  {isBn ? "অতি জরুরি" : "Critical"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-warn" />
                  {isBn ? "উন্মুক্ত" : "Re-opened"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-info" />
                  {isBn ? "চলমান" : "Reserved"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-transit" />
                  {isBn ? "পথে আছে" : "In transit"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-ok" />
                  {isBn ? "যাচাইকৃত" : "Verified"}
                </span>
              </div>
            </div>

            <LeafletMapCanvas
              points={markerPoints}
              selectedId={activeNode.id}
              onSelect={setSelectedNodeId}
              heightClassName="h-[240px] sm:h-[310px]"
            />

            {/* Mobile zone selector chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto border-t border-border bg-card/90 px-3 py-2 lg:hidden">
              {SAMPLE_MAP_NODES.map((node) => {
                const selected = node.id === activeNode.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    className={cn(
                      "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-muted"
                    )}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: selected
                          ? "currentColor"
                          : node.colorVar,
                      }}
                    />
                    {node.code}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Ward Detail Panel */}
          <div className="flex min-w-0 flex-col justify-between p-4 sm:p-5 lg:col-span-4">
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-primary">
                    <MapPin className="h-3.5 w-3.5" />
                    {activeNode.code}
                  </div>
                  <h3 className="mt-0.5 text-base font-bold text-foreground">
                    {isBn ? activeNode.nameBn : activeNode.nameEn}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {isBn ? activeNode.itemBn : activeNode.itemEn} ·{" "}
                    <strong className="text-foreground">
                      {isBn ? activeNode.qtyBn : activeNode.qtyEn}
                    </strong>
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    {activeCoords.lat.toFixed(3)}°N, {activeCoords.lng.toFixed(3)}°E
                  </p>
                </div>
                <Badge variant={activeNode.badgeVariant}>
                  {isBn ? activeNode.statusBn : activeNode.statusEn}
                </Badge>
              </div>

              <p className="rounded-lg border border-border bg-muted/35 p-3 text-xs leading-relaxed text-muted-foreground">
                {isBn ? activeNode.summaryBn : activeNode.summaryEn}
              </p>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {isBn ? "যৌথ দায়িত্বের অবস্থা" : "Shared delivery progress"}
                </div>
                {legLabels.map((label, idx) => {
                  const done = activeNode.legsFilled[idx];
                  return (
                    <div
                      key={label}
                      className={cn(
                        "flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs",
                        done
                          ? "border-ok-border bg-ok-bg/50 text-ok"
                          : "border-border bg-muted/25 text-muted-foreground"
                      )}
                    >
                      <span className="font-medium text-foreground">
                        {label}
                      </span>
                      <span className="font-semibold">
                        {done
                          ? isBn
                            ? "নিশ্চিত"
                            : "Committed"
                          : isBn
                            ? "ফাঁকা আছে"
                            : "Needed"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <Link
              href="/dashboard"
              className="mt-5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {isBn ? "লাইভ বোর্ডে দেখুন" : "Open on Live Board"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
