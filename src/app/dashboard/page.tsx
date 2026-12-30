import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard-client";
import type { GapWithRelations, Scenario } from "@/lib/domain/types";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    redirect("/login?next=/dashboard");
  }

  const params = await searchParams;

  const [{ data: scenariosData }, { data: gapsData }] = await Promise.all([
    auth.supabase
      .from("scenarios")
      .select("*")
      .order("created_at", { ascending: true }),
    auth.supabase
      .from("gaps")
      .select(
        `
        *,
        scenario:scenarios(id, slug, title, is_synthetic),
        claimed_by_org:organizations!gaps_claimed_by_org_id_fkey(id, name, sector),
        coalition_pledges(
          id, gap_id, org_id, user_id, leg_type, note, status, created_at,
          organization:organizations(id, name, sector)
        )
        `
      )
      .order("created_at", { ascending: true }),
  ]);

  const scenarios = (scenariosData ?? []) as Scenario[];
  const gaps = (gapsData ?? []) as unknown as GapWithRelations[];

  const requestedSlug = params.scenario;
  const initialScenarioSlug =
    scenarios.find((s) => s.slug === requestedSlug)?.slug ??
    scenarios[0]?.slug ??
    "";

  return (
    <DashboardClient
      profile={auth.profile}
      scenarios={scenarios}
      initialGaps={gaps}
      initialScenarioSlug={initialScenarioSlug}
    />
  );
}
