import { NextResponse } from "next/server";
import { z } from "zod";
import { PLEDGE_WITH_ORG_SELECT } from "@/lib/supabase/queries";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid();

const pledgeSchema = z.object({
  leg_type: z.enum(["funding_transport", "supplies", "last_mile_delivery"]),
  note: z.string().trim().max(280).optional().default(""),
});

interface PledgeRpcResult {
  ok: boolean;
  code: number;
  message?: string;
  pledge_id?: string;
  gap_status?: string;
  total_legs_filled?: number;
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

  const { data, error } = await auth.supabase.rpc("pledge_coalition_leg", {
    p_gap_id: gapId,
    p_leg_type: parsed.data.leg_type,
    p_note: parsed.data.note || null,
  });

  if (error) {
    console.error("[api/gaps/pledge] RPC error:", error.message);
    return NextResponse.json(
      { error: "Failed to record coalition pledge." },
      { status: 500 }
    );
  }

  const result = data as PledgeRpcResult;
  if (!result?.ok) {
    const status =
      result?.code === 400 ||
      result?.code === 401 ||
      result?.code === 403 ||
      result?.code === 404 ||
      result?.code === 409
        ? result.code
        : 400;
    return NextResponse.json(
      { error: result?.message ?? "Could not record coalition pledge." },
      { status }
    );
  }

  let pledge = null;
  if (result.pledge_id) {
    const { data: pledgeRow } = await auth.supabase
      .from("coalition_pledges")
      .select(PLEDGE_WITH_ORG_SELECT)
      .eq("id", result.pledge_id)
      .maybeSingle();
    pledge = pledgeRow ?? null;
  }

  return NextResponse.json(
    {
      ok: true,
      pledge,
      gap_status: result.gap_status,
      total_legs_filled: result.total_legs_filled,
    },
    { status: 201 }
  );
}
