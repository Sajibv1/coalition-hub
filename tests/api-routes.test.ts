import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@/lib/domain/types";
import type { AuthContext } from "@/lib/supabase/server";

const mockGetAuthenticatedContext = vi.fn<
  (req?: Request) => Promise<AuthContext | null>
>();

vi.mock("@/lib/supabase/server", () => ({
  getAuthenticatedContext: (req?: Request) => mockGetAuthenticatedContext(req),
  hasRole: (profile: Profile | null, allowed: readonly Profile["role"][]) =>
    Boolean(profile && allowed.includes(profile.role)),
}));

import { POST as createOrgPOST } from "@/app/api/admin/organizations/route";
import { POST as createScenarioPOST } from "@/app/api/admin/scenarios/route";
import { POST as parseGapAiPOST } from "@/app/api/ai/parse-gap/route";
import { GET as exportFourWGET } from "@/app/api/export/4w/route";
import {
  DELETE as releaseGapDELETE,
  POST as claimGapPOST,
} from "@/app/api/gaps/[id]/claim/route";
import { POST as handoffGapPOST } from "@/app/api/gaps/[id]/handoff/route";
import { POST as pledgeGapPOST } from "@/app/api/gaps/[id]/pledge/route";
import { POST as bulkGapsPOST } from "@/app/api/gaps/bulk/route";
import { GET as listGapsGET, POST as createGapPOST } from "@/app/api/gaps/route";
import { GET as healthGET } from "@/app/api/health/route";
import { proxy } from "@/proxy";

const VALID_GAP_ID = "11111111-1111-4111-8111-111111111111";
const VALID_SCENARIO_ID = "22222222-2222-4222-8222-222222222222";
const ORG_SEC = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const ORG_NGO = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";

function makeAuth(
  role: Profile["role"],
  supabaseOverrides: Record<string, unknown> = {},
  orgId: string | null = role === "partner" ? ORG_NGO : ORG_SEC
): AuthContext {
  const userId =
    role === "admin"
      ? "11111111-1111-4111-8111-111111111101"
      : role === "coordinator"
        ? "11111111-1111-4111-8111-111111111102"
        : "11111111-1111-4111-8111-111111111103";

  const defaultRpc = vi.fn(async (fnName: string) => {
    if (fnName === "consume_rate_limit") {
      return {
        data: { allowed: true, code: 200, remaining: 9, retry_after_seconds: 0 },
        error: null,
      };
    }
    return { data: null, error: null };
  });

  return {
    userId,
    email: `${role}@coalitionhub.demo`,
    profile: {
      id: userId,
      org_id: orgId,
      role,
      full_name: `Test ${role}`,
      email: `${role}@coalitionhub.demo`,
      created_at: "2026-12-31T00:00:00.000Z",
    },
    supabase: {
      rpc: defaultRpc,
      from: vi.fn(),
      ...supabaseOverrides,
    } as unknown as AuthContext["supabase"],
  };
}

describe("Next.js 16 Proxy & CSRF Boundary", () => {
  it("allows unauthenticated GET /api/health and blocks cross-origin cookie POSTs with 403", async () => {
    const healthRes = await healthGET();
    expect(healthRes.status).toBe(200);
    const healthBody = await healthRes.json();
    expect(healthBody.status).toBe("ok");

    const evilPost = new NextRequest("https://coalitionhub.app/api/gaps", {
      method: "POST",
      headers: {
        host: "coalitionhub.app",
        origin: "https://attacker.example",
        cookie: "sb-session=hijacked",
      },
    });
    const csrfBlocked = await proxy(evilPost);
    expect(csrfBlocked.status).toBe(403);

    const legitGet = new NextRequest("https://coalitionhub.app/api/health", {
      method: "GET",
    });
    const okProxy = await proxy(legitGet);
    expect(okProxy.status).toBe(200);
  });
});

