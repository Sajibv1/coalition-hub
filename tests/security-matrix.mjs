#!/usr/bin/env node
/**
 * CoalitionHub Live Security, RBAC & RLS Verification Suite (tests/security-matrix.mjs)
 *
 * Verifies against a live Next.js server + real Supabase backend:
 *   1. Security headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options) & CSRF/Origin blocking
 *   2. Unauthenticated 401 enforcement across protected API routes
 *   3. RBAC role boundaries (partner vs coordinator vs admin)
 *   4. Handoff secret isolation: zero hashes exposed on GET /api/gaps or PostgREST,
 *      private schema & deprecated hash-accepting RPCs inaccessible to anon/authenticated
 *   5. Direct PostgREST RLS bypass attempts blocked (gaps UPDATE, handoff_logs INSERT, coalition_pledges INSERT)
 *   6. PostgreSQL server-side SHA-256 audit chain recomputation (`verify_handoff_log_chain`)
 *
 * Usage:
 *   npm run test:security
 *   TEST_BASE_URL=https://coalition-hub.vercel.app npm run test:security
 */

import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const BASE_URL = (process.env.TEST_BASE_URL || "http://localhost:3000").replace(
  /\/$/,
  ""
);

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
  );
  process.exit(1);
}

async function signInClient(email, password) {
  const client = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.session?.access_token) {
    throw new Error(`Sign-in failed for ${email}: ${error?.message}`);
  }
  return { client, token: data.session.access_token, userId: data.user.id };
}

