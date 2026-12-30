import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { GapDetailClient } from "@/components/gap-detail-client";
import type { GapWithRelations, HandoffLog } from "@/lib/domain/types";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export default async function GapDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const auth = await getAuthenticatedContext();
  if (!auth) {
    redirect(`/login?next=/gaps/${encodeURIComponent(id)}`);
  }

  if (!uuidSchema.safeParse(id).success) {
    notFound();
  }

  const [{ data: gapData, error: gapError }, { data: logsData }] =
    await Promise.all([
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
        .eq("id", id)
        .single(),
      auth.supabase
        .from("handoff_logs")
        .select(
          `
          *,
          actor:profiles(id, full_name, role),
          actor_org:organizations(id, name, sector)
          `
        )
        .eq("gap_id", id)
        .order("created_at", { ascending: false }),
    ]);

  if (gapError || !gapData) {
    notFound();
  }

  return (
    <GapDetailClient
      profile={auth.profile}
      gap={gapData as unknown as GapWithRelations}
      logs={(logsData ?? []) as unknown as HandoffLog[]}
    />
  );
}
