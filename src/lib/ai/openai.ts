import { z } from "zod";
import { computePartnershipMetrics } from "@/lib/domain/analytics";
import { GAP_CATEGORIES } from "@/lib/domain/categories";
import { isLeaseActive, isLeaseExpired } from "@/lib/domain/lease";
import { getMissingLegs } from "@/lib/domain/state-machine";
import type { GapWithRelations } from "@/lib/domain/types";

export const ALLOWED_GAP_CATEGORIES = GAP_CATEGORIES;

export const parsedGapResultSchema = z.object({
  zone_code: z.string().trim().min(2).max(24),
  zone_name: z.string().trim().min(2).max(120),
  category: z.enum(ALLOWED_GAP_CATEGORIES),
  quantity_needed: z.coerce.number().int().min(1).max(100_000),
  priority: z.enum(["critical", "high", "medium"]),
  rationale: z.string().trim().min(4).max(260),
});

export type ParsedGapResult = z.infer<typeof parsedGapResultSchema>;

export const sitrepResultSchema = z.object({
  headline: z.string().trim().min(5).max(220),
  bottlenecks: z.array(z.string().trim().min(4).max(220)).min(1).max(4),
  recommended_actions: z
    .array(
      z.object({
        zone_code: z.string().trim().min(2).max(32),
        sector: z.enum(["public", "private", "civil_society"]),
        action: z.string().trim().min(4).max(220),
      })
    )
    .min(1)
    .max(4),
  shareable_summary: z.string().trim().min(10).max(700),
});

export type SitrepResult = z.infer<typeof sitrepResultSchema>;

export function getOpenAIConfig() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  return {
    apiKey: apiKey || null,
    model,
    configured: Boolean(apiKey),
  };
}

/**
 * Builds a compact, privacy-safe operational snapshot from live synthetic gaps
 * so the Situation Brief LLM reasons over real database facts rather than guessing.
 */
export function buildScenarioSnapshotForAi(
  scenarioTitle: string,
  gaps: readonly GapWithRelations[],
  now: Date = new Date()
) {
  const metrics = computePartnershipMetrics(gaps);

  const items = gaps.map((gap) => {
    const pledges = gap.coalition_pledges ?? [];
    const missingLegs = getMissingLegs(pledges.map((p) => p.leg_type));
    const leaseActive =
      Boolean(gap.claimed_by_org_id) &&
      isLeaseActive(gap.lease_expires_at, now) &&
      gap.status !== "verified";
    const leaseExpired =
      Boolean(gap.claimed_by_org_id) &&
      isLeaseExpired(gap.lease_expires_at, now) &&
      gap.status !== "verified";

    return {
      zone_code: gap.zone_code,
      zone_name: gap.zone_name,
      category: gap.category,
      quantity_needed: gap.quantity_needed,
      priority: gap.priority,
      status: gap.status,
      lease_state:
        gap.status === "verified"
          ? "verified"
          : leaseActive
            ? `active (${gap.claimed_by_org?.name ?? "org"})`
            : leaseExpired
              ? "expired_reopened"
              : "unclaimed",
      filled_legs: pledges.map((p) => ({
        leg: p.leg_type,
        org: p.organization?.name ?? "Partner",
        sector: p.organization?.sector ?? "unknown",
      })),
      missing_legs: missingLegs,
    };
  });

  return {
    scenario_title: scenarioTitle,
    generated_at_iso: now.toISOString(),
    summary_metrics: metrics,
    gaps: items,
  };
}

interface OpenAIChatOptions {
  systemPrompt: string;
  userPrompt: string;
  jsonSchemaName: string;
  jsonSchema: Record<string, unknown>;
  temperature?: number;
}

/**
 * Calls OpenAI Chat Completions with strict JSON Schema Structured Outputs
 * using native fetch (zero SDK bloat) and a hard 25-second timeout.
 */
export async function callOpenAIStructuredJson<T>(
  options: OpenAIChatOptions,
  schema: z.ZodType<T>
): Promise<{ ok: true; data: T; model: string } | { ok: false; status: number; error: string }> {
  const { apiKey, model } = getOpenAIConfig();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error:
        "OPENAI_API_KEY is not configured on the server. Add OPENAI_API_KEY to .env.local (or Vercel environment variables) to enable AI assistance.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: options.temperature ?? 0.2,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: options.jsonSchemaName,
            strict: true,
            schema: options.jsonSchema,
          },
        },
        messages: [
          { role: "system", content: options.systemPrompt },
          { role: "user", content: options.userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      let upstreamDetail = `HTTP ${res.status}`;
      try {
        const errJson = (await res.json()) as { error?: { message?: string } };
        if (errJson.error?.message) {
          upstreamDetail = errJson.error.message;
        }
      } catch {
        // Ignore parse error
      }
      console.error("[openai] Upstream error:", res.status, upstreamDetail);
      return {
        ok: false,
        status: res.status === 429 ? 429 : 502,
        error:
          res.status === 429
            ? "AI service is busy right now. Please try again shortly."
            : "AI service could not complete this request right now. Please try again.",
      };
    }

    const payload = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string | null } }>;
    };

    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      return {
        ok: false,
        status: 502,
        error: "OpenAI returned an empty response.",
      };
    }

    const parsedJson = JSON.parse(content);
    const validated = schema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        ok: false,
        status: 502,
        error: "AI response did not match the required structured schema.",
      };
    }

    return {
      ok: true,
      data: validated.data,
      model: payload.model ?? model,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        ok: false,
        status: 504,
        error: "OpenAI request timed out. Please try again.",
      };
    }
    console.error("[openai] Request failed:", err);
    return {
      ok: false,
      status: 502,
      error: "Failed to reach AI service. Please try again.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
