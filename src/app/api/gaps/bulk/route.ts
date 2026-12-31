import { NextResponse } from "next/server";
import { z } from "zod";
import { bulkGapRowSchema } from "@/lib/domain/import-csv";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const bulkImportSchema = z.object({
  scenario_id: z.string().uuid(),
  rows: z.array(bulkGapRowSchema).min(1).max(50),
  skip_duplicates: z.boolean().default(true),
});

export async function POST(request: Request) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasRole(auth.profile, ["admin", "coordinator"])) {
    return NextResponse.json(
      { error: "Only coordinators and admins can bulk-import regional gaps." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = bulkImportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { scenario_id, rows, skip_duplicates } = parsed.data;

  // Enforce server-side deduplication against existing gaps in the scenario and within the CSV batch
  const { data: existingGaps, error: existingErr } = await auth.supabase
    .from("gaps")
    .select("zone_code")
    .eq("scenario_id", scenario_id);

  if (existingErr) {
    console.error("[api/gaps/bulk] existing lookup error:", existingErr.message);
    return NextResponse.json(
      { error: "Failed to verify existing zone codes for this scenario." },
      { status: 500 }
    );
  }

  const seenCodes = new Set(
    (existingGaps ?? []).map((g) => String(g.zone_code).trim().toUpperCase())
  );
  const duplicateZoneCodes: string[] = [];
  const uniqueRows: typeof rows = [];

  for (const row of rows) {
    const normalizedCode = row.zone_code.trim().toUpperCase();
    if (seenCodes.has(normalizedCode)) {
      duplicateZoneCodes.push(normalizedCode);
      continue;
    }
    seenCodes.add(normalizedCode);
    uniqueRows.push({ ...row, zone_code: normalizedCode });
  }

  if (!skip_duplicates && duplicateZoneCodes.length > 0) {
    return NextResponse.json(
      {
        error: `Duplicate zone codes rejected: ${Array.from(new Set(duplicateZoneCodes)).join(", ")}`,
        duplicate_zone_codes: Array.from(new Set(duplicateZoneCodes)),
      },
      { status: 409 }
    );
  }

  if (uniqueRows.length === 0) {
    return NextResponse.json(
      {
        error: "All submitted zone codes already exist in this scenario.",
        duplicate_zone_codes: Array.from(new Set(duplicateZoneCodes)),
      },
      { status: 409 }
    );
  }

  const insertPayload = uniqueRows.map((row) => ({
    scenario_id,
    zone_code: row.zone_code,
    zone_name: row.zone_name,
    category: row.category,
    quantity_needed: row.quantity_needed,
    priority: row.priority,
    status: "open" as const,
    created_by: auth.userId,
  }));

  const { data: createdGaps, error } = await auth.supabase
    .from("gaps")
    .insert(insertPayload)
    .select("id, zone_code, zone_name, category, quantity_needed, priority");

  if (error || !createdGaps) {
    console.error("[api/gaps/bulk] insert error:", error?.message);
    return NextResponse.json(
      { error: "Failed to import gaps." },
      { status: 500 }
    );
  }

  // Note: `gap_created` audit logs with DB-anchored SHA-256 hash chain are appended
  // automatically by PostgreSQL trigger `trg_gaps_log_created`.
  return NextResponse.json(
    {
      ok: true,
      imported_count: createdGaps.length,
      skipped_duplicates: duplicateZoneCodes.length,
      duplicate_zone_codes: Array.from(new Set(duplicateZoneCodes)),
      gaps: createdGaps,
    },
    { status: 201 }
  );
}
