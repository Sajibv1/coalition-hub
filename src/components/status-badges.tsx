"use client";

import { useLocale } from "@/components/locale-provider";
import { Badge } from "@/components/ui/badge";
import type { GapPriority, GapStatus, Sector, UserRole } from "@/lib/domain/types";
import {
  formatLocalizedPriority,
  formatLocalizedRole,
  formatLocalizedSector,
  formatLocalizedStatus,
} from "@/lib/i18n/formatters";
import type { Locale } from "@/lib/i18n/types";

export function GapStatusBadge({
  status,
  locale: localeOverride,
}: {
  status: GapStatus;
  locale?: Locale;
}) {
  const { locale: ctxLocale } = useLocale();
  const locale = localeOverride ?? ctxLocale;

  const variantMap: Record<
    GapStatus,
    "warning" | "info" | "indigo" | "violet" | "success"
  > = {
    open: "warning",
    partially_committed: "info",
    coalition_ready: "indigo",
    in_transit: "violet",
    verified: "success",
  };

  return (
    <Badge variant={variantMap[status]}>
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 shrink-0 rounded-full bg-current"
      />
      {formatLocalizedStatus(status, locale)}
    </Badge>
  );
}

export function PriorityBadge({
  priority,
  locale: localeOverride,
}: {
  priority: GapPriority;
  locale?: Locale;
}) {
  const { locale: ctxLocale } = useLocale();
  const locale = localeOverride ?? ctxLocale;

  const variantMap: Record<GapPriority, "destructive" | "warning" | "secondary"> = {
    critical: "destructive",
    high: "warning",
    medium: "secondary",
  };

  return (
    <Badge variant={variantMap[priority]}>
      {formatLocalizedPriority(priority, locale)}
    </Badge>
  );
}

export function SectorBadge({
  sector,
  locale: localeOverride,
}: {
  sector: Sector;
  locale?: Locale;
}) {
  const { locale: ctxLocale } = useLocale();
  const locale = localeOverride ?? ctxLocale;

  const variantMap: Record<Sector, "indigo" | "info" | "success"> = {
    public: "indigo",
    private: "info",
    civil_society: "success",
  };
  return (
    <Badge variant={variantMap[sector]}>
      {formatLocalizedSector(sector, locale)}
    </Badge>
  );
}

export function RoleBadge({
  role,
  onInk = false,
  locale: localeOverride,
}: {
  role: UserRole;
  onInk?: boolean;
  locale?: Locale;
}) {
  const { locale: ctxLocale } = useLocale();
  const locale = localeOverride ?? ctxLocale;
  const label = formatLocalizedRole(role, locale);

  if (onInk) {
    return (
      <span className="rounded-sm border border-ink-border bg-ink-raised px-1.5 py-0.5 text-[10px] font-semibold leading-none text-ink-muted">
        {label}
      </span>
    );
  }

  const variantMap: Record<UserRole, "destructive" | "indigo" | "info"> = {
    admin: "destructive",
    coordinator: "indigo",
    partner: "info",
  };
  return <Badge variant={variantMap[role]}>{label}</Badge>;
}
