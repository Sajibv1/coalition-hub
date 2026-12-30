import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { AdminConsoleClient } from "@/components/admin-console-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isLeaseActive, isLeaseExpired } from "@/lib/domain/lease";
import type {
  GapWithRelations,
  HandoffLog,
  Organization,
  Scenario,
} from "@/lib/domain/types";
import { getAuthenticatedContext, hasRole } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    redirect("/login?next=/admin");
  }

  if (!hasRole(auth.profile, ["admin"])) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <Card className="border-red-300 dark:border-red-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              403 — System Admin Role Required
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              You are signed in as{" "}
              <strong className="text-foreground">{auth.profile.full_name}</strong>{" "}
              (<code className="font-mono">{auth.profile.role}</code>). Only{" "}
              <code className="font-mono">admin</code> accounts can access
              coalition governance, stuck-lease overrides, and organization
              management.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground"
              >
                Return to Live Board
              </Link>
              <Link
                href="/docs#demo-credentials"
                className="inline-flex h-9 items-center rounded-md border border-input px-4 text-xs font-semibold text-foreground"
              >
                View Admin Demo Credentials
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [
    { data: orgsData },
    { data: scenariosData },
    { data: gapsData },
    { data: logsData },
  ] = await Promise.all([
    auth.supabase
      .from("organizations")
      .select("*")
      .order("name", { ascending: true }),
    auth.supabase
      .from("scenarios")
      .select("*")
      .order("created_at", { ascending: true }),
    auth.supabase
      .from("gaps")
      .select(
        `
        *,
        claimed_by_org:organizations!gaps_claimed_by_org_id_fkey(id, name, sector)
        `
      )
      .order("updated_at", { ascending: false }),
    auth.supabase
      .from("handoff_logs")
      .select(
        `
        *,
        actor:profiles(id, full_name, role),
        actor_org:organizations(id, name, sector)
        `
      )
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const allGaps = (gapsData ?? []) as unknown as GapWithRelations[];
  const now = new Date();
  const leasedGaps = allGaps.filter(
    (g) => g.claimed_by_org_id && g.status !== "verified"
  );

  const metrics = {
    totalGaps: allGaps.length,
    verifiedGaps: allGaps.filter((g) => g.status === "verified").length,
    activeLeases: leasedGaps.filter((g) => isLeaseActive(g.lease_expires_at, now))
      .length,
    expiredLeases: leasedGaps.filter((g) =>
      isLeaseExpired(g.lease_expires_at, now)
    ).length,
  };

  return (
    <AdminConsoleClient
      organizations={(orgsData ?? []) as Organization[]}
      scenarios={(scenariosData ?? []) as Scenario[]}
      leasedGaps={leasedGaps}
      recentLogs={(logsData ?? []) as unknown as HandoffLog[]}
      metrics={metrics}
    />
  );
}
