"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  ChevronDown,
  Languages,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Network,
  Search,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { OPEN_COMMAND_PALETTE_EVENT } from "@/components/command-palette";
import { useLocale } from "@/components/locale-provider";
import { RoleBadge, SectorBadge } from "@/components/status-badges";
import { Button } from "@/components/ui/button";
import { DEMO_ACCOUNTS, type DemoAccount } from "@/lib/demo-credentials";
import type { Profile } from "@/lib/domain/types";
import { localizeDemoAccount, localizeOrgName } from "@/lib/i18n/formatters";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface NavbarProps {
  profile: Profile | null;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Navbar({ profile: initialProfile }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { locale, messages: t, setLocale } = useLocale();
  const [clientProfileOverride, setClientProfileOverride] = React.useState<
    Profile | null | undefined
  >(undefined);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [switcherOpen, setSwitcherOpen] = React.useState(false);
  const [switchingEmail, setSwitchingEmail] = React.useState<string | null>(null);
  const [switchError, setSwitchError] = React.useState<string | null>(null);
  const switcherRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function syncClientProfile() {
      const { data: userData } = await supabase.auth.getUser();
      if (!active) return;
      if (!userData.user) {
        setClientProfileOverride(null);
        return;
      }

      const { data: row } = await supabase
        .from("profiles")
        .select(
          "id, org_id, role, full_name, email, created_at, organization:organizations(id, name, sector, created_at)"
        )
        .eq("id", userData.user.id)
        .single();

      if (!active || !row) return;
      const org = Array.isArray(row.organization)
        ? row.organization[0] ?? null
        : row.organization ?? null;

      setClientProfileOverride({
        id: row.id,
        org_id: row.org_id,
        role: row.role as Profile["role"],
        full_name: row.full_name,
        email: row.email,
        created_at: row.created_at,
        organization: org,
      });
    }

    // Reconcile client auth session immediately in case RootLayout rendered before sign-in
    void syncClientProfile();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        void syncClientProfile();
        router.refresh();
      } else if (event === "SIGNED_OUT") {
        setClientProfileOverride(null);
        router.refresh();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  const profile =
    clientProfileOverride !== undefined ? clientProfileOverride : initialProfile;

  React.useEffect(() => {
    if (!switcherOpen) return;
    function handlePointerDown(event: MouseEvent) {
      if (
        switcherRef.current &&
        !switcherRef.current.contains(event.target as Node)
      ) {
        setSwitcherOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSwitcherOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [switcherOpen]);

  async function handleSwitchDemoAccount(account: DemoAccount) {
    if (profile?.email === account.email) {
      setSwitcherOpen(false);
      setMobileOpen(false);
      return;
    }

    setSwitchError(null);
    setSwitchingEmail(account.email);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: account.email,
        password: account.password,
      });

      if (error) {
        setSwitchError(error.message);
        return;
      }

      setSwitcherOpen(false);
      setMobileOpen(false);

      if (pathname.startsWith("/admin") && account.role !== "admin") {
        router.push("/dashboard");
      } else if (pathname === "/login") {
        router.push("/dashboard");
      }
      router.refresh();
    } catch (err) {
      setSwitchError(
        err instanceof Error ? err.message : "Could not switch demo role."
      );
    } finally {
      setSwitchingEmail(null);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setClientProfileOverride(null);
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const navItems = [
    { href: "/", label: t.nav.overview, icon: Network },
    { href: "/dashboard", label: t.nav.liveBoard, icon: LayoutDashboard },
    ...(profile?.role === "admin"
      ? [{ href: "/admin", label: t.nav.admin, icon: ShieldCheck }]
      : []),
    { href: "/docs", label: t.nav.docs, icon: BookOpen },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-ink-border bg-ink/95 text-ink-foreground backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex h-full min-w-0 items-center gap-2">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-on-ink-accent sm:gap-2.5"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-on-ink-accent text-ink">
              <Network className="h-4 w-4" strokeWidth={2.25} />
            </span>
            <span className="flex min-w-0 flex-col leading-none">
              <span className="truncate text-[14px] font-bold tracking-tight text-ink-foreground sm:text-[15px]">
                {t.brand.name}
              </span>
              <span className="mt-0.5 hidden truncate text-[10px] font-medium text-ink-muted min-[380px]:block">
                {t.brand.tagline}
              </span>
            </span>
          </Link>

          <nav
            className="ml-4 hidden h-full items-center gap-0.5 md:flex"
            aria-label="Primary"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative flex h-full items-center gap-1.5 px-3 text-sm font-medium transition-colors",
                    active
                      ? "text-ink-foreground"
                      : "text-ink-muted hover:text-ink-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2.5 bottom-0 h-0.5 rounded-t-sm bg-on-ink-accent"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          {/* Quick Command Palette Trigger (Ctrl+K) */}
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT))
            }
            aria-label="Open quick search (Ctrl+K)"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-ink-border bg-ink-raised px-2.5 text-xs text-ink-muted transition-colors hover:border-on-ink-accent/60 hover:text-ink-foreground"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">
              {locale === "bn" ? "খুঁজুন..." : "Search..."}
            </span>
            <kbd className="rounded-sm border border-ink-border bg-ink px-1 py-0.5 font-mono text-[10px] text-ink-muted">
              ⌘K
            </kbd>
          </button>

          {/* Language Switcher: EN | বাংলা */}
          <div
            role="group"
            aria-label="Language"
            className="inline-flex h-8 items-center rounded-md border border-ink-border bg-ink-raised p-0.5 text-[11px] font-semibold"
          >
            <button
              type="button"
              aria-pressed={locale === "en"}
              onClick={() => setLocale("en")}
              className={cn(
                "cursor-pointer rounded-sm px-2 py-1 transition-colors",
                locale === "en"
                  ? "bg-on-ink-accent text-ink"
                  : "text-ink-muted hover:text-ink-foreground"
              )}
            >
              EN
            </button>
            <button
              type="button"
              aria-pressed={locale === "bn"}
              onClick={() => setLocale("bn")}
              className={cn(
                "cursor-pointer rounded-sm px-2 py-1 transition-colors",
                locale === "bn"
                  ? "bg-on-ink-accent text-ink"
                  : "text-ink-muted hover:text-ink-foreground"
              )}
            >
              বাংলা
            </button>
          </div>

          <Button
            variant="inkGhost"
            size="icon"
            aria-label={t.nav.toggleTheme}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>

          {profile ? (
            <div className="flex items-center gap-2 border-l border-ink-border pl-3">
              {/* Demo Role Switcher */}
              <div className="relative" ref={switcherRef}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={switcherOpen}
                  onClick={() => {
                    setSwitchError(null);
                    setSwitcherOpen((v) => !v);
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-ink-border bg-ink-raised px-2.5 text-left transition-colors hover:border-on-ink-accent/60 hover:bg-ink-raised/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-ink-accent"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-on-ink-accent/15 text-[10px] font-semibold text-on-ink-accent"
                  >
                    {getInitials(profile.full_name)}
                  </span>
                  <span className="hidden max-w-[130px] truncate text-xs font-semibold text-ink-foreground lg:inline">
                    {profile.full_name}
                  </span>
                  <RoleBadge role={profile.role} onInk />
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-ink-muted transition-transform",
                      switcherOpen && "rotate-180"
                    )}
                  />
                </button>

                {switcherOpen && (
                  <div
                    role="menu"
                    aria-label={t.nav.switchRole}
                    className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-lg"
                  >
                    <div className="border-b border-border bg-muted/40 px-3.5 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <ArrowLeftRight className="h-3.5 w-3.5 text-primary" />
                          {t.nav.switchRole}
                        </span>
                        <span className="rounded-sm border border-warn-border bg-warn-bg px-1.5 py-0.5 font-mono text-[10px] font-medium text-warn">
                          {t.brand.syntheticTag}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {t.nav.switchRoleHint}
                      </p>
                    </div>

                    {switchError && (
                      <div
                        role="alert"
                        className="border-b border-crit-border bg-crit-bg px-3.5 py-2 text-xs text-crit"
                      >
                        {switchError}
                      </div>
                    )}

                    <div className="divide-y divide-border p-1">
                      {DEMO_ACCOUNTS.map((account) => {
                        const localized = localizeDemoAccount(account, locale);
                        const isCurrent = profile.email === account.email;
                        const isSwitching = switchingEmail === account.email;
                        return (
                          <button
                            key={account.email}
                            type="button"
                            role="menuitem"
                            disabled={Boolean(switchingEmail)}
                            onClick={() => void handleSwitchDemoAccount(account)}
                            className={cn(
                              "flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors",
                              isCurrent
                                ? "bg-primary-soft/70"
                                : "hover:bg-muted/70"
                            )}
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-foreground">
                                  {localized.label}
                                </span>
                                <RoleBadge role={account.role} />
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <SectorBadge sector={account.sector} />
                                <span className="truncate text-[11px] text-muted-foreground">
                                  {localizeOrgName(account.orgName, locale, true)}
                                </span>
                              </div>
                            </div>
                            <span className="mt-0.5 shrink-0">
                              {isSwitching ? (
                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                              ) : isCurrent ? (
                                <Check
                                  className="h-4 w-4 text-primary"
                                  strokeWidth={2.25}
                                />
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="border-t border-border bg-muted/30 px-3 py-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-start text-xs text-muted-foreground hover:text-foreground"
                        onClick={handleSignOut}
                        disabled={signingOut}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        {signingOut ? t.nav.signingOut : t.nav.signOut}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-on-ink-accent px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-on-ink-accent/90"
            >
              <LogIn className="h-4 w-4" />
              {t.nav.signIn}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-1.5 md:hidden">
          <Button
            variant="inkGhost"
            size="icon"
            aria-label="Quick search"
            onClick={() =>
              window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT))
            }
          >
            <Search className="h-4 w-4" />
          </Button>
          <button
            type="button"
            aria-label="Toggle Bangla or English"
            onClick={() => setLocale(locale === "en" ? "bn" : "en")}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-ink-border bg-ink-raised px-2 text-xs font-semibold text-ink-foreground"
          >
            <Languages className="h-3.5 w-3.5 text-on-ink-accent" />
            {locale === "en" ? "বাংলা" : "EN"}
          </button>
          <Button
            variant="inkGhost"
            size="icon"
            aria-label={t.nav.toggleTheme}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <Sun className="h-4 w-4 dark:hidden" />
            <Moon className="hidden h-4 w-4 dark:block" />
          </Button>
          <Button
            variant="inkGhost"
            size="icon"
            aria-label={t.nav.toggleMenu}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-ink-border bg-ink px-4 py-3 md:hidden">
          <div className="flex flex-col gap-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-ink-raised text-ink-foreground"
                      : "text-ink-muted hover:bg-ink-raised hover:text-ink-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  {item.label}
                </Link>
              );
            })}
          </div>
          <div className="mt-3 border-t border-ink-border pt-3">
            {profile ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-ink-border bg-ink-raised text-[11px] font-semibold text-ink-foreground"
                    >
                      {getInitials(profile.full_name)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-ink-foreground">
                        {profile.full_name}
                      </div>
                      <div className="truncate text-[11px] text-ink-muted">
                        {localizeOrgName(profile.organization?.name, locale)}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="inkOutline"
                    size="sm"
                    onClick={handleSignOut}
                    disabled={signingOut}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {t.nav.signOut}
                  </Button>
                </div>

                <div className="space-y-1.5 rounded-lg border border-ink-border bg-ink-raised p-2.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-ink-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <ArrowLeftRight className="h-3 w-3 text-on-ink-accent" />
                      {t.nav.switchRoleMobile}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 min-[400px]:grid-cols-2">
                    {DEMO_ACCOUNTS.map((account) => {
                      const localized = localizeDemoAccount(account, locale);
                      const isCurrent = profile.email === account.email;
                      const isSwitching = switchingEmail === account.email;
                      return (
                        <button
                          key={account.email}
                          type="button"
                          disabled={Boolean(switchingEmail)}
                          onClick={() => void handleSwitchDemoAccount(account)}
                          className={cn(
                            "flex items-center justify-between gap-1 rounded-md border px-2 py-1.5 text-left text-[11px] font-medium transition-colors",
                            isCurrent
                              ? "border-on-ink-accent bg-on-ink-accent/15 text-ink-foreground"
                              : "border-ink-border text-ink-muted hover:text-ink-foreground"
                          )}
                        >
                          <span className="truncate">{localized.label}</span>
                          {isSwitching ? (
                            <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                          ) : isCurrent ? (
                            <Check className="h-3 w-3 shrink-0 text-on-ink-accent" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-on-ink-accent text-sm font-semibold text-ink"
              >
                <LogIn className="h-4 w-4" />
                {t.nav.signIn}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
