import { isLeaseActive } from "./lease";
import { REQUIRED_COALITION_LEGS } from "./state-machine";
import type { FourWRow, GapWithRelations } from "./types";

const FORMULA_TRIGGER_REGEX = /^[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet CSV formula injection (DDE / Excel / LibreOffice / Google Sheets)
 * by prefixing cells beginning with =, +, -, @, tab, or carriage return with a single quote (').
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text = String(value);

  if (FORMULA_TRIGGER_REGEX.test(text)) {
    text = `'${text}`;
  }

  const needsQuoting = /[",\n\r]/.test(text);
  if (needsQuoting) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
}

export function buildFourWRows(
  gaps: readonly GapWithRelations[],
  now: Date = new Date()
): FourWRow[] {
  return gaps.map((gap) => {
    const pledges = gap.coalition_pledges ?? [];

    const orgNames = new Set<string>();
    const sectorNames = new Set<string>();

    if (gap.claimed_by_org?.name) {
      orgNames.add(gap.claimed_by_org.name);
      if (gap.claimed_by_org.sector) sectorNames.add(gap.claimed_by_org.sector);
    }

    for (const pledge of pledges) {
      if (pledge.organization?.name) {
        orgNames.add(pledge.organization.name);
      }
      if (pledge.organization?.sector) {
        sectorNames.add(pledge.organization.sector);
      }
    }

    const activeLease = isLeaseActive(gap.lease_expires_at, now);
    const leaseStatus =
      gap.status === "verified"
        ? "verified"
        : activeLease
          ? `leased_until_${gap.lease_expires_at}`
          : gap.claimed_by_org_id && gap.lease_expires_at
            ? "expired_reopened"
            : "unclaimed";

    const uniqueLegs = new Set(pledges.map((p) => p.leg_type));

    return {
      who: orgNames.size > 0 ? Array.from(orgNames).join(" + ") : "Unassigned",
      sectors: sectorNames.size > 0 ? Array.from(sectorNames).join(" / ") : "none",
      what: gap.category,
      quantity: gap.quantity_needed,
      where: gap.zone_name,
      zone_code: gap.zone_code,
      when: gap.updated_at || gap.created_at,
      status: gap.status,
      priority: gap.priority,
      scenario: gap.scenario?.title ?? gap.scenario_id,
      coalition_legs_filled: `${uniqueLegs.size}/${REQUIRED_COALITION_LEGS.length}`,
      lease_status: leaseStatus,
    };
  });
}

export const FOUR_W_CSV_HEADERS = [
  "Who",
  "Sectors",
  "What",
  "Quantity",
  "Where",
  "Zone Code",
  "When",
  "Status",
  "Priority",
  "Scenario",
  "Coalition Legs",
  "Lease Status",
] as const;

export function buildFourWCsv(rows: readonly FourWRow[]): string {
  const headerLine = FOUR_W_CSV_HEADERS.map((h) => sanitizeCsvCell(h)).join(",");
  const dataLines = rows.map((row) =>
    [
      row.who,
      row.sectors,
      row.what,
      row.quantity,
      row.where,
      row.zone_code,
      row.when,
      row.status,
      row.priority,
      row.scenario,
      row.coalition_legs_filled,
      row.lease_status,
    ]
      .map((cell) => sanitizeCsvCell(cell))
      .join(",")
  );

  return [headerLine, ...dataLines].join("\r\n");
}

export function buildFourWJson(
  rows: readonly FourWRow[],
  meta: {
    scenarioSlug?: string;
    exportedAt: string;
    syntheticNotice?: string;
  }
) {
  return {
    schema: "coalitionhub-4w-v1",
    sdg_alignment: "UN SDG 17 — Target 17.17",
    exported_at: meta.exportedAt,
    scenario: meta.scenarioSlug ?? "all",
    data_notice:
      meta.syntheticNotice ??
      "100% synthetic demonstration data — zero real personal information.",
    row_count: rows.length,
    rows,
  };
}
