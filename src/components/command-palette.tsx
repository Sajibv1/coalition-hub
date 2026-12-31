"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeftRight,
  BookOpen,
  Bot,
  Download,
  Languages,
  Layers,
  LayoutDashboard,
  Loader2,
  MapPin,
  Moon,
  Network,
  Search,
  ShieldCheck,
  Sun,
  X,
  Zap,
} from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { DEMO_ACCOUNTS } from "@/lib/demo-credentials";
import type { GapWithRelations, Profile } from "@/lib/domain/types";
import {
  formatLocalizedCategory,
  localizeDemoAccount,
} from "@/lib/i18n/formatters";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export const OPEN_COMMAND_PALETTE_EVENT = "coalitionhub:open-command-palette";

interface CommandItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  keywords: string;
  icon: React.ElementType;
  run: () => void | Promise<void>;
}

interface CommandPaletteProps {
  profile: Profile | null;
}

export function CommandPalette({ profile }: CommandPaletteProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { locale, setLocale } = useLocale();
  const isBn = locale === "bn";

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [gaps, setGaps] = React.useState<GapWithRelations[]>([]);
  const [loadingGaps, setLoadingGaps] = React.useState(false);
  const [runningId, setRunningId] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const loadLiveGaps = React.useCallback(() => {
    if (!profile) return;
    setLoadingGaps(true);
    fetch("/api/gaps", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { gaps?: GapWithRelations[] } | null) => {
        if (json?.gaps) {
          setGaps(json.gaps);
        }
      })
      .catch(() => {})
      .finally(() => {
        setLoadingGaps(false);
      });
  }, [profile]);

  const openPalette = React.useCallback(() => {
    setOpen(true);
    loadLiveGaps();
  }, [loadLiveGaps]);

  // Global keyboard shortcut (Ctrl+K / Cmd+K) + custom open event
  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) loadLiveGaps();
          return next;
        });
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, openPalette);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, openPalette);
    };
  }, [loadLiveGaps, openPalette]);

  // Focus input when opened
  React.useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(t);
  }, [open]);

  const items = React.useMemo<CommandItem[]>(() => {
    const navGroup = isBn ? "দ্রুত নেভিগেশন" : "Navigation";
    const toolsGroup = isBn ? "সরাসরি টুলস" : "Quick Actions";
    const scenarioGroup = isBn ? "অভিযান পরিবর্তন" : "Scenarios";
    const rolesGroup = isBn ? "ডেমো ভূমিকা পরিবর্তন" : "Switch Demo Role";
    const gapsGroup = isBn ? "লাইভ এলাকা ও চাহিদা" : "Live Zones & Gaps";

    const list: CommandItem[] = [
      {
        id: "nav-home",
        group: navGroup,
        label: isBn ? "মূল পরিচিতি পাতা" : "Overview / Landing Page",
        subtitle: "/",
        keywords: "home overview landing",
        icon: Network,
        run: () => router.push("/"),
      },
      {
        id: "nav-board",
        group: navGroup,
        label: isBn ? "লাইভ সমন্বয় বোর্ড" : "Live Coverage Board",
        subtitle: "/dashboard",
        keywords: "dashboard board matrix map",
        icon: LayoutDashboard,
        run: () => router.push("/dashboard"),
      },
      ...(profile?.role === "admin"
        ? [
            {
              id: "nav-admin",
              group: navGroup,
              label: isBn ? "অ্যাডমিন কনসোল" : "Admin Console",
              subtitle: "/admin",
              keywords: "admin console leases orgs scenarios",
              icon: ShieldCheck,
              run: () => router.push("/admin"),
            },
          ]
        : []),
      {
        id: "nav-docs",
        group: navGroup,
        label: isBn ? "ডকুমেন্টেশন ও স্বচ্ছতা বিবরণী" : "Documentation & Disclosures",
        subtitle: "/docs",
        keywords: "docs disclosures credentials help",
        icon: BookOpen,
        run: () => router.push("/docs"),
      },
      {
        id: "tool-ai-brief",
        group: toolsGroup,
        label: isBn ? "এআই সমন্বয় সারসংক্ষেপ খুলুন" : "Open AI Situation Brief (OpenAI)",
        subtitle: "/dashboard?ai=1",
        keywords: "ai brief sitrep openai summary bottlenecks",
        icon: Bot,
        run: () => router.push("/dashboard?ai=1"),
      },
      {
        id: "tool-race",
        group: toolsGroup,
        label: isBn ? "সরাসরি ৪০৯ সংঘাত পরীক্ষা চালান" : "Launch Live 409 Race Simulator",
        subtitle: "/dashboard?race=1",
        keywords: "race 409 conflict concurrency lease test",
        icon: Zap,
        run: () => router.push("/dashboard?race=1#race-simulator"),
      },
      {
        id: "tool-lang",
        group: toolsGroup,
        label:
          locale === "en"
            ? "বাংলা সংস্করণে পরিবর্তন করুন (বাংলা)"
            : "Switch language to English (EN)",
        subtitle: locale === "en" ? "EN -> বাংলা" : "বাংলা -> EN",
        keywords: "language bangla bengali english locale translate",
        icon: Languages,
        run: () => setLocale(locale === "en" ? "bn" : "en"),
      },
      {
        id: "tool-theme",
        group: toolsGroup,
        label:
          resolvedTheme === "dark"
            ? isBn
              ? "লাইট মোড চালু করুন"
              : "Switch to Light Mode"
            : isBn
              ? "ডার্ক মোড চালু করুন"
              : "Switch to Dark Mode",
        subtitle: resolvedTheme === "dark" ? "Dark -> Light" : "Light -> Dark",
        keywords: "theme dark light mode appearance",
        icon: resolvedTheme === "dark" ? Sun : Moon,
        run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      },
      {
        id: "tool-export-csv",
        group: toolsGroup,
        label: isBn ? "৪ডব্লিউ সিএসভি রিপোর্ট ডাউনলোড" : "Download 4W CSV Report",
        subtitle: "/api/export/4w?format=csv",
        keywords: "export 4w csv download spreadsheet",
        icon: Download,
        run: () => {
          const link = document.createElement("a");
          link.href = "/api/export/4w?format=csv";
          link.download = "coalitionhub-4w-report.csv";
          link.click();
        },
      },
      {
        id: "sc-monsoon",
        group: scenarioGroup,
        label: isBn
          ? "বর্ষাকালীন জরুরি সাড়া (ডেমো জেলা)"
          : "Monsoon Response (Synthetic District)",
        subtitle: "monsoon-response-synthetic",
        keywords: "monsoon flood water scenario",
        icon: Layers,
        run: () => router.push("/dashboard?scenario=monsoon-response-synthetic"),
      },
      {
        id: "sc-winter",
        group: scenarioGroup,
        label: isBn
          ? "উত্তরাঞ্চল শীতবস্ত্র বিতরণ অভিযান"
          : "Winter Blanket Drive (Northern Belt)",
        subtitle: "winter-blanket-northern",
        keywords: "winter blanket northern scenario",
        icon: Layers,
        run: () => router.push("/dashboard?scenario=winter-blanket-northern"),
      },
      {
        id: "sc-medical",
        group: scenarioGroup,
        label: isBn
          ? "গ্রামীণ ভ্রাম্যমাণ মেডিকেল ক্যাম্প"
          : "Rural Mobile Medical Camp",
        subtitle: "rural-mobile-medical",
        keywords: "medical rural health camp scenario",
        icon: Layers,
        run: () => router.push("/dashboard?scenario=rural-mobile-medical"),
      },
    ];

    for (const acc of DEMO_ACCOUNTS) {
      const localized = localizeDemoAccount(acc, locale);
      list.push({
        id: `role-${acc.email}`,
        group: rolesGroup,
        label: `${localized.label}`,
        subtitle: `${acc.email} · ${localized.orgName}`,
        keywords: `role switch demo ${acc.role} ${acc.sector} ${acc.label} ${localized.label} ${acc.email}`,
        icon: ArrowLeftRight,
        run: async () => {
          const supabase = createClient();
          await supabase.auth.signInWithPassword({
            email: acc.email,
            password: acc.password,
          });
          window.location.reload();
        },
      });
    }

    for (const g of gaps) {
      list.push({
        id: `gap-${g.id}`,
        group: gapsGroup,
        label: `${g.zone_code} · ${g.zone_name}`,
        subtitle: `${formatLocalizedCategory(g.category, locale)} (${g.quantity_needed})`,
        keywords: `${g.zone_code} ${g.zone_name} ${g.category} ${g.status} ${g.priority}`,
        icon: MapPin,
        run: () => router.push(`/gaps/${g.id}`),
      });
    }

    return list;
  }, [isBn, locale, profile?.role, resolvedTheme, router, setLocale, setTheme, gaps]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle?.toLowerCase().includes(q) ?? false) ||
          item.keywords.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [items, query]);

  const safeActiveIndex =
    filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

  async function executeItem(item: CommandItem) {
    setRunningId(item.id);
    try {
      await item.run();
      setOpen(false);
      setQuery("");
      setActiveIndex(0);
    } finally {
      setRunningId(null);
    }
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? "দ্রুত অনুসন্ধান ও কমান্ড" : "Quick command palette"}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-3 pt-[10vh] backdrop-blur-xs sm:px-4 print:hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-3">
          <Search className="h-4 w-4 shrink-0 text-primary" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) =>
                  filtered.length > 0 ? (i + 1) % filtered.length : 0
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) =>
                  filtered.length > 0
                    ? (i - 1 + filtered.length) % filtered.length
                    : 0
                );
              } else if (e.key === "Enter" && filtered[safeActiveIndex]) {
                e.preventDefault();
                void executeItem(filtered[safeActiveIndex]);
              }
            }}
            placeholder={
              isBn
                ? "এলাকা কোড, দৃশ্যপট, ডেমো ভূমিকা বা এআই টুল খুঁজুন..."
                : "Search zone codes, scenarios, demo roles, AI brief, or theme..."
            }
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {loadingGaps && (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
          )}
          <button
            type="button"
            aria-label="Close command palette"
            onClick={() => setOpen(false)}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Command Results */}
        <div className="max-h-[58vh] overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-muted-foreground">
              {isBn
                ? "কোনো ফলাফল পাওয়া যায়নি। অন্য শব্দ লিখে খুঁজুন।"
                : "No matching commands or zones found."}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === safeActiveIndex;
              const isRunning = runningId === item.id;
              const prevGroup = idx > 0 ? filtered[idx - 1].group : null;
              const showGroup = item.group !== prevGroup;

              return (
                <React.Fragment key={item.id}>
                  {showGroup && (
                    <div className="px-2.5 pb-1 pt-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={Boolean(runningId)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => void executeItem(item)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                      isSelected
                        ? "bg-primary-soft text-foreground"
                        : "text-foreground hover:bg-muted/70"
                    )}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-primary">
                      {isRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold">
                        {item.label}
                      </div>
                      {item.subtitle && (
                        <div className="truncate font-mono text-[10px] text-muted-foreground">
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer keyboard hints */}
        <div className="flex items-center justify-between border-t border-border bg-muted/40 px-3.5 py-2 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>↑↓ {isBn ? "নির্বাচন" : "Navigate"}</span>
            <span>↵ {isBn ? "খুলুন" : "Select"}</span>
            <span>Esc {isBn ? "বন্ধ" : "Close"}</span>
          </div>
          <span className="font-mono">Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
}
