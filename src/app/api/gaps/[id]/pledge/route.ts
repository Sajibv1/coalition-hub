import { NextResponse } from "next/server";
import { z } from "zod";
import { isLeaseActive } from "@/lib/domain/lease";
import { computeGapStatusFromPledges } from "@/lib/domain/state-machine";
import type { GapStatus, LegType } from "@/lib/domain/types";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid();

const pledgeSchema = z.object({
  leg_type: z.enum(["funding_transport", "supplies", "last_mile_delivery"]),
  note: z.string().trim().max(280).optional().default(""),
});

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
      { error: "Profile must belong to an organization to pledge a coalition leg." },
      { status: 400 }
    );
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

  const parsed = pledgeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data: gap, error: gapError } = await auth.supabase
    .from("gaps")
    .select("id, status, claimed_by_org_id, lease_expires_at")
    .eq("id", gapId)
    .single();

  if (gapError || !gap) {
    return NextResponse.json({ error: "Gap not found" }, { status: 404 });
  }

  if (gap.status === "verified" || gap.status === "in_transit") {
    return NextResponse.json(
      { error: "Cannot pledge new legs after a gap is in transit or verified." },
      { status: 409 }
    );
  }

  const { data: pledge, error: insertError } = await auth.supabase
    .from("coalition_pledges")
    .insert({
      gap_id: gapId,
      org_id: auth.profile.org_id,
      user_id: auth.userId,
      leg_type: parsed.data.leg_type,
      note: parsed.data.note || null,
      status: "pledged",
    })
    .select("*, organization:organizations(id, name, sector)")
    .single();

  if (insertError) {
    // PostgreSQL unique constraint violation (23505) on (gap_id, leg_type)
    if (insertError.code === "23505") {
      return NextResponse.json(
        {
          error:
            "This coalition leg has already been pledged by an organization. Choose an open leg instead.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to record coalition pledge", details: insertError.message },
      { status: 400 }
    );
  }

  const { data: allPledges } = await auth.supabase
    .from("coalition_pledges")
    .select("leg_type")
    .eq("gap_id", gapId);

  const pledgedLegs = (allPledges ?? []).map((p) => p.leg_type as LegType);
  const nextStatus = computeGapStatusFromPledges(
    gap.status as GapStatus,
    pledgedLegs,
    isLeaseActive(gap.lease_expires_at)
  );

  if (nextStatus !== gap.status) {
    await auth.supabase
      .from("gaps")
      .update({ status: nextStatus })
      .eq("id", gapId);
  }

  await auth.supabase.from("handoff_logs").insert({
    gap_id: gapId,
    actor_id: auth.userId,
    actor_org_id: auth.profile.org_id,
    event_type: "pledge_added",
    metadata: {
      leg_type: parsed.data.leg_type,
      note: parsed.data.note || undefined,
      next_status: nextStatus,
      total_legs_filled: pledgedLegs.length,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      pledge,
      gap_status: nextStatus,
      total_legs_filled: pledgedLegs.length,
    },
    { status: 201 }
  );
}
