/**
 * Shared PostgREST select fragments.
 *
 * Every gap query lists columns explicitly (no `select("*")`) so a future
 * sensitive column can never leak to clients by accident. Handoff code hashes
 * live in the private `gap_handoff_secrets` table, which has no client grants.
 */
export const GAP_COLUMNS = [
  "id",
  "scenario_id",
  "zone_code",
  "zone_name",
  "category",
  "quantity_needed",
  "priority",
  "status",
  "claimed_by_org_id",
  "lease_expires_at",
  "handoff_expires_at",
  "created_by",
  "updated_at",
  "created_at",
].join(", ");

const ORG_SUMMARY = "id, name, sector";

export const GAP_WITH_RELATIONS_SELECT = `
  ${GAP_COLUMNS},
  scenario:scenarios(id, slug, title, is_synthetic),
  claimed_by_org:organizations!gaps_claimed_by_org_id_fkey(${ORG_SUMMARY}),
  coalition_pledges(
    id, gap_id, org_id, user_id, leg_type, note, status, created_at,
    organization:organizations(${ORG_SUMMARY})
  )
`;

export const GAP_WITH_CLAIMANT_SELECT = `
  ${GAP_COLUMNS},
  claimed_by_org:organizations!gaps_claimed_by_org_id_fkey(${ORG_SUMMARY})
`;

export const HANDOFF_LOG_WITH_ACTORS_SELECT = `
  id, gap_id, actor_id, actor_org_id, event_type, metadata, prev_hash, entry_hash, created_at,
  actor:profiles(id, full_name, role),
  actor_org:organizations(${ORG_SUMMARY})
`;

export const SCENARIO_COLUMNS = "id, slug, title, description, is_synthetic, created_at";
export const ORGANIZATION_COLUMNS = "id, name, sector, created_at";

export const PLEDGE_WITH_ORG_SELECT = `
  id, gap_id, org_id, user_id, leg_type, note, status, created_at,
  organization:organizations(${ORG_SUMMARY})
`;

export const DEFAULT_GAP_PAGE_SIZE = 200;
export const MAX_GAP_PAGE_SIZE = 500;
