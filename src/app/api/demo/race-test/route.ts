import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { DEMO_ACCOUNTS } from "@/lib/demo-credentials";
import { isLeaseActive } from "@/lib/domain/lease";
import { enforceDistributedRateLimit } from "@/lib/security/rate-limit";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const raceRequestSchema = z.object({
  gap_id: z.string().uuid().optional(),
  auto_release: z.boolean().default(true),
  lease_hours: z.coerce.number().int().min(1).max(24).default(6),
});

interface ClaimRpcResult {
  ok: boolean;
  code: number;
  message?: string;
  gap_id?: string;
  lease_expires_at?: string;
  claimed_by_org_id?: string;
  suggested_next_gap?: {
    id: string;
    zone_code: string;
    zone_name: string;
    category: string;
    priority: string;
    quantity_needed: number;
  } | null;
}

interface RacerClient {
  label: string;
  orgName: string;
  sector: string;
  email: string;
  userId: string;
  orgId: string;
  supabase: SupabaseClient;
}

async function authenticateDemoRacer(email: string, password: string, label: string, sector: string): Promise<RacerClient> {
  const { url, publishableKey } = getSupabasePublicEnv();
  const client = createClient(url, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: signInData, error: signInError } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError || !signInData.user) {
    throw new Error(`Could not sign in synthetic demo racer (${email}): ${signInError?.message ?? "unknown error"}`);
  }

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("id, org_id, organization:organizations(id, name)")
    .eq("id", signInData.user.id)
    .single();

  if (profileError || !profile?.org_id) {
    throw new Error(`Demo racer ${email} has no organization linked.`);
  }

  const org = Array.isArray(profile.organization)
    ? profile.organization[0]
    : profile.organization;

  return {
    label,
    orgName: (org as { name?: string } | null)?.name ?? label,
    sector,
    email,
    userId: signInData.user.id,
    orgId: profile.org_id,
    supabase: client,
  };
}

/**
 * Live Concurrency Race Endpoint (Synthetic Demo Only)
 * Authenticates two independent synthetic partner accounts (NGO + Corporate CSR)
 * and executes two real simultaneous PostgreSQL `claim_gap_lease` RPCs (SELECT ... FOR UPDATE)
 * so evaluators can witness atomic 200 vs 409 serialization directly in the UI.
 */
