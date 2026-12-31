import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  FileSpreadsheet,
  GitFork,
  KeyRound,
  Lock,
  Package,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";
import { LandingMapPreview } from "@/components/landing-map-preview";
import { Badge } from "@/components/ui/badge";
import { getMessages } from "@/lib/i18n/messages";
import { getServerLocale } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

const PROCESS_ICONS = [ShieldCheck, Lock, GitFork, KeyRound] as const;
const PREVIEW_LEG_ICONS = [Truck, Package, Users] as const;
const MECHANISM_ICONS = [Lock, GitFork, FileSpreadsheet] as const;
const PREVIEW_ACTIVE_STAGE = 3;

export default async function HomePage() {
  const locale = await getServerLocale();
  const t = getMessages(locale);

  return (
    <div className="relative">
      {/* Hero Wrapper with Subtle Topographic & Coordinate Backdrop */}
      <div className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div
            className="absolute -top-24 right-0 h-[440px] w-[620px] rounded-full opacity-25 blur-3xl dark:opacity-15"
            style={{
              background:
                "radial-gradient(circle, var(--on-ink-accent) 0%, transparent 70%)",
            }}
          />
          <div
            className="absolute -left-24 top-12 h-[340px] w-[420px] rounded-full opacity-15 blur-3xl dark:opacity-10"
            style={{
              background:
                "radial-gradient(circle, var(--primary) 0%, transparent 70%)",
            }}
          />

          <svg
            viewBox="0 0 1440 520"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full opacity-[0.45] dark:opacity-[0.25]"
          >
            <defs>
              <pattern
                id="hero-coord-grid"
                width="48"
                height="48"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 48 0 L 0 0 0 48"
                  stroke="var(--border)"
                  strokeWidth="0.75"
                />
              </pattern>
              <linearGradient id="hero-fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="white" stopOpacity="1" />
                <stop offset="75%" stopColor="white" stopOpacity="0.6" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </linearGradient>
              <mask id="hero-grid-mask">
                <rect width="1440" height="520" fill="url(#hero-fade)" />
              </mask>
            </defs>

            <g mask="url(#hero-grid-mask)">
              <rect width="1440" height="520" fill="url(#hero-coord-grid)" />
              <path
                d="M -60 390 Q 320 260, 720 350 T 1500 280"
                stroke="var(--primary)"
                strokeOpacity="0.18"
                strokeWidth="2"
              />
              <path
                d="M -60 420 Q 340 295, 740 382 T 1500 315"
                stroke="var(--primary)"
                strokeOpacity="0.11"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />
              <path
                d="M 520 -20 Q 820 140, 1140 90 T 1500 180"
                stroke="var(--info)"
                strokeOpacity="0.14"
                strokeWidth="1.5"
              />
            </g>
          </svg>
        </div>

        <div className="mx-auto max-w-7xl px-4 pb-6 pt-8 sm:px-6 sm:pt-10 lg:px-8">
          {/* Hero */}
          <section className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default">{t.home.sdgBadge}</Badge>
                <Badge variant="warning">{t.home.syntheticBadge}</Badge>
              </div>

              <h1
                className={cn(
                  "max-w-xl text-balance font-extrabold tracking-[-0.025em] text-foreground",
                  locale === "bn"
                    ? "text-3xl leading-[1.22] sm:text-4xl xl:text-[2.85rem]"
                    : "text-4xl leading-[1.04] sm:text-5xl xl:text-[3.4rem]"
                )}
              >
                {t.home.heroTitle}
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
                {t.home.heroSubtitle}
              </p>

              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
                >
                  {t.home.openBoard}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/login"
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md border border-input bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted sm:flex-initial"
                  >
                    <Users className="h-4 w-4" />
                    {t.home.tryDemoRoles}
                  </Link>
                  <Link
                    href="/docs"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <BookOpen className="h-4 w-4" />
                    {t.home.readDocs}
                  </Link>
                </div>
              </div>
            </div>

            {/* Board preview ticket */}
            <div className="rounded-xl border border-ink-border bg-ink p-5 text-ink-foreground shadow-md sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-ink-muted">
                  {t.home.previewLabel}
                </span>
                <Badge variant="violet">{t.home.previewStatus}</Badge>
              </div>

              <div className="mt-4">
                <div className="font-mono text-xs font-semibold text-on-ink-accent">
                  UPZ-03-W06
                </div>
                <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-ink-foreground">
                  {t.home.previewZoneName}
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {t.home.previewMeta}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-5 gap-1.5">
                {t.home.previewStages.map((stage, idx) => {
                  const active = idx === PREVIEW_ACTIVE_STAGE;
                  const reached = idx <= PREVIEW_ACTIVE_STAGE;
                  return (
                    <div key={stage}>
                      <div
                        className={cn(
                          "h-1 rounded-sm",
                          reached ? "bg-on-ink-accent" : "bg-ink-border"
                        )}
                      />
                      <div
                        className={cn(
                          "mt-1.5 truncate text-[10px]",
                          active
                            ? "font-semibold text-ink-foreground"
                            : reached
                              ? "text-ink-muted"
                              : "text-ink-muted/60"
                        )}
                      >
                        {stage}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 divide-y divide-ink-border overflow-hidden rounded-lg border border-ink-border bg-ink-raised">
                {t.home.previewLegs.map((leg, idx) => {
                  const Icon = PREVIEW_LEG_ICONS[idx] ?? Truck;
                  return (
                    <div
                      key={leg.label}
                      className="flex items-center gap-3 px-3 py-2.5"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-ink-border bg-ink text-on-ink-accent">
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-ink-foreground">
                          {leg.label}
                        </div>
                        <div className="truncate text-[11px] text-ink-muted">
                          {leg.org}
                        </div>
                      </div>
                      <Check
                        className="h-4 w-4 shrink-0 text-on-ink-accent"
                        strokeWidth={2}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-ink-border pt-4">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-ink-muted">
                    {t.home.previewHandoff}
                  </span>
                  <code className="rounded-sm border border-ink-border bg-ink-raised px-2 py-1 font-mono text-xs font-semibold tracking-wider text-ink-foreground">
                    CH-7492
                  </code>
                </div>
                <span className="font-mono text-[10px] text-ink-muted">
                  {t.home.previewHash}
                </span>
              </div>

              <p className="mt-4 text-[11px] leading-relaxed text-ink-muted">
                {t.home.previewFootnote}
              </p>
            </div>
          </section>

          {/* Process strip */}
          <section
            aria-label="How a gap closes"
            className="mt-10 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4"
          >
            {t.home.processSteps.map((item, idx) => {
              const Icon = PROCESS_ICONS[idx] ?? ShieldCheck;
              return (
                <div key={item.step} className="bg-card p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/15 bg-primary-soft text-primary">
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <span className="font-mono text-[11px] font-medium text-muted-foreground">
                      {item.step}
                    </span>
                  </div>
                  <h2 className="mt-3 text-sm font-semibold text-foreground">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </section>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
        {/* Interactive Mini Zone Coverage Map Preview */}
        <LandingMapPreview />

        {/* Mechanisms */}
        <section className="mt-14">
          <div className="max-w-2xl">
            <h2 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
              {t.home.mechanismsTitle}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              {t.home.mechanismsSubtitle}
            </p>
          </div>

          <div className="mt-5 grid divide-y divide-border overflow-hidden rounded-xl border border-border bg-card md:grid-cols-3 md:divide-x md:divide-y-0">
            {t.home.mechanisms.map((item, idx) => {
              const Icon = MECHANISM_ICONS[idx] ?? Lock;
              return (
                <div key={item.title} className="flex flex-col p-5 sm:p-6">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/15 bg-primary-soft text-primary">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <h3 className="mt-4 text-lg font-bold tracking-tight">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {item.chips.map((chip) => (
                      <span
                        key={chip}
                        className="rounded-sm border border-border bg-muted px-2 py-1 font-mono text-[11px] font-medium text-muted-foreground"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Scenarios */}
        <section className="mt-14">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">
                {t.home.scenariosTitle}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                {t.home.scenariosSubtitle}
              </p>
            </div>
          </div>

          <div className="mt-5 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {t.home.scenarios.map((sc) => (
              <Link
                key={sc.slug}
                href={`/dashboard?scenario=${sc.slug}`}
                className="group grid gap-3 p-4 transition-colors hover:bg-muted/50 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-5 sm:p-5"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-muted/60 font-mono text-[11px] font-semibold text-muted-foreground">
                    {sc.index}
                  </span>
                  {sc.badge === "Primary" && (
                    <Badge variant="default">{t.home.primaryBadge}</Badge>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-base">
                    {sc.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                    {sc.line}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                    {sc.zones}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  {t.home.openBoardArrow}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Closing CTA */}
        <section className="mt-14 flex flex-col gap-5 rounded-xl border border-ink-border bg-ink p-6 text-ink-foreground sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <h2 className="text-balance text-xl font-bold tracking-tight sm:text-2xl">
              {t.home.closingTitle}
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              {t.home.closingSubtitle}
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-on-ink-accent px-4 text-sm font-semibold text-ink transition-colors hover:bg-on-ink-accent/90"
            >
              {t.home.openBoard}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-ink-border px-4 text-sm font-semibold text-ink-foreground transition-colors hover:bg-ink-raised"
            >
              <Users className="h-4 w-4" />
              {t.home.tryDemoRoles}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
