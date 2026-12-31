const PLACEHOLDER_ORIGIN = "https://coalitionhub.local";

/**
 * Validates a user-supplied post-login redirect target so it can only resolve
 * to a same-origin relative path (blocking protocol-relative URLs, backslash
 * bypasses such as `/\evil.com`, control characters, and external origins).
 */
export function sanitizeNextPath(
  candidate: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!candidate || typeof candidate !== "string") {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/")) {
    return fallback;
  }

  // Reject protocol-relative (`//`), backslash (`/\`), or control characters
  if (
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, PLACEHOLDER_ORIGIN);
    if (parsed.origin !== PLACEHOLDER_ORIGIN) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
