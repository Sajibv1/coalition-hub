import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const auth = await getAuthenticatedContext();

  if (auth) {
    const nextPath =
      params.next && params.next.startsWith("/") && !params.next.startsWith("//")
        ? params.next
        : "/dashboard";
    redirect(nextPath);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          Role-Based Access Portal
        </h1>
        <p className="text-sm text-muted-foreground">
          Authenticate with Supabase SSR + server-verified JWT claims (
          <code className="font-mono text-xs">getClaims()</code>) to access the
          live Zone Coverage Matrix and coalition workflows.
        </p>
      </div>
      <LoginForm
        nextPath={params.next ?? "/dashboard"}
        supabaseReady={isSupabaseConfigured()}
      />
    </div>
  );
}
