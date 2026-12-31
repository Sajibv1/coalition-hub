import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard-client";
import type { GapWithRelations, Scenario } from "@/lib/domain/types";
import {
  GAP_WITH_RELATIONS_SELECT,
  SCENARIO_COLUMNS,
} from "@/lib/supabase/queries";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    scenario?: string;
    status?: string;
    race?: string;
    ai?: string;
  }>;
}) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    redirect("/login?next=/dashboard");
  }

  const params = await searchParams;

  const [{ data: scenariosData }, { data: gapsData }] = await Promise.all([
    auth.supabase
      .from("scenarios")
      .select(SCENARIO_COLUMNS)
      .order("created_at", { ascending: true }),
    auth.supabase
      .from("gaps")
      .select(GAP_WITH_RELATIONS_SELECT)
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
      initialStatusFilter={params.status ?? "all"}
      initialShowRaceSim={params.race === "1"}
      initialShowAiBrief={params.ai === "1"}
    />
  );
}
