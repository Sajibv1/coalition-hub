import { NextResponse } from "next/server";
import {
  buildFourWCsv,
  buildFourWJson,
  buildFourWRows,
} from "@/lib/domain/export-4w";
import type { GapWithRelations } from "@/lib/domain/types";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") ?? "csv").toLowerCase();
  const scenarioSlug = searchParams.get("scenario") || undefined;

  if (format !== "csv" && format !== "json") {
    return NextResponse.json(
      { error: "Unsupported format. Use format=csv or format=json." },
      { status: 400 }
    );
  }

  let scenarioIdFilter: string | null = null;
  if (scenarioSlug) {
    const { data: scenario } = await auth.supabase
      .from("scenarios")
      .select("id")
      .eq("slug", scenarioSlug)
      .maybeSingle();

    if (!scenario) {
      return NextResponse.json(
        { error: `Scenario '${scenarioSlug}' not found.` },
        { status: 404 }
      );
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
    .order("zone_code", { ascending: true });

  if (scenarioIdFilter) {
    query = query.eq("scenario_id", scenarioIdFilter);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to build 4W export", details: error.message },
      { status: 500 }
    );
  }

  const rows = buildFourWRows((data ?? []) as unknown as GapWithRelations[]);
  const exportedAt = new Date().toISOString();
  const safeSlug = (scenarioSlug ?? "all-scenarios").replace(/[^a-z0-9-_]/gi, "");

  if (format === "json") {
    const payload = buildFourWJson(rows, {
      scenarioSlug,
      exportedAt,
    });
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="coalitionhub-4w-${safeSlug}.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const csv = buildFourWCsv(rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="coalitionhub-4w-${safeSlug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
