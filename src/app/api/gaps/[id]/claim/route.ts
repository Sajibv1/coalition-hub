import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid();

const claimBodySchema = z.object({
  lease_hours: z.coerce.number().int().min(1).max(48).default(6),
});

const releaseBodySchema = z.object({
  reason: z.string().trim().max(200).optional(),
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

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasRole(auth.profile, ["admin", "coordinator", "partner"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!auth.profile.org_id) {
    return NextResponse.json(
      { error: "Your profile is not linked to an organization." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid gap ID" }, { status: 400 });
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

  const parsed = claimBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase.rpc("claim_gap_lease", {
    p_gap_id: id,
    p_org_id: auth.profile.org_id,
    p_actor_id: auth.userId,
    p_lease_hours: parsed.data.lease_hours,
  });

  if (error) {
    console.error("[api/gaps/claim:POST] RPC error:", error.message);
    return NextResponse.json(
      { error: "Failed to execute claim lease." },
      { status: 500 }
    );
  }

  const result = data as ClaimRpcResult;
  const statusCode =
    result.code === 200 ||
    result.code === 403 ||
    result.code === 404 ||
    result.code === 409
      ? result.code
      : result.ok
        ? 200
        : 409;

  return NextResponse.json(result, { status: statusCode });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid gap ID" }, { status: 400 });
  }

  let rawBody: unknown = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      rawBody = JSON.parse(text);
    }
  } catch {
    rawBody = {};
  }

  const parsed = releaseBodySchema.safeParse(rawBody);
  const reason = parsed.success ? parsed.data.reason ?? "manual_release" : "manual_release";

  const { data, error } = await auth.supabase.rpc("release_gap_lease", {
    p_gap_id: id,
    p_actor_id: auth.userId,
    p_reason: reason,
  });

  if (error) {
    console.error("[api/gaps/claim:DELETE] RPC error:", error.message);
    return NextResponse.json(
      { error: "Failed to release lease." },
      { status: 500 }
    );
  }

  const result = data as { ok: boolean; code: number; message?: string };
  return NextResponse.json(result, { status: result.code || 200 });
}
