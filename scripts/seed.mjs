#!/usr/bin/env node
/**
 * CoalitionHub Idempotent Synthetic Seed Script
 *
 * Seeds 100% synthetic data across:
 *   - 4 multi-sector organizations (public, private, civil_society)
 *   - 4 pre-created RBAC demo users (admin, coordinator, NGO partner, Corporate CSR partner)
 *   - 3 scenario presets (Monsoon Response, Winter Blanket Drive, Rural Mobile Medical Camp)
 *   - Representative regional gaps across every state machine stage + pledges + handoff logs
 *
 * Usage:
 *   node --env-file=.env.local scripts/seed.mjs
 */

import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY. Run with: node --env-file=.env.local scripts/seed.mjs"
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function sha256(value) {
  return createHash("sha256").update(value.trim().toUpperCase()).digest("hex");
}

const ORGANIZATIONS = [
  {
    key: "secretariat",
    name: "District Coordination Secretariat (Synthetic)",
    sector: "public",
  },
  {
    key: "ngo",
    name: "Delta Civil Relief Network (Synthetic)",
    sector: "civil_society",
  },
  {
    key: "corporate",
    name: "Apex Logistics & CSR Corp (Synthetic)",
    sector: "private",
  },
  {
    key: "volunteers",
    name: "Civic Youth Response Brigade (Synthetic)",
    sector: "civil_society",
  },
];

const DEMO_USERS = [
  {
    key: "admin",
    email: "admin@coalitionhub.demo",
    password: "Spark2026!Admin",
    full_name: "Amina Rahman (Demo Admin)",
    role: "admin",
    orgKey: "secretariat",
  },
  {
    key: "coordinator",
    email: "coordinator@coalitionhub.demo",
    password: "Spark2026!Coord",
    full_name: "Tariq Hasan (Field Coordinator)",
    role: "coordinator",
    orgKey: "secretariat",
  },
  {
    key: "ngo",
    email: "ngo@coalitionhub.demo",
    password: "Spark2026!Partner",
    full_name: "Nadia Karim (NGO Partner)",
    role: "partner",
    orgKey: "ngo",
  },
  {
    key: "corporate",
    email: "corporate@coalitionhub.demo",
    password: "Spark2026!Corp",
    full_name: "Rafiq Chowdhury (Corporate CSR)",
    role: "partner",
    orgKey: "corporate",
  },
];

const SCENARIOS = [
  {
    slug: "monsoon-response-synthetic",
    title: "Monsoon Response (Synthetic District)",
    description:
      "Primary demonstration scenario coordinating public offices, corporate logistics fleets, and NGO relief units across 4 synthetic monsoon-affected upazilas.",
    is_synthetic: true,
  },
  {
    slug: "winter-blanket-northern",
    title: "Winter Blanket Drive (Northern Belt)",
    description:
      "Secondary scenario demonstrating cross-sector coordination for thermal blankets, transport trucks, and local distribution hubs during cold-wave weeks.",
    is_synthetic: true,
  },
  {
    slug: "rural-mobile-medical",
    title: "Rural Mobile Medical Camp",
    description:
      "Secondary scenario coordinating diagnostic kits, mobile clinic vans, and community health workers across hard-to-reach rural clusters.",
    is_synthetic: true,
  },
];

async function upsertOrganizations() {
  const orgMap = new Map();
  for (const org of ORGANIZATIONS) {
    const { data, error } = await supabase
      .from("organizations")
      .upsert({ name: org.name, sector: org.sector }, { onConflict: "name" })
      .select("id, name, sector")
      .single();
    if (error) throw new Error(`Failed upserting org ${org.name}: ${error.message}`);
    orgMap.set(org.key, data);
  }
  return orgMap;
}

