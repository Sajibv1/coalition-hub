import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceDistributedRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid();

const handoffSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("issue"),
    expires_hours: z.coerce.number().int().min(1).max(48).default(6),
    custodian_note: z.string().trim().max(200).optional(),
  }),
  z.object({
    action: z.literal("verify"),
    code: z.string().trim().min(4).max(32),
    custodian_note: z.string().trim().max(200).optional(),
  }),
]);

interface HandoffRpcResult {
  ok: boolean;
  code: number;
  message?: string;
  gap_status?: string;
  handoff_code?: string;
  handoff_expires_at?: string;
  attempts_remaining?: number;
}

const VERIFY_RATE_LIMIT = 10;
const VERIFY_RATE_WINDOW_MS = 10 * 60 * 1000;

function mapRpcStatusCode(code: number | undefined, fallback: number): number {
  if (
    code === 400 ||
    code === 401 ||
    code === 403 ||
    code === 404 ||
    code === 409 ||
    code === 423
  ) {
    return code;
  }
  return fallback;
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

  const parsed = handoffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.action === "issue") {
    // Code is generated (CSPRNG) and SHA-256 hashed inside PostgreSQL (`app_private.gap_handoff_secrets`)
    const { data, error } = await auth.supabase.rpc("issue_handoff_code", {
      p_gap_id: gapId,
      p_expires_hours: parsed.data.expires_hours,
      p_custodian_note: parsed.data.custodian_note || null,
    });

    if (error) {
      console.error("[api/gaps/handoff:issue] RPC error:", error.message);
      return NextResponse.json(
        { error: "Could not issue handoff code." },
        { status: 500 }
      );
    }

    const result = data as HandoffRpcResult;
    if (!result?.ok || !result.handoff_code) {
      return NextResponse.json(
        { error: result?.message ?? "Could not issue handoff code." },
        { status: mapRpcStatusCode(result?.code, 400) }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        handoff_code: result.handoff_code,
        handoff_expires_at: result.handoff_expires_at,
        gap_status: result.gap_status ?? "in_transit",
      },
      { status: 200 }
    );
  }

  // action === "verify"
  const rate = await enforceDistributedRateLimit(
    auth.supabase,
    "handoff-verify",
    `handoff-verify:${auth.userId}:${gapId}`,
    VERIFY_RATE_LIMIT,
    VERIFY_RATE_WINDOW_MS
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many verification attempts. Try again in ${rate.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  // Hash never leaves PostgreSQL: verify_handoff_code hashes plaintext p_code in SQL
  // against app_private.gap_handoff_secrets and locks the code after 5 failed attempts.
  const { data, error } = await auth.supabase.rpc("verify_handoff_code", {
    p_gap_id: gapId,
    p_code: parsed.data.code,
    p_custodian_note: parsed.data.custodian_note || null,
  });

  if (error) {
    console.error("[api/gaps/handoff:verify] RPC error:", error.message);
    return NextResponse.json(
      { error: "Failed to verify handoff." },
      { status: 500 }
    );
  }

  const result = data as HandoffRpcResult;
  if (!result?.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result?.message ?? "Failed to verify handoff.",
        ...(typeof result?.attempts_remaining === "number"
          ? { attempts_remaining: result.attempts_remaining }
          : {}),
      },
      { status: mapRpcStatusCode(result?.code, 400) }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      gap_status: result.gap_status ?? "verified",
      message:
        result.message ??
        "Physical handoff verified and recorded in append-only audit log.",
    },
    { status: 200 }
  );
}
