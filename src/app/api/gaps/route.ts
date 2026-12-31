import { NextResponse } from "next/server";
import { z } from "zod";
import { GAP_CATEGORIES } from "@/lib/domain/categories";
import {
  DEFAULT_GAP_PAGE_SIZE,
  GAP_COLUMNS,
  GAP_WITH_RELATIONS_SELECT,
  MAX_GAP_PAGE_SIZE,
} from "@/lib/supabase/queries";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const createGapSchema = z.object({
  scenario_id: z.string().uuid(),
  zone_code: z.string().trim().min(2).max(32),
  zone_name: z.string().trim().min(2).max(120),
  category: z.preprocess(
    (val) =>
      typeof val === "string"
        ? val.trim().toLowerCase().replace(/[\s-]+/g, "_")
        : val,
    z.enum(GAP_CATEGORIES)
  ),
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
  const statusFilter = searchParams.get("status");
  const rawLimit = Number.parseInt(searchParams.get("limit") ?? "", 10);
  const rawOffset = Number.parseInt(searchParams.get("offset") ?? "", 10);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(rawLimit, MAX_GAP_PAGE_SIZE))
    : DEFAULT_GAP_PAGE_SIZE;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

  let scenarioIdFilter: string | null = null;
  if (scenarioSlug) {
    const { data: scenario } = await auth.supabase
      .from("scenarios")
      .select("id")
      .eq("slug", scenarioSlug)
      .maybeSingle();
    if (!scenario) {
      return NextResponse.json(
        {
          gaps: [],
          pagination: { limit, offset, total: 0, has_more: false },
        },
        { status: 200 }
      );
    }
    scenarioIdFilter = scenario.id;
  }

  let query = auth.supabase
    .from("gaps")
    .select(GAP_WITH_RELATIONS_SELECT, { count: "exact" })
    .order("created_at", { ascending: true })
    .range(offset, offset + limit - 1);

  if (scenarioIdFilter) {
    query = query.eq("scenario_id", scenarioIdFilter);
  }
  if (
    statusFilter &&
    [
      "open",
      "partially_committed",
      "coalition_ready",
      "in_transit",
      "verified",
    ].includes(statusFilter)
  ) {
    query = query.eq("status", statusFilter);
  }

  const { data, count, error } = await query;
  if (error) {
    console.error("[api/gaps:GET] query error:", error.message);
    return NextResponse.json(
      { error: "Failed to load gaps." },
      { status: 500 }
    );
  }

  const gaps = data ?? [];
  const total = typeof count === "number" ? count : gaps.length;

  return NextResponse.json(
    {
      gaps,
      pagination: {
        limit,
        offset,
        total,
        has_more: offset + gaps.length < total,
      },
    },
    { status: 200 }
  );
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

  const { data: gap, error: insertError } = await auth.supabase
    .from("gaps")
    .insert({
      scenario_id: parsed.data.scenario_id,
      zone_code: parsed.data.zone_code.toUpperCase(),
      zone_name: parsed.data.zone_name,
      category: parsed.data.category,
      quantity_needed: parsed.data.quantity_needed,
      priority: parsed.data.priority,
      status: "open",
      created_by: auth.userId,
    })
    .select(GAP_COLUMNS)
    .single();

  if (insertError || !gap) {
    console.error("[api/gaps:POST] insert error:", insertError?.message);
    return NextResponse.json(
      { error: "Could not create regional gap." },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, gap }, { status: 201 });
}
