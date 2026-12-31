#!/usr/bin/env node
/**
 * CoalitionHub Repeatable Concurrency Test (tests/claim-race.mjs)
 *
 * Fires two simultaneous POST /api/gaps/[id]/claim requests from two distinct
 * partner organizations (NGO Partner vs Corporate CSR Partner) targeting the
 * exact same open gap.
 *
 * Expected outcome:
 *   - Exactly ONE request succeeds with HTTP 200 (lease granted)
 *   - Exactly ONE request fails cleanly with HTTP 409 Conflict + suggested_next_gap
 *   - Lease is released at the end so the test is cleanly repeatable
 *
 * Usage:
 *   node --env-file=.env.local tests/claim-race.mjs
 *   TEST_BASE_URL=https://coalition-hub.vercel.app node --env-file=.env.local tests/claim-race.mjs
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

async function signIn(email, password) {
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
  return data.session.access_token;
}

async function main() {
  console.log(`Target server: ${BASE_URL}`);

  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200, "/api/health must return 200 OK");
  console.log("Health check passed (200 OK).");

  const [ngoToken, corpToken, adminToken] = await Promise.all([
    signIn("ngo@coalitionhub.demo", "Spark2026!Partner"),
    signIn("corporate@coalitionhub.demo", "Spark2026!Corp"),
    signIn("admin@coalitionhub.demo", "Spark2026!Admin"),
  ]);

  // Fetch gaps and find an unclaimed open gap
  const listRes = await fetch(`${BASE_URL}/api/gaps`, {
    headers: { Authorization: `Bearer ${ngoToken}` },
  });
  assert.equal(listRes.status, 200, "GET /api/gaps must return 200");
  const { gaps } = await listRes.json();

  const targetGap = gaps.find(
    (g) => g.status === "open" && !g.claimed_by_org_id
  );
  assert.ok(
    targetGap,
    "No unclaimed open gap found. Re-run scripts/seed.mjs or release an existing lease."
  );

  console.log(
    `Firing 2 simultaneous atomic claims on ${targetGap.zone_code} (${targetGap.id})...`
  );

  const claimRequest = (label, token) =>
    fetch(`${BASE_URL}/api/gaps/${targetGap.id}/claim`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ lease_hours: 6 }),
    }).then(async (res) => ({
      label,
      status: res.status,
      body: await res.json(),
    }));

  const results = await Promise.all([
    claimRequest("NGO Partner", ngoToken),
    claimRequest("Corporate CSR Partner", corpToken),
  ]);

  for (const r of results) {
    console.log(`  [${r.label}] -> HTTP ${r.status}`, JSON.stringify(r.body));
  }

  const statuses = results.map((r) => r.status).sort((a, b) => a - b);
  assert.deepEqual(
    statuses,
    [200, 409],
    `Expected exactly one 200 and one 409 Conflict, got ${JSON.stringify(statuses)}`
  );

  const conflictResult = results.find((r) => r.status === 409);
  assert.equal(conflictResult.body.ok, false);
  assert.ok(
    conflictResult.body.lease_expires_at,
    "409 response should include active lease_expires_at"
  );

  console.log(
    "Concurrency assertion PASSED: 1 winner (200) and 1 clean conflict (409)."
  );

  // Clean up lease so test stays repeatable
  const releaseRes = await fetch(`${BASE_URL}/api/gaps/${targetGap.id}/claim`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ reason: "claim_race_test_cleanup" }),
  });
  assert.equal(releaseRes.status, 200, "Cleanup lease release failed");
  console.log("Cleanup complete: test lease released.");
}

main().catch((err) => {
  console.error("Concurrency race test FAILED:", err);
  process.exit(1);
});
