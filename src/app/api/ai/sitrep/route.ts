import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildScenarioSnapshotForAi,
  callOpenAIStructuredJson,
  sitrepResultSchema,
} from "@/lib/ai/openai";
import type { GapWithRelations } from "@/lib/domain/types";
import { enforceDistributedRateLimit } from "@/lib/security/rate-limit";
import { GAP_WITH_RELATIONS_SELECT } from "@/lib/supabase/queries";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const sitrepRequestSchema = z.object({
  scenario_id: z.string().uuid(),
  locale: z.enum(["en", "bn"]).default("en"),
});

const SITREP_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "headline",
    "bottlenecks",
    "recommended_actions",
    "shareable_summary",
  ],
  properties: {
    headline: {
      type: "string",
      description: "One-sentence executive operational status headline.",
    },
    bottlenecks: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: { type: "string" },
      description:
        "Concrete current bottlenecks citing actual zone_codes (e.g., expired holds, critical uncovered wards, or gaps stuck at 2/3 legs).",
    },
    recommended_actions: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["zone_code", "sector", "action"],
        properties: {
          zone_code: { type: "string" },
          sector: {
            type: "string",
            enum: ["public", "private", "civil_society"],
          },
          action: { type: "string" },
        },
      },
      description:
        "Specific, high-leverage next actions mapped to the right sector (private=transport, civil_society=supplies, public=last-mile delivery).",
    },
    shareable_summary: {
      type: "string",
      description:
        "A crisp 2-3 sentence briefing paragraph ready to copy and share with district coordinators, NGO leads, or corporate CSR partners.",
    },
  },
};

export async function POST(request: Request) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasRole(auth.profile, ["admin", "coordinator", "partner"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rate = await enforceDistributedRateLimit(
    auth.supabase,
    "ai-sitrep",
    `ai-sitrep:${auth.userId}`,
    10,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `AI situation brief rate limit reached. Try again in ${rate.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = sitrepRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid scenario_id is required." },
      { status: 400 }
    );
  }

  const { scenario_id, locale } = parsed.data;

  const [{ data: scenario, error: scErr }, { data: gapsData, error: gapsErr }] =
    await Promise.all([
      auth.supabase
        .from("scenarios")
        .select("id, slug, title, is_synthetic")
        .eq("id", scenario_id)
        .single(),
      auth.supabase
        .from("gaps")
        .select(GAP_WITH_RELATIONS_SELECT)
        .eq("scenario_id", scenario_id)
        .order("created_at", { ascending: true }),
    ]);

  if (scErr || !scenario) {
    return NextResponse.json({ error: "Scenario not found." }, { status: 404 });
  }

  if (gapsErr) {
    return NextResponse.json(
      { error: "Could not load scenario gaps." },
      { status: 500 }
    );
  }

  const gaps = (gapsData ?? []) as unknown as GapWithRelations[];
  if (gaps.length === 0) {
    return NextResponse.json(
      { error: "No gaps logged in this scenario yet." },
      { status: 400 }
    );
  }

  const snapshot = buildScenarioSnapshotForAi(scenario.title, gaps);
  const languageRule =
    locale === "bn"
      ? "Write headline, bottlenecks, recommended_actions[].action, and shareable_summary in natural, idiomatic Bangladeshi civic/operational Bangla (not literal translation). Keep zone_code in Latin uppercase (e.g., UPZ-01-W03). Never use em dashes."
      : "Write in clear, concise operational English (plain language, no database jargon). Never use em dashes.";

  const aiResult = await callOpenAIStructuredJson(
    {
      jsonSchemaName: "coalitionhub_situation_brief",
      jsonSchema: SITREP_JSON_SCHEMA,
      temperature: 0.25,
      systemPrompt: [
        "You are an operational coordination advisor for CoalitionHub (UN SDG 17.17 partnership clearinghouse).",
        "Analyze ONLY the real JSON data provided. Never invent zone codes, quantities, or organizations that are not in the snapshot.",
        "Highlight expired holds that re-opened, critical uncovered gaps, and gaps at 2/3 legs where one sector pledge unlocks Coalition Ready.",
        languageRule,
      ].join(" "),
      userPrompt: `Live scenario snapshot:\n${JSON.stringify(snapshot)}`,
    },
    sitrepResultSchema
  );

  if (!aiResult.ok) {
    return NextResponse.json(
      { error: aiResult.error },
      { status: aiResult.status }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      model: aiResult.model,
      generated_at: snapshot.generated_at_iso,
      brief: aiResult.data,
    },
    { status: 200 }
  );
}