export async function POST(request: Request) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasRole(auth.profile, ["admin", "coordinator", "partner"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rate = await enforceDistributedRateLimit(
    auth.supabase,
    "demo-race",
    `demo-race:${auth.userId}`,
    6,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Race simulator rate limit reached. Try again in ${rate.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let rawBody: unknown = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      rawBody = JSON.parse(text);
    }
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = raceRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { gap_id } = parsed.data;
  const isStaff = hasRole(auth.profile, ["admin", "coordinator"]);
  // Partners can observe the live race, but auto-release is forced so they cannot lock gaps under another org
  const auto_release = isStaff ? parsed.data.auto_release : true;
  const lease_hours = isStaff
    ? parsed.data.lease_hours
    : Math.min(parsed.data.lease_hours, 6);
  const now = new Date();

  // Resolve target synthetic gap
  let targetGap: {
    id: string;
    zone_code: string;
    zone_name: string;
    category: string;
    status: string;
    claimed_by_org_id: string | null;
    lease_expires_at: string | null;
    scenario?: { id: string; title: string; is_synthetic: boolean } | null;
  } | null = null;

  if (gap_id) {
    const { data, error } = await auth.supabase
      .from("gaps")
      .select(
        "id, zone_code, zone_name, category, status, claimed_by_org_id, lease_expires_at, scenario:scenarios(id, title, is_synthetic)"
      )
      .eq("id", gap_id)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Target gap not found." }, { status: 404 });
    }

    const scenarioObj = Array.isArray(data.scenario) ? data.scenario[0] : data.scenario;
    targetGap = { ...data, scenario: scenarioObj ?? null };
  } else {
    const { data, error } = await auth.supabase
      .from("gaps")
      .select(
        "id, zone_code, zone_name, category, status, claimed_by_org_id, lease_expires_at, scenario:scenarios(id, title, is_synthetic)"
      )
      .not("status", "in", '("verified","in_transit")')
      .order("created_at", { ascending: true });

    if (error || !data) {
      return NextResponse.json({ error: "Could not load gaps." }, { status: 500 });
    }

    for (const row of data) {
      const scenarioObj = Array.isArray(row.scenario) ? row.scenario[0] : row.scenario;
      const isSynth = scenarioObj?.is_synthetic === true;
      const locked = Boolean(row.claimed_by_org_id) && isLeaseActive(row.lease_expires_at, now);
      if (isSynth && !locked) {
        targetGap = { ...row, scenario: scenarioObj ?? null };
        break;
      }
    }
  }

  if (!targetGap) {
    return NextResponse.json(
      {
        error:
          "No claimable open synthetic gap available right now. Release an active lease or log a new gap first.",
      },
      { status: 409 }
    );
  }

  if (!targetGap.scenario?.is_synthetic) {
    return NextResponse.json(
      { error: "Race simulation is restricted to synthetic demonstration scenarios." },
      { status: 403 }
    );
  }

  if (targetGap.status === "verified" || targetGap.status === "in_transit") {
    return NextResponse.json(
      { error: "Target gap is already in transit or verified. Choose an open or expired gap." },
      { status: 409 }
    );
  }

  if (targetGap.claimed_by_org_id && isLeaseActive(targetGap.lease_expires_at, now)) {
    return NextResponse.json(
      {
        error:
          "Target gap already has an active lease. Release the lease first or pick an unclaimed/expired gap.",
      },
      { status: 409 }
    );
  }

  const ngoDemo = DEMO_ACCOUNTS.find((a) => a.email === "ngo@coalitionhub.demo");
  const corpDemo = DEMO_ACCOUNTS.find((a) => a.email === "corporate@coalitionhub.demo");

  if (!ngoDemo || !corpDemo) {
    return NextResponse.json(
      { error: "Synthetic demo partner accounts are not configured." },
      { status: 500 }
    );
  }

  let ngoRacer: RacerClient;
  let corpRacer: RacerClient;

  try {
    [ngoRacer, corpRacer] = await Promise.all([
      authenticateDemoRacer(ngoDemo.email, ngoDemo.password, ngoDemo.label, ngoDemo.sector),
      authenticateDemoRacer(corpDemo.email, corpDemo.password, corpDemo.label, corpDemo.sector),
    ]);
  } catch (err) {
    console.error("[api/demo/race-test] racer auth error:", err);
    return NextResponse.json(
      { error: "Failed to initialize synthetic demo racers." },
      { status: 500 }
    );
  }

  const raceStartedAt = new Date().toISOString();

  // Fire BOTH real claim_gap_lease RPCs simultaneously to trigger PostgreSQL FOR UPDATE lock contention
  const runClaim = async (racer: RacerClient) => {
    const t0 = performance.now();
    const { data, error } = await racer.supabase.rpc("claim_gap_lease", {
      p_gap_id: targetGap.id,
      p_org_id: racer.orgId,
      p_actor_id: racer.userId,
      p_lease_hours: lease_hours,
    });
    const latencyMs = Math.round(performance.now() - t0);

    if (error) {
      console.error("[api/demo/race-test] claim RPC error:", error.message);
      return {
        label: racer.label,
        org_name: racer.orgName,
        sector: racer.sector,
        http_status: 500,
        ok: false,
        latency_ms: latencyMs,
        message: "Claim RPC failed unexpectedly.",
        lease_expires_at: null as string | null,
        suggested_next_gap: null as ClaimRpcResult["suggested_next_gap"],
        racer,
      };
    }

    const result = data as ClaimRpcResult;
    const status =
      result.code === 200 || result.code === 409 || result.code === 403 || result.code === 404
        ? result.code
        : result.ok
          ? 200
          : 409;

    return {
      label: racer.label,
      org_name: racer.orgName,
      sector: racer.sector,
      http_status: status,
      ok: Boolean(result.ok),
      latency_ms: latencyMs,
      message: result.message ?? (status === 200 ? "Lease granted atomically" : "Conflict"),
      lease_expires_at: result.lease_expires_at ?? null,
      suggested_next_gap: result.suggested_next_gap ?? null,
      racer,
    };
  };

  const [firstResult, secondResult] = await Promise.all([
    runClaim(ngoRacer),
    runClaim(corpRacer),
  ]);

  const outcomes = [firstResult, secondResult];
  const winner = outcomes.find((r) => r.http_status === 200) ?? null;
  const loser = outcomes.find((r) => r.http_status === 409) ?? null;
  const serializedCorrectly = Boolean(winner && loser);

  let autoReleased = false;
  if (auto_release && winner) {
    const { error: releaseErr } = await winner.racer.supabase.rpc("release_gap_lease", {
      p_gap_id: targetGap.id,
      p_actor_id: winner.racer.userId,
      p_reason: "demo_race_cleanup",
    });
    autoReleased = !releaseErr;
  }

  return NextResponse.json(
    {
      ok: true,
      synthetic_demo: true,
      executed_at: raceStartedAt,
      serialized_correctly: serializedCorrectly,
      auto_released: autoReleased,
      target_gap: {
        id: targetGap.id,
        zone_code: targetGap.zone_code,
        zone_name: targetGap.zone_name,
        category: targetGap.category,
        scenario_title: targetGap.scenario?.title ?? "",
      },
      participants: outcomes.map((o) => ({
        label: o.label,
        org_name: o.org_name,
        sector: o.sector,
        http_status: o.http_status,
        ok: o.ok,
        latency_ms: o.latency_ms,
        message: o.message,
        lease_expires_at: o.lease_expires_at,
        suggested_next_gap: o.suggested_next_gap,
      })),
    },
    { status: 200 }
  );
}
