import { NextResponse } from "next/server";
import { z } from "zod";
import {
  generateHandoffCode,
  hashHandoffCode,
  verifyHandoffCode,
} from "@/lib/domain/handoff";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid();

const handoffSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("issue"),
    expires_hours: z.coerce.number().int().min(1).max(48).default(6),
    custodian_note: z.string().trim().max(200).optional(),
  }),
  z.object({
    action: z.literal("verify"),
    code: z.string().trim().min(4).max(32),
    custodian_note: z.string().trim().max(200).optional(),
  }),
]);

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

  const { id: gapId } = await context.params;
  if (!uuidSchema.safeParse(gapId).success) {
    return NextResponse.json({ error: "Invalid gap ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = handoffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data: gap, error: gapError } = await auth.supabase
    .from("gaps")
    .select(
      "id, status, claimed_by_org_id, handoff_code_hash, handoff_expires_at"
    )
    .eq("id", gapId)
    .single();

  if (gapError || !gap) {
    return NextResponse.json({ error: "Gap not found" }, { status: 404 });
  }

  if (parsed.data.action === "issue") {
    const canIssue =
      hasRole(auth.profile, ["admin", "coordinator"]) ||
      (auth.profile.org_id && gap.claimed_by_org_id === auth.profile.org_id);

    if (!canIssue) {
      return NextResponse.json(
        {
          error:
            "Only coordinators, admins, or the lease-holding organization can issue a dispatch handoff code.",
        },
        { status: 403 }
      );
    }

    if (gap.status === "verified") {
      return NextResponse.json(
        { error: "Gap is already verified." },
        { status: 409 }
      );
    }

    if (gap.status === "open") {
      return NextResponse.json(
        {
          error:
            "Claim a lease or pledge at least one coalition leg before dispatching a handoff code.",
        },
        { status: 409 }
      );
    }

    const code = generateHandoffCode();
    const codeHash = hashHandoffCode(code);
    const expiresAt = new Date(
      Date.now() + parsed.data.expires_hours * 60 * 60 * 1000
    ).toISOString();

    const { error: updateErr } = await auth.supabase
      .from("gaps")
      .update({
        status: "in_transit",
        handoff_code_hash: codeHash,
        handoff_expires_at: expiresAt,
      })
      .eq("id", gapId);

    if (updateErr) {
      return NextResponse.json(
        { error: "Could not issue handoff code", details: updateErr.message },
        { status: 500 }
      );
    }

    await auth.supabase
      .from("coalition_pledges")
      .update({ status: "dispatched" })
      .eq("gap_id", gapId)
      .eq("status", "pledged");

    await auth.supabase.from("handoff_logs").insert({
      gap_id: gapId,
      actor_id: auth.userId,
      actor_org_id: auth.profile.org_id,
      event_type: "handoff_code_issued",
      metadata: {
        expires_at: expiresAt,
        expires_hours: parsed.data.expires_hours,
        custodian_chain: "Warehouse -> Transporter -> Local Coordinator",
        note: parsed.data.custodian_note || undefined,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        handoff_code: code,
        handoff_expires_at: expiresAt,
        gap_status: "in_transit",
      },
      { status: 200 }
    );
  }

  // action === "verify"
  if (gap.status === "verified") {
    return NextResponse.json(
      { error: "This handoff has already been verified." },
      { status: 409 }
    );
  }

  const check = verifyHandoffCode(
    parsed.data.code,
    gap.handoff_code_hash,
    gap.handoff_expires_at
  );

  if (!check.valid) {
    return NextResponse.json(
      { ok: false, error: check.reason ?? "Invalid verification code." },
      { status: 400 }
    );
  }

  const { error: verifyErr } = await auth.supabase
    .from("gaps")
    .update({
      status: "verified",
      handoff_code_hash: null,
      handoff_expires_at: null,
      lease_expires_at: null,
    })
    .eq("id", gapId);

  if (verifyErr) {
    return NextResponse.json(
      { error: "Failed to verify handoff", details: verifyErr.message },
      { status: 500 }
    );
  }

  await auth.supabase
    .from("coalition_pledges")
    .update({ status: "confirmed" })
    .eq("gap_id", gapId);

  await auth.supabase.from("handoff_logs").insert({
    gap_id: gapId,
    actor_id: auth.userId,
    actor_org_id: auth.profile.org_id,
    event_type: "handoff_verified",
    metadata: {
      verified_by_role: auth.profile.role,
      custodian_chain: "Warehouse -> Transporter -> Local Coordinator",
      note: parsed.data.custodian_note || undefined,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      gap_status: "verified",
      message: "Physical handoff verified and recorded in append-only audit log.",
    },
    { status: 200 }
  );
}
