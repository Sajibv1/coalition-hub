import { NextResponse } from "next/server";
import { z } from "zod";
import { SCENARIO_COLUMNS } from "@/lib/supabase/queries";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const createScenarioSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug must use lowercase letters, digits, and hyphens")
    .min(3)
    .max(64),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(400),
  is_synthetic: z.boolean().default(true),
});

export async function POST(request: Request) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hasRole(auth.profile, ["admin"])) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createScenarioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("scenarios")
    .insert(parsed.data)
    .select(SCENARIO_COLUMNS)
    .single();

  if (error) {
    console.error("[api/admin/scenarios] insert error:", error.message);
    const status = error.code === "23505" ? 409 : 400;
    return NextResponse.json(
      {
        error:
          error.code === "23505"
            ? "Scenario slug already exists"
            : "Could not create scenario.",
      },
      { status }
    );
  }

  return NextResponse.json({ ok: true, scenario: data }, { status: 201 });
}
