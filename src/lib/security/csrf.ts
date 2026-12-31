const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export interface CsrfCheckResult {
  ok: boolean;
  reason?: string;
}

function normalizeHost(raw: string | null): string | null {
  if (!raw) return null;
  const first = raw.split(",")[0]?.trim().toLowerCase();
  return first || null;
}

function extractHostFromUrl(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).host.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Explicit Origin / Fetch-Metadata CSRF guard for state-changing API requests.
 *
 * - Safe methods (GET/HEAD/OPTIONS) always pass.
 * - Any request marked `Sec-Fetch-Site: cross-site` by the browser is blocked.
 * - If `Origin` is present, its host MUST match the target `x-forwarded-host` or `host`.
 * - If `Origin` is absent:
 *     - Non-browser CLI / integration clients authenticating via `Authorization: Bearer <jwt>`
 *       are permitted (bearer tokens are not attached automatically by browsers).
 *     - If `Referer` is present, its host MUST match the target host.
 *     - Cookie-authenticated mutations with neither `Origin` nor same-host `Referer`
 *       are rejected unless `Sec-Fetch-Site` is explicitly `same-origin`.
 */
export function verifySameOriginMutation(request: Request): CsrfCheckResult {
  const method = request.method.toUpperCase();
  if (SAFE_METHODS.has(method)) {
    return { ok: true };
  }

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return {
      ok: false,
      reason: "Cross-site state-changing request blocked (Sec-Fetch-Site).",
    };
  }

  const expectedHost =
    normalizeHost(request.headers.get("x-forwarded-host")) ??
    normalizeHost(request.headers.get("host")) ??
    extractHostFromUrl(request.url);

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    if (originHeader === "null") {
      return { ok: false, reason: "Null Origin header rejected on state-changing request." };
    }
    const originHost = extractHostFromUrl(originHeader);
    if (!originHost || !expectedHost || originHost !== expectedHost) {
      return {
        ok: false,
        reason: "Cross-origin state-changing request blocked (Origin mismatch).",
      };
    }
    return { ok: true };
  }

  // No Origin header: allow non-browser Bearer-token API callers (e.g. tests/claim-race.mjs)
  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return { ok: true };
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    const refererHost = extractHostFromUrl(refererHeader);
    if (refererHost && expectedHost && refererHost === expectedHost) {
      return { ok: true };
    }
    return {
      ok: false,
      reason: "Cross-origin state-changing request blocked (Referer mismatch).",
    };
  }

  if (secFetchSite === "same-origin") {
    return { ok: true };
  }

  // If no cookies are attached at all, there is no ambient session for CSRF to ride on
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader || !cookieHeader.trim()) {
    return { ok: true };
  }

  return {
    ok: false,
    reason: "Missing Origin/Referer header on cookie-authenticated state-changing request.",
  };
}
