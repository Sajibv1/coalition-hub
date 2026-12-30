import type { GapStatus, LegType, Sector } from "./types";

export const REQUIRED_COALITION_LEGS: readonly LegType[] = [
  "funding_transport",
  "supplies",
  "last_mile_delivery",
] as const;

export const LEG_METADATA: Record<
  LegType,
  {
    label: string;
    shortLabel: string;
    recommendedSector: Sector;
    recommendedSectorLabel: string;
    description: string;
  }
> = {
  funding_transport: {
    label: "Funding & Transport",
    shortLabel: "Transport",
    recommendedSector: "private",
    recommendedSectorLabel: "Private / Corporate CSR",
    description: "Freight trucks, fuel vouchers, cold-chain vans, or logistics sponsorship.",
  },
  supplies: {
    label: "Supplies & Inventory",
    shortLabel: "Supplies",
    recommendedSector: "civil_society",
    recommendedSectorLabel: "NGO / Civil Society",
    description: "Verified commodity kits, rations, blankets, or medical packs staged at warehouse.",
  },
  last_mile_delivery: {
    label: "Last-Mile Delivery",
    shortLabel: "Last-Mile",
    recommendedSector: "public",
    recommendedSectorLabel: "Public Office / Local Volunteers",
    description: "Local reception, distribution roster verification, and final ward-level handoff.",
  },
};

export const GAP_STATUS_ORDER: readonly GapStatus[] = [
  "open",
  "partially_committed",
  "coalition_ready",
  "in_transit",
  "verified",
] as const;

export const GAP_STATUS_LABELS: Record<GapStatus, string> = {
  open: "Open",
  partially_committed: "Partially Committed",
  coalition_ready: "Coalition Ready",
  in_transit: "In Transit",
  verified: "Verified",
};

export const VALID_TRANSITIONS: Record<GapStatus, readonly GapStatus[]> = {
  open: ["partially_committed", "coalition_ready"],
  partially_committed: ["open", "coalition_ready", "in_transit"],
  coalition_ready: ["partially_committed", "in_transit"],
  in_transit: ["verified"],
  verified: [],
};

export function canTransitionGapStatus(from: GapStatus, to: GapStatus): boolean {
  if (from === to) return true;
  return VALID_TRANSITIONS[from].includes(to);
}

export function isCoalitionReady(pledgedLegs: readonly LegType[]): boolean {
  const unique = new Set(pledgedLegs);
  return REQUIRED_COALITION_LEGS.every((leg) => unique.has(leg));
}

export function getMissingLegs(pledgedLegs: readonly LegType[]): LegType[] {
  const unique = new Set(pledgedLegs);
  return REQUIRED_COALITION_LEGS.filter((leg) => !unique.has(leg));
}

export function getCoalitionCompleteness(pledgedLegs: readonly LegType[]): number {
  const uniqueCount = new Set(
    pledgedLegs.filter((leg) => REQUIRED_COALITION_LEGS.includes(leg))
  ).size;
  return Math.round((uniqueCount / REQUIRED_COALITION_LEGS.length) * 100);
}

/**
 * Pure transition helper computing the next status of a gap after pledges or lease updates.
 * Preserves terminal (`verified`) and active dispatch (`in_transit`) states.
 */
export function computeGapStatusFromPledges(
  currentStatus: GapStatus,
  pledgedLegs: readonly LegType[],
  hasActiveLease: boolean
): GapStatus {
  if (currentStatus === "verified" || currentStatus === "in_transit") {
    return currentStatus;
  }

  if (isCoalitionReady(pledgedLegs)) {
    return "coalition_ready";
  }

  if (pledgedLegs.length > 0 || hasActiveLease) {
    return "partially_committed";
  }

  return "open";
}
