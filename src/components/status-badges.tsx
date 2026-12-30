import { Badge } from "@/components/ui/badge";
import { GAP_STATUS_LABELS } from "@/lib/domain/state-machine";
import type { GapPriority, GapStatus, Sector, UserRole } from "@/lib/domain/types";
import { formatSector } from "@/lib/utils";

export function GapStatusBadge({ status }: { status: GapStatus }) {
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

  return <Badge variant={variantMap[status]}>{GAP_STATUS_LABELS[status]}</Badge>;
}

export function PriorityBadge({ priority }: { priority: GapPriority }) {
  const variantMap: Record<GapPriority, "destructive" | "warning" | "secondary"> = {
    critical: "destructive",
    high: "warning",
    medium: "secondary",
  };

  return (
    <Badge variant={variantMap[priority]} className="uppercase tracking-wider text-[10px]">
      {priority}
    </Badge>
  );
}

export function SectorBadge({ sector }: { sector: Sector }) {
  const variantMap: Record<Sector, "indigo" | "info" | "success"> = {
    public: "indigo",
    private: "info",
    civil_society: "success",
  };
  return <Badge variant={variantMap[sector]}>{formatSector(sector)}</Badge>;
}

export function RoleBadge({ role }: { role: UserRole }) {
  const labelMap: Record<UserRole, string> = {
    admin: "System Admin",
    coordinator: "Field Coordinator",
    partner: "Partner Org",
  };
  const variantMap: Record<UserRole, "destructive" | "indigo" | "info"> = {
    admin: "destructive",
    coordinator: "indigo",
    partner: "info",
  };
  return <Badge variant={variantMap[role]}>{labelMap[role]}</Badge>;
}
