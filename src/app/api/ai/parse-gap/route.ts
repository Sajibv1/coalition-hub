import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ALLOWED_GAP_CATEGORIES,
  callOpenAIStructuredJson,
  parsedGapResultSchema,
} from "@/lib/ai/openai";
import { enforceDistributedRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const parseGapRequestSchema = z.object({
  message: z.string().trim().min(8).max(1000),
  scenario_title: z.string().trim().max(160).optional(),
  locale: z.enum(["en", "bn"]).default("en"),
});

const PARSE_GAP_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "zone_code",
    "zone_name",
    "category",
    "quantity_needed",
    "priority",
    "rationale",
  ],
  properties: {
    zone_code: {
      type: "string",
      description:
        "Short uppercase regional zone code like UPZ-04-W02 or NB-02-S01. Use any code mentioned in the message, or synthesize a clean code from the ward/sector/area name.",
    },
    zone_name: {
      type: "string",
      description: "Clean human-readable location or ward name (2-80 chars).",
    },
    category: {
      type: "string",
      enum: [...ALLOWED_GAP_CATEGORIES],
      description: "Closest matching relief or supply category.",
    },
    quantity_needed: {
      type: "integer",
      minimum: 1,
      maximum: 100000,
      description: "Estimated unit count needed based on families/kits mentioned.",
    },
    priority: {
      type: "string",
      enum: ["critical", "high", "medium"],
      description:
        "Urgency level: critical for immediate life/health/flood emergencies, high for urgent shortfalls, medium for routine restocking.",
    },
    rationale: {
      type: "string",
      description:
        "One short sentence explaining why these values and priority were extracted.",
    },
  },
};

export async function POST(request: Request) {
  const auth = await getAuthenticatedContext(request);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!hasRole(auth.profile, ["admin", "coordinator"])) {
    return NextResponse.json(
      { error: "Only field coordinators and admins can extract and log gaps." },
      { status: 403 }
    );
  }

  const rate = await enforceDistributedRateLimit(
    auth.supabase,
    "ai-parse-gap",
    `ai-parse-gap:${auth.userId}`,
    10,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `AI extraction rate limit reached. Try again in ${rate.retryAfterSeconds}s.`,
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

  const parsed = parseGapRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a field message (8 to 1000 characters)." },
      { status: 400 }
    );
  }

  const { message, scenario_title, locale } = parsed.data;
  const languageRule =
    locale === "bn"
      ? "Write rationale in natural, clear Bangladeshi Bangla (not literal translation). Never use em dashes."
      : "Write rationale in crisp plain English. Never use em dashes.";

  const aiResult = await callOpenAIStructuredJson(
    {
      jsonSchemaName: "parsed_regional_gap",
      jsonSchema: PARSE_GAP_JSON_SCHEMA,
      temperature: 0.1,
      systemPrompt: [
        "You are an operations intake assistant for CoalitionHub (a multi-organization relief and community partnership clearinghouse in Bangladesh).",
        "Extract a structured regional need from messy field reports written in English, Bangla, or Banglish (Romanized Bengali).",
        "Do not invent personal data. Never include phone numbers or personal names.",
        `Allowed categories: ${ALLOWED_GAP_CATEGORIES.join(", ")}.`,
        languageRule,
      ].join(" "),
      userPrompt: [
        scenario_title ? `Active scenario: ${scenario_title}` : "",
        `Field message: """${message}"""`,
      ]
        .filter(Boolean)
        .join("\n"),
    },
    parsedGapResultSchema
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
      extracted: aiResult.data,
    },
    { status: 200 }
  );
}
