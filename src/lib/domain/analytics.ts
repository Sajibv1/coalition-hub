import { isLeaseActive } from "./lease";
import { getMissingLegs, LEG_METADATA, REQUIRED_COALITION_LEGS } from "./state-machine";
import type { GapWithRelations, LegType, Sector } from "./types";

export interface RecommendedGapMatch {
  gap: GapWithRelations;
  recommendedLeg: LegType;
  filledLegsCount: number;
  /** True when pledging this single leg unlocks 3/3 Coalition Ready! */
  unlocksCoalitionReady: boolean;
  reason: string;
}

export interface PartnershipMetrics {
  totalGaps: number;
  verifiedGaps: number;
  multiSectorCoalitions: number;
  triSectorCoalitions: number;
  totalUnitsNeeded: number;
  unitsMobilized: number;
  mobilizationRatePct: number;
  totalPledges: number;
  sectorPledgeCounts: Record<Sector, number>;
  uniqueParticipatingOrgs: number;
  activeOrReadyGaps: number;
}

const PRIORITY_WEIGHT: Record<GapWithRelations["priority"], number> = {
  critical: 3,
  high: 2,
  medium: 1,
};

/**
 * Maps an organization's sector to its natural coalition leg under SDG 17.17.
 */
export function getSectorPrimaryLeg(sector: Sector | null | undefined): LegType | null {
  if (sector === "private") return "funding_transport";
  if (sector === "civil_society") return "supplies";
  if (sector === "public") return "last_mile_delivery";
  return null;
}

/**
 * Finds the highest-impact gaps in the current scenario where the user's sector
 * can fill a missing coalition leg, prioritizing gaps at 2/3 legs where their
 * pledge immediately unlocks `coalition_ready`, followed by critical/high priority.
 */
export function findRecommendedGapsForSector(
  gaps: readonly GapWithRelations[],
  sector: Sector | null | undefined,
  orgId: string | null | undefined,
  now: Date = new Date(),
  limit = 3
): RecommendedGapMatch[] {
  const targetLeg = getSectorPrimaryLeg(sector);
  if (!targetLeg) return [];

  const matches: RecommendedGapMatch[] = [];

  for (const gap of gaps) {
    if (gap.status === "verified" || gap.status === "in_transit") {
      continue;
    }

    const pledges = gap.coalition_pledges ?? [];
    const pledgedLegTypes = pledges.map((p) => p.leg_type);
    const missingLegs = getMissingLegs(pledgedLegTypes);

    if (!missingLegs.includes(targetLeg)) {
      continue;
    }

    const lockedByOther =
      Boolean(gap.claimed_by_org_id) &&
      gap.claimed_by_org_id !== orgId &&
      isLeaseActive(gap.lease_expires_at, now);

    const filledLegsCount = REQUIRED_COALITION_LEGS.length - missingLegs.length;
    const unlocksCoalitionReady = missingLegs.length === 1;

    let reason = `Needs ${LEG_METADATA[targetLeg].shortLabel}`;
    if (unlocksCoalitionReady) {
      reason = `Final leg! Pledging ${LEG_METADATA[targetLeg].shortLabel} unlocks Coalition Ready`;
    } else if (lockedByOther) {
      reason = `Co-pledge ${LEG_METADATA[targetLeg].shortLabel} alongside lease holder`;
    } else if (gap.priority === "critical") {
      reason = `Critical gap needing ${LEG_METADATA[targetLeg].shortLabel}`;
    }

    matches.push({
      gap,
      recommendedLeg: targetLeg,
      filledLegsCount,
      unlocksCoalitionReady,
      reason,
    });
  }

  matches.sort((a, b) => {
    // 1. Gaps where 1 pledge completes the coalition come first
    if (a.unlocksCoalitionReady !== b.unlocksCoalitionReady) {
      return a.unlocksCoalitionReady ? -1 : 1;
    }
    // 2. Higher priority next
    const prioDiff = PRIORITY_WEIGHT[b.gap.priority] - PRIORITY_WEIGHT[a.gap.priority];
    if (prioDiff !== 0) return prioDiff;
    // 3. More legs already filled next (closer to dispatch)
    if (b.filledLegsCount !== a.filledLegsCount) {
      return b.filledLegsCount - a.filledLegsCount;
    }
    // 4. Higher quantity needed
    return b.gap.quantity_needed - a.gap.quantity_needed;
  });

  return matches.slice(0, limit);
}

/**
 * Computes UN SDG 17.17 cross-sector partnership impact metrics from live gap & pledge rows.
 */
export function computePartnershipMetrics(
  gaps: readonly GapWithRelations[]
): PartnershipMetrics {
  const sectorPledgeCounts: Record<Sector, number> = {
    public: 0,
    private: 0,
    civil_society: 0,
  };
  const orgIds = new Set<string>();

  let verifiedGaps = 0;
  let multiSectorCoalitions = 0;
  let triSectorCoalitions = 0;
  let totalUnitsNeeded = 0;
  let unitsMobilized = 0;
  let totalPledges = 0;
  let activeOrReadyGaps = 0;

  for (const gap of gaps) {
    totalUnitsNeeded += gap.quantity_needed;

    if (gap.status === "verified") {
      verifiedGaps += 1;
    }

    if (
      gap.status === "coalition_ready" ||
      gap.status === "in_transit" ||
      gap.status === "verified"
    ) {
      unitsMobilized += gap.quantity_needed;
      activeOrReadyGaps += 1;
    }

    if (gap.claimed_by_org_id) {
      orgIds.add(gap.claimed_by_org_id);
    }

    const gapSectors = new Set<Sector>();
    for (const pledge of gap.coalition_pledges ?? []) {
      totalPledges += 1;
      orgIds.add(pledge.org_id);
      const sec = pledge.organization?.sector;
      if (sec) {
        sectorPledgeCounts[sec] += 1;
        gapSectors.add(sec);
      }
    }

    if (gapSectors.size >= 2) {
      multiSectorCoalitions += 1;
    }
    if (gapSectors.size >= 3) {
      triSectorCoalitions += 1;
    }
  }

  const mobilizationRatePct =
    totalUnitsNeeded > 0
      ? Math.round((unitsMobilized / totalUnitsNeeded) * 100)
      : 0;

  return {
    totalGaps: gaps.length,
    verifiedGaps,
    multiSectorCoalitions,
    triSectorCoalitions,
    totalUnitsNeeded,
    unitsMobilized,
    mobilizationRatePct,
    totalPledges,
    sectorPledgeCounts,
    uniqueParticipatingOrgs: orgIds.size,
    activeOrReadyGaps,
  };
}
