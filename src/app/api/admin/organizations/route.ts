import { NextResponse } from "next/server";
import { z } from "zod";
import { ORGANIZATION_COLUMNS } from "@/lib/supabase/queries";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const createOrgSchema = z.object({
  name: z.string().trim().min(2).max(120),
  sector: z.enum(["public", "private", "civil_society"]),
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

  const parsed = createOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from("organizations")
    .insert(parsed.data)
    .select(ORGANIZATION_COLUMNS)
    .single();

  if (error) {
    console.error("[api/admin/organizations] insert error:", error.message);
    const status = error.code === "23505" ? 409 : 400;
    return NextResponse.json(
      {
        error:
          error.code === "23505"
            ? "Organization already exists"
            : "Could not create organization.",
      },
      { status }
    );
  }

  return NextResponse.json({ ok: true, organization: data }, { status: 201 });
}
