import type { GapStatus } from "./types";

export function isLeaseActive(
  leaseExpiresAt: string | Date | null | undefined,
  now: Date = new Date()
): boolean {
  if (!leaseExpiresAt) return false;
  const expiry = leaseExpiresAt instanceof Date ? leaseExpiresAt : new Date(leaseExpiresAt);
  if (Number.isNaN(expiry.getTime())) return false;
  return expiry.getTime() > now.getTime();
}

export function isLeaseExpired(
  leaseExpiresAt: string | Date | null | undefined,
  now: Date = new Date()
): boolean {
  if (!leaseExpiresAt) return false;
  const expiry = leaseExpiresAt instanceof Date ? leaseExpiresAt : new Date(leaseExpiresAt);
  if (Number.isNaN(expiry.getTime())) return false;
  return expiry.getTime() <= now.getTime();
}

export function getLeaseRemainingMs(
  leaseExpiresAt: string | Date | null | undefined,
  now: Date = new Date()
): number {
  if (!leaseExpiresAt) return 0;
  const expiry = leaseExpiresAt instanceof Date ? leaseExpiresAt : new Date(leaseExpiresAt);
  if (Number.isNaN(expiry.getTime())) return 0;
  return Math.max(0, expiry.getTime() - now.getTime());
}

export function formatLeaseCountdown(
  leaseExpiresAt: string | Date | null | undefined,
  now: Date = new Date()
): string {
  if (!leaseExpiresAt) return "No active lease";
  const remainingMs = getLeaseRemainingMs(leaseExpiresAt, now);
  if (remainingMs <= 0) return "Expired (re-opened)";

  const totalMinutes = Math.ceil(remainingMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m left`;
  if (minutes === 0) return `${hours}h left`;
  return `${hours}h ${minutes}m left`;
}

export function canOrganizationClaimGap(
  gap: {
    status: GapStatus;
    claimed_by_org_id: string | null;
    lease_expires_at: string | null;
  },
  orgId: string,
  now: Date = new Date()
): { allowed: boolean; isRenewal: boolean; reason?: string } {
  if (gap.status === "verified" || gap.status === "in_transit") {
    return {
      allowed: false,
      isRenewal: false,
      reason: "Gap is already in transit or verified.",
    };
  }

  if (gap.claimed_by_org_id && isLeaseActive(gap.lease_expires_at, now)) {
    if (gap.claimed_by_org_id === orgId) {
      return { allowed: true, isRenewal: true };
    }
    return {
      allowed: false,
      isRenewal: false,
      reason: "Gap is actively leased by another organization.",
    };
  }

  return { allowed: true, isRenewal: false };
}
