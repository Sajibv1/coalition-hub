import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const createGapSchema = z.object({
  scenario_id: z.string().uuid(),
  zone_code: z.string().trim().min(2).max(32),
  zone_name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(64),
  quantity_needed: z.coerce.number().int().min(1).max(1_000_000),
  priority: z.enum(["critical", "high", "medium"]).default("high"),
});

export async function GET(request: Request) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const scenarioSlug = searchParams.get("scenario");

  let scenarioIdFilter: string | null = null;
  if (scenarioSlug) {
    const { data: scenario } = await auth.supabase
      .from("scenarios")
      .select("id")
      .eq("slug", scenarioSlug)
      .maybeSingle();
    if (!scenario) {
      return NextResponse.json({ gaps: [] }, { status: 200 });
    }
    scenarioIdFilter = scenario.id;
  }

  let query = auth.supabase
    .from("gaps")
    .select(
      `
      *,
      scenario:scenarios(id, slug, title, is_synthetic),
      claimed_by_org:organizations!gaps_claimed_by_org_id_fkey(id, name, sector),
      coalition_pledges(
        id, gap_id, org_id, user_id, leg_type, note, status, created_at,
        organization:organizations(id, name, sector)
      )
      `
    )
    .order("created_at", { ascending: true });

  if (scenarioIdFilter) {
    query = query.eq("scenario_id", scenarioIdFilter);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load gaps", details: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ gaps: data ?? [] }, { status: 200 });
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasRole(auth.profile, ["admin", "coordinator"])) {
    return NextResponse.json(
      { error: "Only coordinators and admins can create regional gaps." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createGapSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const normalizedCategory = parsed.data.category
    .toLowerCase()
    .replace(/\s+/g, "_");

  const { data: gap, error: insertError } = await auth.supabase
    .from("gaps")
    .insert({
      scenario_id: parsed.data.scenario_id,
      zone_code: parsed.data.zone_code.toUpperCase(),
      zone_name: parsed.data.zone_name,
      category: normalizedCategory,
      quantity_needed: parsed.data.quantity_needed,
      priority: parsed.data.priority,
      status: "open",
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (insertError || !gap) {
    return NextResponse.json(
      { error: "Could not create gap", details: insertError?.message },
      { status: 400 }
    );
  }

  await auth.supabase.from("handoff_logs").insert({
    gap_id: gap.id,
    actor_id: auth.userId,
    actor_org_id: auth.profile.org_id,
    event_type: "gap_created",
    metadata: {
      zone_code: gap.zone_code,
      category: gap.category,
      quantity_needed: gap.quantity_needed,
      priority: gap.priority,
    },
  });

  return NextResponse.json({ ok: true, gap }, { status: 201 });
}