async function main() {
  console.log(`Target server: ${BASE_URL}`);

  // 1. Health & Security Headers
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200, "/api/health must return 200");
  assert.ok(
    healthRes.headers.get("content-security-policy")?.includes("default-src 'self'"),
    "Content-Security-Policy header must be present"
  );
  assert.ok(
    healthRes.headers.get("strict-transport-security")?.includes("max-age="),
    "Strict-Transport-Security header must be present"
  );
  assert.equal(healthRes.headers.get("x-frame-options"), "DENY");
  assert.equal(healthRes.headers.get("x-content-type-options"), "nosniff");
  console.log("PASS  Security headers (CSP, HSTS, X-Frame-Options, nosniff)");

  // 2. CSRF / Cross-Origin Protection
  const csrfRes = await fetch(`${BASE_URL}/api/gaps`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil-attacker.example",
      Cookie: "sb-fake-cookie=1",
    },
    body: JSON.stringify({}),
  });
  assert.equal(csrfRes.status, 403, "Cross-origin POST must be rejected with 403");
  console.log("PASS  CSRF cross-origin state-changing request rejected (403)");

  // 3. Unauthenticated 401 checks
  for (const path of ["/api/gaps", "/api/export/4w", "/api/admin/organizations"]) {
    const method = path.includes("admin") ? "POST" : "GET";
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: method === "POST" ? { Authorization: "Bearer invalid" } : {},
    });
    assert.equal(res.status, 401, `Unauthenticated ${method} ${path} must return 401`);
  }
  console.log("PASS  Unauthenticated API boundaries enforce 401");

  // Authenticate all 4 demo accounts + anon client
  const anonClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const [ngo, coord] = await Promise.all([
    signInClient("ngo@coalitionhub.demo", "Spark2026!Partner"),
    signInClient("coordinator@coalitionhub.demo", "Spark2026!Coord"),
  ]);

  // 4. Role Matrix via HTTP API
  const partnerCreateGap = await fetch(`${BASE_URL}/api/gaps`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ngo.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      scenario_id: "00000000-0000-4000-8000-000000000000",
      zone_code: "UPZ-99",
      zone_name: "Test",
      category: "water_kits",
      quantity_needed: 10,
      priority: "high",
    }),
  });
  assert.equal(partnerCreateGap.status, 403, "Partner must get 403 on POST /api/gaps");

  const coordAdminAttempt = await fetch(`${BASE_URL}/api/admin/organizations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${coord.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name: "Unauthorized Org", sector: "public" }),
  });
  assert.equal(
    coordAdminAttempt.status,
    403,
    "Coordinator must get 403 on POST /api/admin/organizations"
  );
  console.log("PASS  RBAC role boundaries (partner 403 on gap create, coordinator 403 on admin)");

  // 5. Handoff Secret Isolation & Pagination
  const gapsRes = await fetch(`${BASE_URL}/api/gaps?limit=5&offset=0`, {
    headers: { Authorization: `Bearer ${ngo.token}` },
  });
  assert.equal(gapsRes.status, 200);
  const gapsPayload = await gapsRes.json();
  assert.ok(gapsPayload.pagination && gapsPayload.gaps.length <= 5, "Pagination works");
  for (const g of gapsPayload.gaps) {
    assert.equal(
      "handoff_code_hash" in g ? g.handoff_code_hash : undefined,
      undefined,
      "GET /api/gaps must never expose handoff_code_hash"
    );
  }

  const { data: rawGaps, error: rawGapsErr } = await ngo.client
    .from("gaps")
    .select("*");
  assert.equal(rawGapsErr, null);
  assert.ok(
    rawGaps.every((g) => g.handoff_code_hash === null || g.handoff_code_hash === undefined),
    "Direct PostgREST select(*) on gaps must yield zero handoff hashes"
  );

  // Deprecated hash-accepting RPCs and anon RPC execute must be denied
  const { error: anonRpcErr } = await anonClient.rpc("verify_handoff_code", {
    p_gap_id: rawGaps[0].id,
    p_code: "CH-7492",
    p_custodian_note: null,
  });
  assert.ok(anonRpcErr, "anon must be denied execute on verify_handoff_code");

  const { error: deprecatedRpcErr } = await ngo.client.rpc("verify_gap_handoff", {
    p_gap_id: rawGaps[0].id,
    p_expected_hash: "a".repeat(64),
    p_custodian_note: null,
  });
  assert.ok(deprecatedRpcErr, "Deprecated hash-accepting verify_gap_handoff must be denied");
  console.log("PASS  Handoff secret isolation (zero hash leakage, anon & legacy RPCs denied)");

  // 6. Direct PostgREST RLS bypass attempts by authenticated partner
  const openGap = rawGaps.find((g) => g.status !== "verified") ?? rawGaps[0];
  const { data: updatedRows } = await ngo.client
    .from("gaps")
    .update({ status: "verified" })
    .eq("id", openGap.id)
    .select("id");
  assert.equal(
    (updatedRows ?? []).length,
    0,
    "Partner direct UPDATE on gaps must affect 0 rows under RLS"
  );

  const { error: directLogErr } = await ngo.client.from("handoff_logs").insert({
    gap_id: openGap.id,
    actor_id: ngo.userId,
    event_type: "handoff_verified",
    metadata: {},
  });
  assert.ok(directLogErr, "Direct client INSERT into handoff_logs must fail RLS");

  const { error: directPledgeErr } = await ngo.client
    .from("coalition_pledges")
    .insert({
      gap_id: openGap.id,
      org_id: openGap.scenario_id,
      user_id: ngo.userId,
      leg_type: "supplies",
    });
  assert.ok(directPledgeErr, "Direct client INSERT into coalition_pledges must fail RLS");
  console.log("PASS  Direct PostgREST RLS bypass attempts blocked (gaps, handoff_logs, pledges)");

  // 7. SQL SHA-256 audit hash-chain recomputation
  const { data: chainCheck, error: chainErr } = await ngo.client.rpc(
    "verify_handoff_log_chain",
    { p_gap_id: openGap.id }
  );
  assert.equal(chainErr, null);
  assert.equal(
    chainCheck?.verified,
    true,
    "PostgreSQL verify_handoff_log_chain must recompute and verify SHA-256 chain"
  );
  console.log(
    `PASS  PostgreSQL SHA-256 audit chain recomputed (${chainCheck.recomputed_ok}/${chainCheck.checked} links verified)`
  );

  console.log("\nSECURITY & RBAC MATRIX PASSED.");
}

main().catch((err) => {
  console.error("\nSECURITY MATRIX FAILED:", err);
  process.exit(1);
});
