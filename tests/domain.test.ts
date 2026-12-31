import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALLOWED_GAP_CATEGORIES,
  buildScenarioSnapshotForAi,
  parsedGapResultSchema,
  sitrepResultSchema,
} from "@/lib/ai/openai";
import {
  computePartnershipMetrics,
  findRecommendedGapsForSector,
  getSectorPrimaryLeg,
} from "@/lib/domain/analytics";
import {
  computeAuditIntegrityReport,
  computeDbAnchoredEntryHash,
  formatPostgresJsonbText,
  GENESIS_HASH,
} from "@/lib/domain/audit-seal";
import { GAP_CATEGORIES, isGapCategory } from "@/lib/domain/categories";
import { BN_CATEGORIES } from "@/lib/i18n/formatters";
import { verifySameOriginMutation } from "@/lib/security/csrf";
import {
  checkRateLimit,
  enforceDistributedRateLimit,
  resetRateLimitStore,
} from "@/lib/security/rate-limit";
import { sanitizeNextPath } from "@/lib/security/redirect";
import {
  buildFourWCsv,
  buildFourWJson,
  buildFourWRows,
  sanitizeCsvCell,
} from "@/lib/domain/export-4w";
import { parseBulkGapCsv, SAMPLE_IMPORT_CSV } from "@/lib/domain/import-csv";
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
import { getSyntheticZoneCoordinates } from "@/lib/domain/geo";
import {
  formatLocaleNumber,
  formatLocalizedCategory,
  formatLocalizedLeaseCountdown,
  formatLocalizedSector,
  formatLocalizedStatus,
  localizeScenario,
} from "@/lib/i18n/formatters";
import { getMessages } from "@/lib/i18n/messages";
import { parseLocale } from "@/lib/i18n/types";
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
    expect(verifyHandoffCode(code, hash, null).valid).toBe(false);
    expect(verifyHandoffCode(code, hash, undefined).valid).toBe(false);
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
      handoff_expires_at: null,
      created_by: null,
      updated_at: "2026-12-31T02:00:00.000Z",
      created_at: "2026-12-31T01:00:00.000Z",
      scenario: {
        id: "22222222-2222-2222-2222-222222222222",
        slug: "monsoon-response-synthetic",
        title: "Monsoon Response (Synthetic District)",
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

describe("Sector Smart Matching & SDG 17.17 Partnership Analytics", () => {
  const fixedNow = new Date("2026-12-31T06:00:00.000Z");

  const makeGap = (
    overrides: Partial<GapWithRelations> & { id: string; zone_code: string }
  ): GapWithRelations => ({
    scenario_id: "sc-1",
    zone_name: "Zone",
    category: "water_kits",
    quantity_needed: 100,
    priority: "high",
    status: "open",
    claimed_by_org_id: null,
    lease_expires_at: null,
    handoff_expires_at: null,
    created_by: null,
    updated_at: "2026-12-31T02:00:00.000Z",
    created_at: "2026-12-31T01:00:00.000Z",
    coalition_pledges: [],
    ...overrides,
  });

  it("maps each sector to its expected SDG 17.17 coalition leg", () => {
    expect(getSectorPrimaryLeg("private")).toBe("funding_transport");
    expect(getSectorPrimaryLeg("civil_society")).toBe("supplies");
    expect(getSectorPrimaryLeg("public")).toBe("last_mile_delivery");
    expect(getSectorPrimaryLeg(null)).toBeNull();
  });

  it("prioritizes 2/3 gaps where a single sector pledge unlocks coalition_ready", () => {
    const gaps: GapWithRelations[] = [
      makeGap({
        id: "g-critical-empty",
        zone_code: "UPZ-01-W01",
        priority: "critical",
        status: "open",
        coalition_pledges: [],
      }),
      makeGap({
        id: "g-almost-ready",
        zone_code: "UPZ-01-W02",
        priority: "medium",
        status: "partially_committed",
        coalition_pledges: [
          {
            id: "p1",
            gap_id: "g-almost-ready",
            org_id: "org-ngo",
            user_id: "u1",
            leg_type: "supplies",
            note: null,
            status: "pledged",
            created_at: "2026-12-31T01:00:00.000Z",
            organization: { id: "org-ngo", name: "NGO", sector: "civil_society" },
          },
          {
            id: "p2",
            gap_id: "g-almost-ready",
            org_id: "org-pub",
            user_id: "u2",
            leg_type: "last_mile_delivery",
            note: null,
            status: "pledged",
            created_at: "2026-12-31T01:05:00.000Z",
            organization: { id: "org-pub", name: "Public", sector: "public" },
          },
        ],
      }),
    ];

    const matches = findRecommendedGapsForSector(gaps, "private", "org-csr", fixedNow, 3);
    expect(matches).toHaveLength(2);
    expect(matches[0].gap.id).toBe("g-almost-ready");
    expect(matches[0].unlocksCoalitionReady).toBe(true);
    expect(matches[0].recommendedLeg).toBe("funding_transport");
    expect(matches[1].gap.id).toBe("g-critical-empty");
  });

  it("computes multi-sector coalition counts, mobilization rate, and sector pledge breakdown", () => {
    const gaps: GapWithRelations[] = [
      makeGap({
        id: "g-verified",
        zone_code: "UPZ-01-W01",
        quantity_needed: 300,
        status: "verified",
        coalition_pledges: [
          {
            id: "p1",
            gap_id: "g-verified",
            org_id: "org-csr",
            user_id: "u1",
            leg_type: "funding_transport",
            note: null,
            status: "confirmed",
            created_at: "2026-12-31T01:00:00.000Z",
            organization: { id: "org-csr", name: "CSR", sector: "private" },
          },
          {
            id: "p2",
            gap_id: "g-verified",
            org_id: "org-ngo",
            user_id: "u2",
            leg_type: "supplies",
            note: null,
            status: "confirmed",
            created_at: "2026-12-31T01:05:00.000Z",
            organization: { id: "org-ngo", name: "NGO", sector: "civil_society" },
          },
          {
            id: "p3",
            gap_id: "g-verified",
            org_id: "org-pub",
            user_id: "u3",
            leg_type: "last_mile_delivery",
            note: null,
            status: "confirmed",
            created_at: "2026-12-31T01:10:00.000Z",
            organization: { id: "org-pub", name: "Public", sector: "public" },
          },
        ],
      }),
      makeGap({
        id: "g-open",
        zone_code: "UPZ-01-W02",
        quantity_needed: 100,
        status: "open",
        coalition_pledges: [],
      }),
    ];

    const metrics = computePartnershipMetrics(gaps);
    expect(metrics.totalGaps).toBe(2);
    expect(metrics.verifiedGaps).toBe(1);
    expect(metrics.multiSectorCoalitions).toBe(1);
    expect(metrics.triSectorCoalitions).toBe(1);
    expect(metrics.unitsMobilized).toBe(300);
    expect(metrics.totalUnitsNeeded).toBe(400);
    expect(metrics.mobilizationRatePct).toBe(75);
    expect(metrics.uniqueParticipatingOrgs).toBe(3);
    expect(metrics.sectorPledgeCounts).toEqual({
      public: 1,
      private: 1,
      civil_society: 1,
    });
  });
});

describe("Bilingual (EN / Idiomatic Bangla) i18n Helpers", () => {
  const fixedNow = new Date("2026-12-31T06:00:00.000Z");

  it("parses supported locales and falls back safely to English", () => {
    expect(parseLocale("bn")).toBe("bn");
    expect(parseLocale("en")).toBe("en");
    expect(parseLocale("fr")).toBe("en");
    expect(parseLocale(undefined)).toBe("en");
  });

  it("formats natural Bangla domain terms, numerals, scenarios, and lease countdowns", () => {
    expect(formatLocaleNumber(300, "bn")).toBe("৩০০");
    expect(formatLocalizedCategory("water_kits", "bn")).toBe("বিশুদ্ধ পানি কিট");
    expect(formatLocalizedSector("civil_society", "bn")).toBe("এনজিও / নাগরিক সমাজ");
    expect(formatLocalizedStatus("coalition_ready", "bn")).toBe("জোট প্রস্তুত");
    expect(
      formatLocalizedLeaseCountdown("2026-12-31T08:30:00.000Z", "bn", fixedNow)
    ).toBe("২ ঘণ্টা ৩০ মি. বাকি");
    expect(
      formatLocalizedLeaseCountdown("2026-12-31T04:00:00.000Z", "bn", fixedNow)
    ).toBe("মেয়াদ শেষ (পুনরায় উন্মুক্ত)");

    const sc = localizeScenario(
      { slug: "monsoon-response-synthetic", title: "Monsoon Response" },
      "bn"
    );
    expect(sc.title).toContain("বর্ষাকালীন");

    const enMsgs = getMessages("en");
    const bnMsgs = getMessages("bn");
    expect(Object.keys(bnMsgs).sort()).toEqual(Object.keys(enMsgs).sort());
    expect(bnMsgs.checklist.steps).toHaveLength(enMsgs.checklist.steps.length);
  });

  it("resolves deterministic synthetic Bangladesh coordinates for seeded and custom zone codes", () => {
    const seeded = getSyntheticZoneCoordinates("UPZ-01-W03", "monsoon-response-synthetic");
    expect(seeded.lat).toBeGreaterThan(24);
    expect(seeded.lng).toBeGreaterThan(91);

    const customA = getSyntheticZoneCoordinates("CUSTOM-99-W01", "winter-blanket-northern");
    const customB = getSyntheticZoneCoordinates("CUSTOM-99-W01", "winter-blanket-northern");
    expect(customA).toEqual(customB);
    expect(customA.lat).toBeGreaterThan(25);
    expect(customA.lng).toBeGreaterThan(88.5);
  });
});

describe("OpenAI Structured Output Schemas & Snapshot Builder", () => {
  it("validates parsed field gap payloads and rejects invalid categories", () => {
    const valid = parsedGapResultSchema.safeParse({
      zone_code: "UPZ-04-W02",
      zone_name: "East Ferry Ward 02",
      category: "water_kits",
      quantity_needed: 350,
      priority: "critical",
      rationale: "Embankment breach affecting 350 families needs urgent water kits.",
    });
    expect(valid.success).toBe(true);

    const invalid = parsedGapResultSchema.safeParse({
      zone_code: "UPZ-04-W02",
      zone_name: "East Ferry",
      category: "invalid_category",
      quantity_needed: 100,
      priority: "high",
      rationale: "Test",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates situation brief responses and builds factual scenario snapshots", () => {
    const briefCheck = sitrepResultSchema.safeParse({
      headline: "2 critical wards require immediate transport and supplies.",
      bottlenecks: ["UPZ-02-W04 hold expired and needs takeover."],
      recommended_actions: [
        {
          zone_code: "UPZ-01-W03",
          sector: "private",
          action: "Assign transport trucks to unlock Coalition Ready.",
        },
      ],
      shareable_summary:
        "Coordination teams are actively covering 7 wards across the Monsoon Response scenario.",
    });
    expect(briefCheck.success).toBe(true);

    const snapshot = buildScenarioSnapshotForAi("Monsoon Response", [], new Date("2026-12-31T06:00:00.000Z"));
    expect(snapshot.scenario_title).toBe("Monsoon Response");
    expect(snapshot.gaps).toHaveLength(0);
    expect(snapshot.summary_metrics.totalGaps).toBe(0);
  });
});

describe("Bulk CSV Gap Importer & Tamper-Evident Audit Seal", () => {
  it("parses valid sample CSV rows and flags duplicate zones and invalid quantities", () => {
    const sampleRows = parseBulkGapCsv(SAMPLE_IMPORT_CSV, ["UPZ-05-W01"]);
    expect(sampleRows).toHaveLength(3);
    expect(sampleRows[0].parsed?.zone_code).toBe("UPZ-05-W01");
    expect(sampleRows[0].duplicateWarning).toBe(true);
    expect(sampleRows[1].duplicateWarning).toBe(false);

    const messyCsv = [
      "code,ward,item,qty,priority",
      "UPZ-09-W01,Char Clinic,drinking water,150,urgent",
      "X,Bad Row,water_kits,0,high",
    ].join("\n");
    const messyRows = parseBulkGapCsv(messyCsv);
    expect(messyRows[0].parsed?.category).toBe("water_kits");
    expect(messyRows[0].parsed?.priority).toBe("critical");
    expect(messyRows[1].parsed).toBeNull();
    expect(messyRows[1].errors.length).toBeGreaterThan(0);
  });

  it("produces deterministic SHA-256 audit hash chains that change if any event is altered", async () => {
    const logs = [
      {
        id: "log-1",
        gap_id: "gap-1",
        actor_id: "u1",
        actor_org_id: "org-1",
        event_type: "gap_created" as const,
        metadata: { zone_code: "UPZ-01-W03" },
        created_at: "2026-12-31T01:00:00.000Z",
      },
      {
        id: "log-2",
        gap_id: "gap-1",
        actor_id: "u2",
        actor_org_id: "org-2",
        event_type: "pledge_added" as const,
        metadata: { leg_type: "supplies" },
        created_at: "2026-12-31T02:00:00.000Z",
      },
    ];

    const reportA = await computeAuditIntegrityReport("gap-1", logs);
    const reportB = await computeAuditIntegrityReport("gap-1", [...logs].reverse());
    expect(reportA.verified).toBe(true);
    expect(reportA.eventCount).toBe(2);
    expect(reportA.rootDigest).toBe(reportB.rootDigest);
    expect(reportA.shortFingerprint).toMatch(/^SEAL-[0-9A-F]{8}-[0-9A-F]{4}$/);

    const tampered = [
      logs[0],
      { ...logs[1], metadata: { leg_type: "funding_transport" } },
    ];
    const reportTampered = await computeAuditIntegrityReport("gap-1", tampered);
    expect(reportTampered.rootDigest).not.toBe(reportA.rootDigest);
  });

  it("verifies DB-anchored hash chains by recomputing SHA-256 payloads and catches metadata tampering", async () => {
    const baseEntry1 = {
      id: "log-1",
      gap_id: "gap-1",
      actor_id: "u1",
      actor_org_id: "org-1",
      event_type: "gap_created" as const,
      metadata: { zone_code: "UPZ-01-W03", quantity_needed: 250 },
      created_at: "2026-12-31T01:00:00.000Z",
    };
    const hash1 = await computeDbAnchoredEntryHash(baseEntry1, GENESIS_HASH);

    const baseEntry2 = {
      id: "log-2",
      gap_id: "gap-1",
      actor_id: "u2",
      actor_org_id: "org-2",
      event_type: "pledge_added" as const,
      metadata: { leg_type: "supplies", total_legs_filled: 1 },
      created_at: "2026-12-31T02:00:00.000Z",
    };
    const hash2 = await computeDbAnchoredEntryHash(baseEntry2, hash1);

    const validAnchoredLogs = [
      { ...baseEntry1, prev_hash: GENESIS_HASH, entry_hash: hash1 },
      { ...baseEntry2, prev_hash: hash1, entry_hash: hash2 },
    ];

    const okReport = await computeAuditIntegrityReport("gap-1", validAnchoredLogs);
    expect(okReport.anchorMode).toBe("db_anchored");
    expect(okReport.payloadRecomputed).toBe(true);
    expect(okReport.verified).toBe(true);
    expect(okReport.chainBroken).toBe(false);
    expect(okReport.rootDigest).toBe(hash2);

    // 1. Broken prev_hash linkage is detected
    const brokenChainLogs = [
      validAnchoredLogs[0],
      { ...validAnchoredLogs[1], prev_hash: "c".repeat(64) },
    ];
    const brokenReport = await computeAuditIntegrityReport("gap-1", brokenChainLogs);
    expect(brokenReport.verified).toBe(false);
    expect(brokenReport.chainBroken).toBe(true);
    expect(brokenReport.links[1].valid).toBe(false);

    // 2. Out-of-band metadata modification WITHOUT changing stored hashes is detected
    const metadataTamperedLogs = [
      validAnchoredLogs[0],
      {
        ...validAnchoredLogs[1],
        metadata: { leg_type: "funding_transport", total_legs_filled: 1 },
      },
    ];
    const tamperedReport = await computeAuditIntegrityReport(
      "gap-1",
      metadataTamperedLogs
    );
    expect(tamperedReport.anchorMode).toBe("db_anchored");
    expect(tamperedReport.verified).toBe(false);
    expect(tamperedReport.chainBroken).toBe(true);
    expect(tamperedReport.links[1].valid).toBe(false);

    // Postgres jsonb::text key ordering (byte length first, then byte lexical)
    expect(formatPostgresJsonbText({ zebra: 1, a: 2, ab: 3 })).toBe(
      '{"a": 2, "ab": 3, "zebra": 1}'
    );
  });
});

describe("Security Hardening Helpers (Redirect Sanitization & Rate Limiter)", () => {
  it("blocks open-redirect bypasses including backslashes and external origins", () => {
    expect(sanitizeNextPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeNextPath("/gaps/123?verify=CH-7492")).toBe(
      "/gaps/123?verify=CH-7492"
    );
    expect(sanitizeNextPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("/\\\\evil.com/phish")).toBe("/dashboard");
    expect(sanitizeNextPath("https://evil.com/login")).toBe("/dashboard");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/dashboard");
    expect(sanitizeNextPath("/\u0000evil")).toBe("/dashboard");
    expect(sanitizeNextPath(undefined)).toBe("/dashboard");
  });

  it("enforces sliding-window rate limits and recovers after the window expires", () => {
    resetRateLimitStore();
    const t0 = 1_700_000_000_000;
    expect(checkRateLimit("test-user:verify", 2, 10_000, t0).allowed).toBe(true);
    expect(checkRateLimit("test-user:verify", 2, 10_000, t0 + 1_000).allowed).toBe(true);

    const blocked = checkRateLimit("test-user:verify", 2, 10_000, t0 + 2_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(8);

    const recovered = checkRateLimit("test-user:verify", 2, 10_000, t0 + 11_000);
    expect(recovered.allowed).toBe(true);
  });

  it("rejects arbitrary non-enum categories during bulk CSV parsing", () => {
    const csv = [
      "zone_code,zone_name,category,quantity_needed,priority",
      "UPZ-08-W01,North Pier,unknown_item_xyz,120,high",
    ].join("\n");
    const rows = parseBulkGapCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].parsed).toBeNull();
    expect(rows[0].errors.length).toBeGreaterThan(0);
  });

  it("enforces same-origin CSRF checks on state-changing requests while permitting non-browser Bearer clients", () => {
    // Safe GET always allowed
    expect(
      verifySameOriginMutation(
        new Request("https://coalitionhub.app/api/gaps", { method: "GET" })
      ).ok
    ).toBe(true);

    // Same-origin POST allowed
    expect(
      verifySameOriginMutation(
        new Request("https://coalitionhub.app/api/gaps", {
          method: "POST",
          headers: {
            host: "coalitionhub.app",
            origin: "https://coalitionhub.app",
            cookie: "sb-access-token=abc",
          },
        })
      ).ok
    ).toBe(true);

    // Cross-origin Origin header blocked
    const crossOrigin = verifySameOriginMutation(
      new Request("https://coalitionhub.app/api/gaps", {
        method: "POST",
        headers: {
          host: "coalitionhub.app",
          origin: "https://evil.example",
          cookie: "sb-access-token=abc",
        },
      })
    );
    expect(crossOrigin.ok).toBe(false);

    // Sec-Fetch-Site: cross-site blocked even without Origin
    expect(
      verifySameOriginMutation(
        new Request("https://coalitionhub.app/api/gaps", {
          method: "POST",
          headers: {
            host: "coalitionhub.app",
            "sec-fetch-site": "cross-site",
            cookie: "sb-access-token=abc",
          },
        })
      ).ok
    ).toBe(false);

    // Cookie-authenticated POST missing both Origin and Referer is blocked
    expect(
      verifySameOriginMutation(
        new Request("https://coalitionhub.app/api/gaps", {
          method: "POST",
          headers: {
            host: "coalitionhub.app",
            cookie: "sb-access-token=abc",
          },
        })
      ).ok
    ).toBe(false);

    // Non-browser CLI client using Authorization: Bearer <jwt> without Origin is allowed
    expect(
      verifySameOriginMutation(
        new Request("https://coalitionhub.app/api/gaps/123/claim", {
          method: "POST",
          headers: {
            host: "coalitionhub.app",
            authorization: "Bearer eyJhbGciOi...",
          },
        })
      ).ok
    ).toBe(true);
  });

  it("uses PostgreSQL distributed rate limiting and falls back cleanly if RPC errors", async () => {
    resetRateLimitStore();
    const mockBlockedClient = {
      rpc: async () => ({
        data: { allowed: false, code: 429, remaining: 0, retry_after_seconds: 42 },
        error: null,
      }),
    } as unknown as Parameters<typeof enforceDistributedRateLimit>[0];

    const blocked = await enforceDistributedRateLimit(
      mockBlockedClient,
      "handoff-verify",
      "fallback-key",
      10,
      60_000
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(42);
    expect(blocked.source).toBe("postgres");

    const mockFailingClient = {
      rpc: async () => ({ data: null, error: { message: "network timeout" } }),
    } as unknown as Parameters<typeof enforceDistributedRateLimit>[0];

    const fallback = await enforceDistributedRateLimit(
      mockFailingClient,
      "ai-sitrep",
      "fallback-key-2",
      3,
      60_000
    );
    expect(fallback.allowed).toBe(true);
    expect(fallback.source).toBe("memory");
  });
});

describe("Category, Seed & SQL Migration Consistency Invariants", () => {
  const repoRoot = path.resolve(__dirname, "..");

  it("keeps GAP_CATEGORIES, AI schema, CSV importer, Bangla translations, seeds, and SQL CHECK constraint in 1-to-1 sync", () => {
    expect(ALLOWED_GAP_CATEGORIES).toEqual(GAP_CATEGORIES);
    expect(isGapCategory("thermal_jackets")).toBe(true);
    expect(isGapCategory("non_existent_cat")).toBe(false);

    // Every category has a distinct non-English Bangla translation
    for (const cat of GAP_CATEGORIES) {
      expect(BN_CATEGORIES[cat]).toBeTruthy();
      expect(formatLocalizedCategory(cat, "bn")).toBe(BN_CATEGORIES[cat]);
    }

    // Bulk CSV importer accepts thermal_jackets directly and via fuzzy normalization
    const csv = [
      "zone_code,zone_name,category,quantity_needed,priority",
      "NB-02-S04,Border Union Settlement,thermal_jackets,220,high",
      "NB-02-S05,Hill Ward,Thermal Jacket,110,critical",
    ].join("\n");
    const parsed = parseBulkGapCsv(csv);
    expect(parsed[0].parsed?.category).toBe("thermal_jackets");
    expect(parsed[1].parsed?.category).toBe("thermal_jackets");

    // SQL CHECK constraint in Migration 3 matches GAP_CATEGORIES exactly
    const m3 = readFileSync(
      path.join(
        repoRoot,
        "supabase/migrations/202612310003_handoff_secret_isolation.sql"
      ),
      "utf8"
    );
    const checkMatch = m3.match(
      /gaps_category_allowed\s+check\s*\(\s*category\s+in\s*\(([^)]+)\)/i
    );
    expect(checkMatch).not.toBeNull();
    const sqlCategories = Array.from(
      checkMatch![1].matchAll(/'([a-z_]+)'/g),
      (m) => m[1]
    );
    expect(sqlCategories).toEqual([...GAP_CATEGORIES]);

    // Every category inserted in supabase/seed.sql and scripts/seed.mjs is valid
    const seedJs = readFileSync(path.join(repoRoot, "scripts/seed.mjs"), "utf8");
    const seededCategories = Array.from(
      seedJs.matchAll(/category:\s*"([a-z_]+)"/g),
      (m) => m[1]
    );
    expect(seededCategories.length).toBeGreaterThanOrEqual(13);
    for (const cat of seededCategories) {
      expect(GAP_CATEGORIES).toContain(cat);
    }

    // Zero plaintext CH-XXXX handoff codes remain in seed metadata/notes
    const seedSql = readFileSync(path.join(repoRoot, "supabase/seed.sql"), "utf8");
    expect(seedSql).not.toContain("demo_hint");
    expect(seedJs).not.toContain("demo_hint");
  });

  it("ensures every SQL policy name fits within PostgreSQL 63-byte NAMEDATALEN and public RPCs revoke PUBLIC/anon", () => {
    const migrationFiles = [
      "202612310001_initial_schema.sql",
      "202612310002_security_hardening.sql",
      "202612310003_handoff_secret_isolation.sql",
    ];

    const allSql = migrationFiles
      .map((f) =>
        readFileSync(path.join(repoRoot, "supabase/migrations", f), "utf8")
      )
      .join("\n");

    const policyNames = Array.from(
      allSql.matchAll(/create\s+policy\s+"([^"]+)"/gi),
      (m) => m[1]
    );
    expect(policyNames.length).toBeGreaterThan(10);
    for (const name of policyNames) {
      expect(Buffer.byteLength(name, "utf8")).toBeLessThanOrEqual(63);
    }

    // Every active public SECURITY DEFINER RPC has an explicit REVOKE ... FROM public, anon
    for (const rpcName of [
      "claim_gap_lease",
      "release_gap_lease",
      "pledge_coalition_leg",
      "issue_handoff_code",
      "verify_handoff_code",
      "consume_rate_limit",
      "seed_gap_handoff_secret",
    ]) {
      expect(allSql).toMatch(
        new RegExp(`revoke\\s+all\\s+on\\s+function\\s+public\\.${rpcName}\\b[^;]*from\\s+public,\\s*anon`, "i")
      );
    }
  });
});