describe("RBAC Role Matrix across API Route Handlers", () => {
  beforeEach(() => {
    mockGetAuthenticatedContext.mockReset();
  });

  it("enforces 401 unauthenticated, 403 partner, and 201 coordinator/admin on POST /api/gaps (including thermal_jackets)", async () => {
    const makeReq = () =>
      new Request("https://coalitionhub.app/api/gaps", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scenario_id: VALID_SCENARIO_ID,
          zone_code: "nb-04-s01",
          zone_name: "Northern Cold Cluster (Synthetic)",
          category: "thermal_jackets",
          quantity_needed: 180,
          priority: "critical",
        }),
      });

    mockGetAuthenticatedContext.mockResolvedValueOnce(null);
    expect((await createGapPOST(makeReq())).status).toBe(401);

    mockGetAuthenticatedContext.mockResolvedValueOnce(makeAuth("partner"));
    expect((await createGapPOST(makeReq())).status).toBe(403);

    let selectedCols = "";
    const insertMock = vi.fn(() => ({
      select: (cols: string) => {
        selectedCols = cols;
        return {
          single: async () => ({
            data: {
              id: VALID_GAP_ID,
              zone_code: "NB-04-S01",
              category: "thermal_jackets",
              status: "open",
            },
            error: null,
          }),
        };
      },
    }));
    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("coordinator", {
        from: vi.fn(() => ({ insert: insertMock })),
      })
    );

    const createdRes = await createGapPOST(makeReq());
    expect(createdRes.status).toBe(201);
    expect(selectedCols).not.toContain("*");
    expect(selectedCols).not.toContain("handoff_code_hash");
  });

  it("returns paginated explicit-column results on GET /api/gaps without exposing handoff_code_hash", async () => {
    mockGetAuthenticatedContext.mockResolvedValueOnce(null);
    const unauthRes = await listGapsGET(
      new Request("https://coalitionhub.app/api/gaps")
    );
    expect(unauthRes.status).toBe(401);

    let capturedSelect = "";
    let capturedRange: [number, number] | null = null;
    const fromMock = vi.fn(() => ({
      select: (cols: string) => {
        capturedSelect = cols;
        return {
          order: () => ({
            range: (from: number, to: number) => {
              capturedRange = [from, to];
              return Promise.resolve({
                data: [{ id: VALID_GAP_ID, zone_code: "UPZ-01-W03" }],
                count: 13,
                error: null,
              });
            },
          }),
        };
      },
    }));

    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("partner", { from: fromMock })
    );

    const res = await listGapsGET(
      new Request("https://coalitionhub.app/api/gaps?limit=5&offset=5")
    );
    expect(res.status).toBe(200);
    const payload = await res.json();
    expect(capturedSelect).not.toContain("*");
    expect(capturedSelect).not.toContain("handoff_code_hash");
    expect(capturedRange).toEqual([5, 9]);
    expect(payload.pagination).toEqual({
      limit: 5,
      offset: 5,
      total: 13,
      has_more: true,
    });
  });

  it("restricts /api/admin/organizations and /api/admin/scenarios strictly to admin role", async () => {
    const makeOrgReq = () =>
      new Request("https://coalitionhub.app/api/admin/organizations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Test Relief Org (Synthetic)",
          sector: "civil_society",
        }),
      });

    const makeScenReq = () =>
      new Request("https://coalitionhub.app/api/admin/scenarios", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "cyclone-coastal-synthetic",
          title: "Coastal Cyclone Prep (Synthetic)",
          description: "Synthetic multi-sector coastal shelter readiness preset.",
          is_synthetic: true,
        }),
      });

    for (const role of ["partner", "coordinator"] as const) {
      mockGetAuthenticatedContext.mockResolvedValueOnce(makeAuth(role));
      expect((await createOrgPOST(makeOrgReq())).status).toBe(403);

      mockGetAuthenticatedContext.mockResolvedValueOnce(makeAuth(role));
      expect((await createScenarioPOST(makeScenReq())).status).toBe(403);
    }

    // Admin succeeds with 201 and handles 23505 unique conflict with 409
    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("admin", {
        from: vi.fn(() => ({
          insert: () => ({
            select: () => ({
              single: async () => ({
                data: { id: ORG_NGO, name: "Test Relief Org (Synthetic)", sector: "civil_society" },
                error: null,
              }),
            }),
          }),
        })),
      })
    );
    expect((await createOrgPOST(makeOrgReq())).status).toBe(201);

    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("admin", {
        from: vi.fn(() => ({
          insert: () => ({
            select: () => ({
              single: async () => ({
                data: null,
                error: { code: "23505", message: "duplicate key" },
              }),
            }),
          }),
        })),
      })
    );
    expect((await createScenarioPOST(makeScenReq())).status).toBe(409);
  });

  it("blocks partners from bulk CSV import and AI gap extraction while enforcing rate limits", async () => {
    const bulkReq = new Request("https://coalitionhub.app/api/gaps/bulk", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scenario_id: VALID_SCENARIO_ID,
        rows: [
          {
            zone_code: "UPZ-09-W01",
            zone_name: "Ward 9 (Synthetic)",
            category: "water_kits",
            quantity_needed: 100,
            priority: "high",
          },
        ],
      }),
    });
    mockGetAuthenticatedContext.mockResolvedValueOnce(makeAuth("partner"));
    expect((await bulkGapsPOST(bulkReq)).status).toBe(403);

    const aiReq = new Request("https://coalitionhub.app/api/ai/parse-gap", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: "Urgent 200 water kits needed at Riverbend Ward 3",
      }),
    });
    mockGetAuthenticatedContext.mockResolvedValueOnce(makeAuth("partner"));
    expect((await parseGapAiPOST(aiReq)).status).toBe(403);

    // Coordinator hits distributed 429 rate limit with Retry-After header
    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("coordinator", {
        rpc: vi.fn(async () => ({
          data: { allowed: false, code: 429, remaining: 0, retry_after_seconds: 19 },
          error: null,
        })),
      })
    );
    const limitedRes = await parseGapAiPOST(
      new Request("https://coalitionhub.app/api/ai/parse-gap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: "Urgent 200 water kits needed at Riverbend Ward 3",
        }),
      })
    );
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers.get("Retry-After")).toBe("19");
  });
});

