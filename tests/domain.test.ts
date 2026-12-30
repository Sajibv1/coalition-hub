import { describe, expect, it } from "vitest";
import {
  buildFourWCsv,
  buildFourWJson,
  buildFourWRows,
  sanitizeCsvCell,
} from "@/lib/domain/export-4w";
import {
  generateHandoffCode,
  hashHandoffCode,
  verifyHandoffCode,
} from "@/lib/domain/handoff";
import {
  canOrganizationClaimGap,
  formatLeaseCountdown,
  getLeaseRemainingMs,
  isLeaseActive,
  isLeaseExpired,
} from "@/lib/domain/lease";
import {
  canTransitionGapStatus,
  computeGapStatusFromPledges,
  getCoalitionCompleteness,
  getMissingLegs,
  isCoalitionReady,
} from "@/lib/domain/state-machine";
import type { GapWithRelations } from "@/lib/domain/types";

describe("Coalition State Machine", () => {
  it("validates allowed and disallowed transitions", () => {
    expect(canTransitionGapStatus("open", "partially_committed")).toBe(true);
    expect(canTransitionGapStatus("partially_committed", "coalition_ready")).toBe(true);
    expect(canTransitionGapStatus("coalition_ready", "in_transit")).toBe(true);
    expect(canTransitionGapStatus("in_transit", "verified")).toBe(true);
    expect(canTransitionGapStatus("verified", "open")).toBe(false);
    expect(canTransitionGapStatus("open", "verified")).toBe(false);
  });

  it("computes coalition readiness and missing legs accurately", () => {
    expect(isCoalitionReady([])).toBe(false);
    expect(isCoalitionReady(["supplies", "funding_transport"])).toBe(false);
    expect(
      isCoalitionReady(["supplies", "funding_transport", "last_mile_delivery"])
    ).toBe(true);

    expect(getMissingLegs(["supplies"])).toEqual([
      "funding_transport",
      "last_mile_delivery",
    ]);
    expect(getCoalitionCompleteness(["supplies"])).toBe(33);
    expect(getCoalitionCompleteness(["supplies", "funding_transport"])).toBe(67);
    expect(
      getCoalitionCompleteness([
        "supplies",
        "funding_transport",
        "last_mile_delivery",
      ])
    ).toBe(100);
  });

  it("advances status cleanly from open -> partially_committed -> coalition_ready while preserving terminal states", () => {
    expect(computeGapStatusFromPledges("open", [], false)).toBe("open");
    expect(computeGapStatusFromPledges("open", [], true)).toBe("partially_committed");
    expect(computeGapStatusFromPledges("open", ["supplies"], false)).toBe(
      "partially_committed"
    );
    expect(
      computeGapStatusFromPledges(
        "partially_committed",
        ["funding_transport", "supplies", "last_mile_delivery"],
        true
      )
    ).toBe("coalition_ready");
    expect(computeGapStatusFromPledges("in_transit", ["supplies"], false)).toBe(
      "in_transit"
    );
    expect(computeGapStatusFromPledges("verified", [], false)).toBe("verified");
  });
});

describe("Atomic Claim Lease Helpers", () => {
  const fixedNow = new Date("2026-12-31T06:00:00.000Z");

  it("detects active vs expired leases and formats countdowns", () => {
    const future = "2026-12-31T08:30:00.000Z";
    const past = "2026-12-31T04:00:00.000Z";

    expect(isLeaseActive(future, fixedNow)).toBe(true);
    expect(isLeaseExpired(future, fixedNow)).toBe(false);
    expect(getLeaseRemainingMs(future, fixedNow)).toBe(150 * 60_000);
    expect(formatLeaseCountdown(future, fixedNow)).toBe("2h 30m left");

    expect(isLeaseActive(past, fixedNow)).toBe(false);
    expect(isLeaseExpired(past, fixedNow)).toBe(true);
    expect(formatLeaseCountdown(past, fixedNow)).toBe("Expired (re-opened)");
    expect(formatLeaseCountdown(null, fixedNow)).toBe("No active lease");
  });

  it("blocks competing orgs during active lease but allows renewal and expired takeover", () => {
    const activeByOrgA = {
      status: "partially_committed" as const,
      claimed_by_org_id: "org-a",
      lease_expires_at: "2026-12-31T10:00:00.000Z",
    };

    expect(canOrganizationClaimGap(activeByOrgA, "org-b", fixedNow).allowed).toBe(
      false
    );
    expect(canOrganizationClaimGap(activeByOrgA, "org-a", fixedNow)).toEqual({
      allowed: true,
      isRenewal: true,
    });

    const expiredByOrgA = {
      status: "partially_committed" as const,
      claimed_by_org_id: "org-a",
      lease_expires_at: "2026-12-31T05:00:00.000Z",
    };
    expect(canOrganizationClaimGap(expiredByOrgA, "org-b", fixedNow)).toEqual({
      allowed: true,
      isRenewal: false,
    });
  });
});

