import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { getMessages } from "@/lib/i18n/messages";
import { getServerLocale } from "@/lib/i18n/server";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [params, auth, locale] = await Promise.all([
    searchParams,
    getAuthenticatedContext(),
    getServerLocale(),
  ]);

  const safeNext = sanitizeNextPath(params.next);

  if (auth) {
    redirect(safeNext);
  }

  const t = getMessages(locale);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6 space-y-2 border-b border-border pb-5">
        <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-primary">
          {t.login.eyebrow}
        </div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {t.login.title}
        </h1>
        <p className="text-sm text-muted-foreground">{t.login.subtitle}</p>
      </div>
      <LoginForm
        nextPath={safeNext}
        supabaseReady={isSupabaseConfigured()}
      />
    </div>
  );
}