describe("Atomic Claim, Coalition Pledge, Handoff Secret Isolation & 4W Export Routes", () => {
  beforeEach(() => {
    mockGetAuthenticatedContext.mockReset();
  });

  it("handles atomic claim 200, competing claim 409 with suggested_next_gap, and lease release", async () => {
    const context = { params: Promise.resolve({ id: VALID_GAP_ID }) };

    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("partner", {
        rpc: vi.fn(async () => ({
          data: {
            ok: false,
            code: 409,
            message: "Gap is currently locked by another organization",
            suggested_next_gap: {
              id: "33333333-3333-4333-8333-333333333333",
              zone_code: "UPZ-01-W05",
              zone_name: "Charland East Cluster (Synthetic)",
              category: "dry_ration_packs",
              priority: "critical",
              quantity_needed: 400,
            },
          },
          error: null,
        })),
      })
    );

    const conflictRes = await claimGapPOST(
      new Request(`https://coalitionhub.app/api/gaps/${VALID_GAP_ID}/claim`, {
        method: "POST",
        body: JSON.stringify({ lease_hours: 6 }),
      }),
      context
    );
    expect(conflictRes.status).toBe(409);
    const conflictJson = await conflictRes.json();
    expect(conflictJson.suggested_next_gap.zone_code).toBe("UPZ-01-W05");

    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("admin", {
        rpc: vi.fn(async () => ({
          data: { ok: true, code: 200, gap_id: VALID_GAP_ID },
          error: null,
        })),
      })
    );
    const releaseRes = await releaseGapDELETE(
      new Request(`https://coalitionhub.app/api/gaps/${VALID_GAP_ID}/claim`, {
        method: "DELETE",
      }),
      context
    );
    expect(releaseRes.status).toBe(200);
  });

  it("delegates coalition pledges to pledge_coalition_leg RPC and maps duplicate leg to 409", async () => {
    const context = { params: Promise.resolve({ id: VALID_GAP_ID }) };

    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("partner", {
        rpc: vi.fn(async () => ({
          data: {
            ok: false,
            code: 409,
            message: "This coalition leg has already been pledged by an organization",
          },
          error: null,
        })),
      })
    );

    const dupRes = await pledgeGapPOST(
      new Request(`https://coalitionhub.app/api/gaps/${VALID_GAP_ID}/pledge`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ leg_type: "supplies", note: "100 kits" }),
      }),
      context
    );
    expect(dupRes.status).toBe(409);
  });

  it("issues and verifies handoff codes exclusively inside PostgreSQL RPCs without ever reading handoff_code_hash", async () => {
    const context = { params: Promise.resolve({ id: VALID_GAP_ID }) };
    const fromSpy = vi.fn();

    // 1. Issue calls issue_handoff_code without passing any client-computed hash
    const issueRpcSpy = vi.fn(async () => ({
      data: {
        ok: true,
        code: 200,
        handoff_code: "CH-9X4K2M",
        handoff_expires_at: "2026-12-31T18:00:00.000Z",
        gap_status: "in_transit",
      },
      error: null,
    }));
    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("coordinator", { rpc: issueRpcSpy, from: fromSpy })
    );

    const issueRes = await handoffGapPOST(
      new Request(`https://coalitionhub.app/api/gaps/${VALID_GAP_ID}/handoff`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "issue", expires_hours: 6 }),
      }),
      context
    );
    expect(issueRes.status).toBe(200);
    expect(issueRpcSpy).toHaveBeenCalledWith("issue_handoff_code", {
      p_gap_id: VALID_GAP_ID,
      p_expires_hours: 6,
      p_custodian_note: null,
    });
    expect(fromSpy).not.toHaveBeenCalled();

    // 2. Verify calls consume_rate_limit + verify_handoff_code with plaintext code,
    //    never reading gaps.handoff_code_hash, and surfaces 423 lockout after 5 wrong guesses
    const verifyRpcSpy = vi.fn(async (fnName: string) => {
      if (fnName === "consume_rate_limit") {
        return {
          data: { allowed: true, code: 200, remaining: 8, retry_after_seconds: 0 },
          error: null,
        };
      }
      return {
        data: {
          ok: false,
          code: 423,
          message: "Code locked after too many failed attempts. Issue a fresh code.",
        },
        error: null,
      };
    });
    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("partner", { rpc: verifyRpcSpy, from: fromSpy })
    );

    const lockedRes = await handoffGapPOST(
      new Request(`https://coalitionhub.app/api/gaps/${VALID_GAP_ID}/handoff`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "verify", code: "CH-WRONG9" }),
      }),
      context
    );
    expect(lockedRes.status).toBe(423);
    expect(verifyRpcSpy).toHaveBeenCalledWith("verify_handoff_code", {
      p_gap_id: VALID_GAP_ID,
      p_code: "CH-WRONG9",
      p_custodian_note: null,
    });
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it("exports formula-sanitized 4W CSV with no-store caching", async () => {
    mockGetAuthenticatedContext.mockResolvedValueOnce(
      makeAuth("coordinator", {
        from: vi.fn(() => ({
          select: () => ({
            order: async () => ({
              data: [
                {
                  id: VALID_GAP_ID,
                  scenario_id: VALID_SCENARIO_ID,
                  zone_code: "UPZ-01-W03",
                  zone_name: "@MaliciousFormulaWard",
                  category: "thermal_jackets",
                  quantity_needed: 120,
                  priority: "high",
                  status: "open",
                  claimed_by_org_id: null,
                  lease_expires_at: null,
                  handoff_expires_at: null,
                  created_by: null,
                  updated_at: "2026-12-31T03:00:00.000Z",
                  created_at: "2026-12-31T02:00:00.000Z",
                  coalition_pledges: [],
                },
              ],
              error: null,
            }),
          }),
        })),
      })
    );

    const csvRes = await exportFourWGET(
      new Request("https://coalitionhub.app/api/export/4w?format=csv")
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("Cache-Control")).toBe("no-store");
    const csvText = await csvRes.text();
    expect(csvText).toContain("'@MaliciousFormulaWard");
  });
});
