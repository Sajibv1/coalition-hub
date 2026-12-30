import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Profile, UserRole } from "@/lib/domain/types";
import { getSupabasePublicEnv, isSupabaseConfigured } from "./env";

export async function createServerSupabaseClient() {
  const { url, publishableKey } = getSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot mutate cookies directly; proxy.ts handles session refresh.
        }
      },
    },
  });
}

export interface AuthContext {
  userId: string;
  email: string;
  profile: Profile;
  supabase: SupabaseClient;
}

async function loadProfileForUser(
  supabase: SupabaseClient,
  userId: string,
  fallbackEmail: string
): Promise<AuthContext | null> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "id, org_id, role, full_name, email, created_at, organization:organizations(id, name, sector, created_at)"
    )
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    return null;
  }

  const normalizedOrg = Array.isArray(profile.organization)
    ? profile.organization[0] ?? null
    : profile.organization ?? null;

  return {
    userId,
    email: profile.email || fallbackEmail,
    supabase,
    profile: {
      id: profile.id,
      org_id: profile.org_id,
      role: profile.role as UserRole,
      full_name: profile.full_name,
      email: profile.email,
      created_at: profile.created_at,
      organization: normalizedOrg,
    },
  };
}

/**
 * Verifies the authenticated user on the server using supabase.auth.getClaims()
 * (cryptographically validating JWT claims rather than trusting getSession()).
 * Supports both SSR cookie sessions and Authorization: Bearer <jwt> headers.
 */
export async function getAuthenticatedContext(
  request?: Request
): Promise<AuthContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const authHeader = request?.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const { url, publishableKey } = getSupabasePublicEnv();
      const bearerClient = createClient(url, publishableKey, {
        auth: { autoRefreshToken: false, persistSession: false },
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      });

      const { data: claimsData, error: claimsError } =
        await bearerClient.auth.getClaims(token);

      if (!claimsError && claimsData?.claims?.sub) {
        const userId = String(claimsData.claims.sub);
        const claimEmail =
          typeof claimsData.claims.email === "string"
            ? claimsData.claims.email
            : "";
        return loadProfileForUser(bearerClient, userId, claimEmail);
      }
      return null;
    }
  }

  const supabase = await createServerSupabaseClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();

  if (claimsError || !claimsData?.claims?.sub) {
    return null;
  }

  const userId = String(claimsData.claims.sub);
  const claimEmail =
    typeof claimsData.claims.email === "string" ? claimsData.claims.email : "";

  return loadProfileForUser(supabase, userId, claimEmail);
}

export function hasRole(
  profile: Profile | null | undefined,
  allowed: readonly UserRole[]
): boolean {
  if (!profile) return false;
  return allowed.includes(profile.role);
}