describe("Chain-of-Custody Handoff Codes", () => {
  it("generates, hashes, and verifies codes case-insensitively with expiry check", () => {
    const code = generateHandoffCode();
    expect(code).toMatch(/^CH-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);

    const hash = hashHandoffCode(code);
    const future = new Date(Date.now() + 60_000).toISOString();
    const past = new Date(Date.now() - 60_000).toISOString();

    expect(verifyHandoffCode(code.toLowerCase(), hash, future).valid).toBe(true);
    expect(verifyHandoffCode("CH-WRONG1", hash, future).valid).toBe(false);
    expect(verifyHandoffCode(code, hash, past).valid).toBe(false);
  });
});

describe("4W Export & CSV Formula-Injection Sanitization", () => {
  it("neutralizes spreadsheet formula payloads starting with =, +, -, @, tab, or CR", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell("+2+3")).toBe("'+2+3");
    expect(sanitizeCsvCell("-10+20")).toBe("'-10+20");
    expect(sanitizeCsvCell("@SUM(A1:A5)")).toBe("'@SUM(A1:A5)");
    expect(sanitizeCsvCell("=HYPERLINK(\"http://evil\",\"click\")")).toBe(
      "\"'=HYPERLINK(\"\"http://evil\"\",\"\"click\"\")\""
    );
    expect(sanitizeCsvCell("Safe Zone, Ward 3")).toBe('"Safe Zone, Ward 3"');
    expect(sanitizeCsvCell("NormalText")).toBe("NormalText");
  });

  it("builds 4W CSV and JSON structures from relational gap rows", () => {
    const sampleGap: GapWithRelations = {
      id: "11111111-1111-1111-1111-111111111111",
      scenario_id: "22222222-2222-2222-2222-222222222222",
      zone_code: "UPZ-01-W03",
      zone_name: "=InjectedZone",
      category: "water_kits",
      quantity_needed: 250,
      priority: "critical",
      status: "coalition_ready",
      claimed_by_org_id: "org-1",
      lease_expires_at: "2026-12-31T12:00:00.000Z",
      handoff_code_hash: null,
      handoff_expires_at: null,
      created_by: null,
      updated_at: "2026-12-31T02:00:00.000Z",
      created_at: "2026-12-31T01:00:00.000Z",
      scenario: {
        id: "22222222-2222-2222-2222-222222222222",
        slug: "monsoon-response-synthetic",
        title: "Monsoon Response — Synthetic District",
        is_synthetic: true,
      },
      claimed_by_org: {
        id: "org-1",
        name: "Delta Civil Relief Network (Synthetic)",
        sector: "civil_society",
      },
      coalition_pledges: [
        {
          id: "p1",
          gap_id: "11111111-1111-1111-1111-111111111111",
          org_id: "org-2",
          user_id: "u2",
          leg_type: "funding_transport",
          note: "2 trucks",
          status: "pledged",
          created_at: "2026-12-31T01:30:00.000Z",
          organization: {
            id: "org-2",
            name: "Apex Logistics & CSR Corp (Synthetic)",
            sector: "private",
          },
        },
      ],
    };

    const rows = buildFourWRows([sampleGap], new Date("2026-12-31T06:00:00.000Z"));
    expect(rows).toHaveLength(1);
    expect(rows[0].who).toContain("Delta Civil Relief Network");
    expect(rows[0].who).toContain("Apex Logistics & CSR Corp");
    expect(rows[0].coalition_legs_filled).toBe("1/3");

    const csv = buildFourWCsv(rows);
    expect(csv.split("\r\n")).toHaveLength(2);
    expect(csv).toContain("'=InjectedZone");

    const json = buildFourWJson(rows, {
      scenarioSlug: "monsoon-response-synthetic",
      exportedAt: "2026-12-31T06:00:00.000Z",
    });
    expect(json.row_count).toBe(1);
    expect(json.schema).toBe("coalitionhub-4w-v1");
  });
});
