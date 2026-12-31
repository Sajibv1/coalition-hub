import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { GapDetailClient } from "@/components/gap-detail-client";
import type { GapWithRelations, HandoffLog } from "@/lib/domain/types";
import {
  GAP_WITH_RELATIONS_SELECT,
  HANDOFF_LOG_WITH_ACTORS_SELECT,
} from "@/lib/supabase/queries";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export default async function GapDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ verify?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);

  const auth = await getAuthenticatedContext();
  if (!auth) {
    redirect(`/login?next=/gaps/${encodeURIComponent(id)}`);
  }

  if (!uuidSchema.safeParse(id).success) {
    notFound();
  }

  const [
    { data: gapData, error: gapError },
    { data: logsData },
    { data: chainData },
  ] = await Promise.all([
    auth.supabase
      .from("gaps")
      .select(GAP_WITH_RELATIONS_SELECT)
      .eq("id", id)
      .single(),
    auth.supabase
      .from("handoff_logs")
      .select(HANDOFF_LOG_WITH_ACTORS_SELECT)
      .eq("gap_id", id)
      .order("created_at", { ascending: false }),
    auth.supabase.rpc("verify_handoff_log_chain", { p_gap_id: id }),
  ]);

  if (gapError || !gapData) {
    notFound();
  }

  const serverChainVerified =
    chainData && typeof (chainData as { verified?: unknown }).verified === "boolean"
      ? ((chainData as { verified: boolean }).verified)
      : null;

  return (
    <GapDetailClient
      profile={auth.profile}
      gap={gapData as unknown as GapWithRelations}
      logs={(logsData ?? []) as unknown as HandoffLog[]}
      initialVerifyCode={query.verify ?? ""}
      serverChainVerified={serverChainVerified}
    />
  );
}
