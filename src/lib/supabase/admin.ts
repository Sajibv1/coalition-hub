import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv, getSupabaseSecretKey } from "./env";

/**
 * Server-only Supabase client using SUPABASE_SECRET_KEY (sb_secret_...).
 * Used only inside verified server routes when administrative operations are needed.
 */
export function createAdminSupabaseClient() {
  const { url } = getSupabasePublicEnv();
  const secretKey = getSupabaseSecretKey();

  return createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