async function upsertDemoUsers(orgMap) {
  const { data: listed, error: listErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (listErr) throw new Error(`Failed listing auth users: ${listErr.message}`);

  const existingByEmail = new Map(
    (listed?.users ?? []).map((u) => [u.email?.toLowerCase(), u])
  );

  const userMap = new Map();
  for (const demo of DEMO_USERS) {
    let authUser = existingByEmail.get(demo.email.toLowerCase());
    if (!authUser) {
      const { data, error } = await supabase.auth.admin.createUser({
        email: demo.email,
        password: demo.password,
        email_confirm: true,
        user_metadata: { full_name: demo.full_name, role: demo.role },
      });
      if (error) throw new Error(`Failed creating auth user ${demo.email}: ${error.message}`);
      authUser = data.user;
    } else {
      const { data, error } = await supabase.auth.admin.updateUserById(authUser.id, {
        password: demo.password,
        email_confirm: true,
        user_metadata: { full_name: demo.full_name, role: demo.role },
      });
      if (error) throw new Error(`Failed updating auth user ${demo.email}: ${error.message}`);
      authUser = data.user;
    }

    const org = orgMap.get(demo.orgKey);
    const { error: profileErr } = await supabase.from("profiles").upsert(
      {
        id: authUser.id,
        org_id: org.id,
        role: demo.role,
        full_name: demo.full_name,
        email: demo.email,
      },
      { onConflict: "id" }
    );
    if (profileErr) throw new Error(`Failed upserting profile ${demo.email}: ${profileErr.message}`);

    userMap.set(demo.key, { id: authUser.id, org_id: org.id, ...demo });
  }
  return userMap;
}

async function upsertScenarios() {
  const scenarioMap = new Map();
  for (const sc of SCENARIOS) {
    const { data, error } = await supabase
      .from("scenarios")
      .upsert(sc, { onConflict: "slug" })
      .select("id, slug, title")
      .single();
    if (error) throw new Error(`Failed upserting scenario ${sc.slug}: ${error.message}`);
    scenarioMap.set(sc.slug, data);
  }
  return scenarioMap;
}

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

async function seedSyntheticGaps(scenarioMap, orgMap, userMap) {
  // Check if gaps already exist to keep script safely idempotent
  const { count, error: countErr } = await supabase
    .from("gaps")
    .select("id", { count: "exact", head: true });
  if (countErr) throw new Error(`Failed counting gaps: ${countErr.message}`);

  if (count && count > 0) {
    console.log(`Database already has ${count} gaps. Skipping gap reseeding (pass --reset to wipe & reseed).`);
    if (!process.argv.includes("--reset")) {
      return;
    }
    console.log("--reset flag detected: clearing existing synthetic gaps...");
    const { error: delErr } = await supabase
      .from("gaps")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (delErr) throw new Error(`Failed clearing gaps: ${delErr.message}`);
  }

  const monsoon = scenarioMap.get("monsoon-response-synthetic").id;
  const winter = scenarioMap.get("winter-blanket-northern").id;
  const medical = scenarioMap.get("rural-mobile-medical").id;

  const coord = userMap.get("coordinator");
  const ngoUser = userMap.get("ngo");
  const corpUser = userMap.get("corporate");
  const adminUser = userMap.get("admin");

  const ngoOrg = orgMap.get("ngo");
  const corpOrg = orgMap.get("corporate");
  const secOrg = orgMap.get("secretariat");
  const volOrg = orgMap.get("volunteers");

  const demoHandoffCode = "CH-7492";

  const gapDefinitions = [
    // --- SCENARIO 1: Monsoon Response (Synthetic District, Primary Demo) ---
    {
      scenario_id: monsoon,
      zone_code: "UPZ-01-W03",
      zone_name: "Riverbend Ward 03 (Synthetic)",
      category: "water_kits",
      quantity_needed: 250,
      priority: "critical",
      status: "open",
      claimed_by_org_id: null,
      lease_expires_at: null,
      created_by: coord.id,
      pledges: [],
      logs: [{ event_type: "gap_created", actor: coord, metadata: { source: "field_verification" } }],
    },
    {
      scenario_id: monsoon,
      zone_code: "UPZ-01-W05",
      zone_name: "Charland East Cluster (Synthetic)",
      category: "dry_ration_packs",
      quantity_needed: 400,
      priority: "critical",
      status: "open",
      claimed_by_org_id: null,
      lease_expires_at: null,
      created_by: coord.id,
      pledges: [],
      logs: [{ event_type: "gap_created", actor: coord, metadata: { source: "field_verification" } }],
    },
    {
      scenario_id: monsoon,
      zone_code: "UPZ-02-W01",
      zone_name: "Lowland Union North (Synthetic)",
      category: "water_kits",
      quantity_needed: 180,
      priority: "high",
      status: "partially_committed",
      claimed_by_org_id: ngoOrg.id,
      lease_expires_at: hoursFromNow(5),
      created_by: coord.id,
      pledges: [
        {
          org_id: ngoOrg.id,
          user_id: ngoUser.id,
          leg_type: "supplies",
          note: "180 purification kits staged at Warehouse B (synthetic)",
          status: "pledged",
        },
        {
          org_id: corpOrg.id,
          user_id: corpUser.id,
          leg_type: "funding_transport",
          note: "2 flatbed trucks funded by CSR logistics fleet",
          status: "pledged",
        },
      ],
      logs: [
        { event_type: "gap_created", actor: coord, metadata: { source: "field_verification" } },
        { event_type: "lease_claimed", actor: ngoUser, metadata: { lease_hours: 6 } },
        { event_type: "pledge_added", actor: ngoUser, metadata: { leg_type: "supplies" } },
        { event_type: "pledge_added", actor: corpUser, metadata: { leg_type: "funding_transport" } },
      ],
    },
    {
      scenario_id: monsoon,
      zone_code: "UPZ-02-W04",
      zone_name: "Embankment Sector 04 (Synthetic)",
      category: "shelter_tarps",
      quantity_needed: 120,
      priority: "high",
      status: "partially_committed",
      // Expired lease example, automatically re-claimable!
      claimed_by_org_id: corpOrg.id,
      lease_expires_at: hoursFromNow(-2),
      created_by: coord.id,
      pledges: [],
      logs: [
        { event_type: "gap_created", actor: coord, metadata: { source: "field_verification" } },
        { event_type: "lease_claimed", actor: corpUser, metadata: { lease_hours: 6, note: "simulated_expired_lease" } },
      ],
    },
    {
      scenario_id: monsoon,
      zone_code: "UPZ-03-W02",
      zone_name: "South Canal Crossing (Synthetic)",
      category: "medical_packs",
      quantity_needed: 95,
      priority: "critical",
      status: "coalition_ready",
      claimed_by_org_id: ngoOrg.id,
      lease_expires_at: hoursFromNow(4),
      created_by: coord.id,
      pledges: [
        {
          org_id: corpOrg.id,
          user_id: corpUser.id,
          leg_type: "funding_transport",
          note: "Cold-chain van allocated for 08:00 dispatch",
          status: "pledged",
        },
        {
          org_id: ngoOrg.id,
          user_id: ngoUser.id,
          leg_type: "supplies",
          note: "95 ORS & first-aid packs packed",
          status: "pledged",
        },
        {
          org_id: secOrg.id,
          user_id: coord.id,
          leg_type: "last_mile_delivery",
          note: "Union parishad boat crew assigned for canal crossing",
          status: "pledged",
        },
      ],
      logs: [
        { event_type: "gap_created", actor: coord, metadata: { source: "field_verification" } },
        { event_type: "lease_claimed", actor: ngoUser, metadata: { lease_hours: 6 } },
        { event_type: "pledge_added", actor: corpUser, metadata: { leg_type: "funding_transport" } },
        { event_type: "pledge_added", actor: ngoUser, metadata: { leg_type: "supplies" } },
        { event_type: "pledge_added", actor: coord, metadata: { leg_type: "last_mile_delivery" } },
      ],
    },
    {
      scenario_id: monsoon,
      zone_code: "UPZ-03-W06",
      zone_name: "Bridge Point Relief Hub (Synthetic)",
      category: "dry_ration_packs",
      quantity_needed: 300,
      priority: "high",
      status: "in_transit",
      claimed_by_org_id: corpOrg.id,
      lease_expires_at: hoursFromNow(8),
      // Synthetic demo code: hash goes to private gap_handoff_secrets (see loop below)
      handoff_secret_hash: sha256(demoHandoffCode),
      handoff_expires_at: hoursFromNow(24 * 30),
      created_by: coord.id,
      pledges: [
        {
          org_id: corpOrg.id,
          user_id: corpUser.id,
          leg_type: "funding_transport",
          note: "Dispatch truck #04 en route",
          status: "dispatched",
        },
        {
          org_id: ngoOrg.id,
          user_id: ngoUser.id,
          leg_type: "supplies",
          note: "300 dry ration sacks loaded at central depot",
          status: "dispatched",
        },
        {
          org_id: volOrg.id,
          user_id: adminUser.id,
          leg_type: "last_mile_delivery",
          note: "12 local volunteers awaiting arrival at Bridge Point",
          status: "pledged",
        },
      ],
      logs: [
        { event_type: "gap_created", actor: coord, metadata: { source: "field_verification" } },
        { event_type: "lease_claimed", actor: corpUser, metadata: { lease_hours: 6 } },
        { event_type: "handoff_code_issued", actor: coord, metadata: { expires_in_hours: 720, synthetic_demo: true } },
      ],
    },
    {
      scenario_id: monsoon,
      zone_code: "UPZ-04-W01",
      zone_name: "Upland School Shelter (Synthetic)",
      category: "water_kits",
      quantity_needed: 150,
      priority: "medium",
      status: "verified",
      claimed_by_org_id: ngoOrg.id,
      lease_expires_at: null,
      created_by: coord.id,
      pledges: [
        {
          org_id: corpOrg.id,
          user_id: corpUser.id,
          leg_type: "funding_transport",
          note: "Transport completed on schedule",
          status: "confirmed",
        },
        {
          org_id: ngoOrg.id,
          user_id: ngoUser.id,
          leg_type: "supplies",
          note: "150 water kits delivered",
          status: "confirmed",
        },
        {
          org_id: secOrg.id,
          user_id: coord.id,
          leg_type: "last_mile_delivery",
          note: "Verified by local shelter coordinator",
          status: "confirmed",
        },
      ],
      logs: [
        { event_type: "gap_created", actor: coord, metadata: { source: "field_verification" } },
        { event_type: "lease_claimed", actor: ngoUser, metadata: { lease_hours: 6 } },
        { event_type: "handoff_code_issued", actor: coord, metadata: { expires_in_hours: 6 } },
        { event_type: "handoff_verified", actor: coord, metadata: { custodian_chain: "Warehouse -> Transporter -> Local Coordinator" } },
      ],
    },

    // --- SCENARIO 2: Winter Blanket Drive (Northern Belt) ---
    {
      scenario_id: winter,
      zone_code: "NB-01-S02",
      zone_name: "Northern Rail Station Ward (Synthetic)",
      category: "blankets",
      quantity_needed: 500,
      priority: "critical",
      status: "open",
      claimed_by_org_id: null,
      lease_expires_at: null,
      created_by: coord.id,
      pledges: [],
      logs: [{ event_type: "gap_created", actor: coord, metadata: { source: "cold_wave_assessment" } }],
    },
    {
      scenario_id: winter,
      zone_code: "NB-02-S04",
      zone_name: "Border Union Settlement (Synthetic)",
      category: "thermal_jackets",
      quantity_needed: 220,
      priority: "high",
      status: "partially_committed",
      claimed_by_org_id: corpOrg.id,
      lease_expires_at: hoursFromNow(5),
      created_by: coord.id,
      pledges: [
        {
          org_id: corpOrg.id,
          user_id: corpUser.id,
          leg_type: "funding_transport",
          note: "Overnight highway freight truck sponsored",
          status: "pledged",
        },
      ],
      logs: [
        { event_type: "gap_created", actor: coord, metadata: { source: "cold_wave_assessment" } },
        { event_type: "lease_claimed", actor: corpUser, metadata: { lease_hours: 6 } },
        { event_type: "pledge_added", actor: corpUser, metadata: { leg_type: "funding_transport" } },
      ],
    },
    {
      scenario_id: winter,
      zone_code: "NB-03-S01",
      zone_name: "Riverbank Agricultural Hub (Synthetic)",
      category: "blankets",
      quantity_needed: 350,
      priority: "medium",
      status: "verified",
      claimed_by_org_id: ngoOrg.id,
      lease_expires_at: null,
      created_by: coord.id,
      pledges: [
        {
          org_id: corpOrg.id,
          user_id: corpUser.id,
          leg_type: "funding_transport",
          note: "Freight confirmed",
          status: "confirmed",
        },
        {
          org_id: ngoOrg.id,
          user_id: ngoUser.id,
          leg_type: "supplies",
          note: "350 fleece blankets sourced",
          status: "confirmed",
        },
        {
          org_id: secOrg.id,
          user_id: coord.id,
          leg_type: "last_mile_delivery",
          note: "Distributed via union parishad list",
          status: "confirmed",
        },
      ],
      logs: [
        { event_type: "gap_created", actor: coord, metadata: { source: "cold_wave_assessment" } },
        { event_type: "handoff_verified", actor: coord, metadata: { units_confirmed: 350 } },
      ],
    },

    // --- SCENARIO 3: Rural Mobile Medical Camp ---
    {
      scenario_id: medical,
      zone_code: "RM-01-C01",
      zone_name: "Haor Basin Clinic Point (Synthetic)",
      category: "medical_packs",
      quantity_needed: 160,
      priority: "critical",
      status: "open",
      claimed_by_org_id: null,
      lease_expires_at: null,
      created_by: coord.id,
      pledges: [],
      logs: [{ event_type: "gap_created", actor: coord, metadata: { source: "health_directorate_sync" } }],
    },
    {
      scenario_id: medical,
      zone_code: "RM-02-C03",
      zone_name: "Hilltop Community Post (Synthetic)",
      category: "diagnostic_kits",
      quantity_needed: 85,
      priority: "high",
      status: "coalition_ready",
      claimed_by_org_id: ngoOrg.id,
      lease_expires_at: hoursFromNow(4),
      created_by: coord.id,
      pledges: [
        {
          org_id: corpOrg.id,
          user_id: corpUser.id,
          leg_type: "funding_transport",
          note: "4x4 mobile clinic van + fuel voucher",
          status: "pledged",
        },
        {
          org_id: ngoOrg.id,
          user_id: ngoUser.id,
          leg_type: "supplies",
          note: "85 rapid diagnostic & maternal kits",
          status: "pledged",
        },
        {
          org_id: secOrg.id,
          user_id: coord.id,
          leg_type: "last_mile_delivery",
          note: "Community health clinic reception confirmed",
          status: "pledged",
        },
      ],
      logs: [
        { event_type: "gap_created", actor: coord, metadata: { source: "health_directorate_sync" } },
        { event_type: "lease_claimed", actor: ngoUser, metadata: { lease_hours: 6 } },
        { event_type: "pledge_added", actor: corpUser, metadata: { leg_type: "funding_transport" } },
        { event_type: "pledge_added", actor: ngoUser, metadata: { leg_type: "supplies" } },
        { event_type: "pledge_added", actor: coord, metadata: { leg_type: "last_mile_delivery" } },
      ],
    },
    {
      scenario_id: medical,
      zone_code: "RM-03-C02",
      zone_name: "Coastal Union Sub-Center (Synthetic)",
      category: "cold_chain_boxes",
      quantity_needed: 40,
      priority: "medium",
      status: "open",
      claimed_by_org_id: null,
      lease_expires_at: null,
      created_by: coord.id,
      pledges: [],
      logs: [{ event_type: "gap_created", actor: coord, metadata: { source: "health_directorate_sync" } }],
    },
  ];

  for (const def of gapDefinitions) {
    const { pledges, logs, handoff_secret_hash: handoffSecretHash, ...gapRow } = def;
    const { data: insertedGap, error: gapErr } = await supabase
      .from("gaps")
      .insert(gapRow)
      .select("id")
      .single();
    if (gapErr) throw new Error(`Failed inserting gap ${def.zone_code}: ${gapErr.message}`);

    if (handoffSecretHash) {
      // Service-role-only RPC writes into app_private.gap_handoff_secrets
      const { error: secretErr } = await supabase.rpc("seed_gap_handoff_secret", {
        p_gap_id: insertedGap.id,
        p_code_hash: handoffSecretHash,
        p_expires_at: def.handoff_expires_at,
        p_issued_by: coord.id,
      });
      if (secretErr) throw new Error(`Failed storing handoff secret for ${def.zone_code}: ${secretErr.message}`);
    }

    if (pledges.length > 0) {
      const { error: pledgeErr } = await supabase.from("coalition_pledges").insert(
        pledges.map((p) => ({ ...p, gap_id: insertedGap.id }))
      );
      if (pledgeErr) throw new Error(`Failed inserting pledges for ${def.zone_code}: ${pledgeErr.message}`);
    }

    // Skip manual `gap_created` rows when PostgreSQL trigger `trg_gaps_log_created` already recorded one
    const { data: existingCreatedLogs } = await supabase
      .from("handoff_logs")
      .select("id")
      .eq("gap_id", insertedGap.id)
      .eq("event_type", "gap_created")
      .limit(1);

    const hasTriggerCreatedLog = (existingCreatedLogs ?? []).length > 0;
    const logsToInsert = hasTriggerCreatedLog
      ? logs.filter((l) => l.event_type !== "gap_created")
      : logs;

    if (logsToInsert.length > 0) {
      const { error: logErr } = await supabase.from("handoff_logs").insert(
        logsToInsert.map((l) => ({
          gap_id: insertedGap.id,
          actor_id: l.actor.id,
          actor_org_id: l.actor.org_id,
          event_type: l.event_type,
          metadata: l.metadata,
        }))
      );
      if (logErr) throw new Error(`Failed inserting logs for ${def.zone_code}: ${logErr.message}`);
    }
  }

  console.log(`Seeded ${gapDefinitions.length} synthetic gaps across 3 scenarios.`);
}

async function main() {
  console.log("Seeding CoalitionHub synthetic data...");
  const orgMap = await upsertOrganizations();
  console.log(`Upserted ${orgMap.size} organizations.`);

  const userMap = await upsertDemoUsers(orgMap);
  console.log(`Upserted ${userMap.size} RBAC demo users.`);

  const scenarioMap = await upsertScenarios();
  console.log(`Upserted ${scenarioMap.size} scenarios.`);

  await seedSyntheticGaps(scenarioMap, orgMap, userMap);
  console.log("Seed complete! Demo logins:");
  for (const u of DEMO_USERS) {
    console.log(`  [${u.role.padEnd(11)}] ${u.email} / ${u.password}`);
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
