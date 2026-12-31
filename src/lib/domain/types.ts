export type Sector = "public" | "private" | "civil_society";
export type UserRole = "admin" | "coordinator" | "partner";
export type GapPriority = "critical" | "high" | "medium";
export type GapStatus =
  | "open"
  | "partially_committed"
  | "coalition_ready"
  | "in_transit"
  | "verified";
export type LegType = "funding_transport" | "supplies" | "last_mile_delivery";
export type PledgeStatus = "pledged" | "dispatched" | "confirmed";
export type HandoffEventType =
  | "gap_created"
  | "lease_claimed"
  | "lease_released"
  | "pledge_added"
  | "handoff_code_issued"
  | "handoff_verified";

export interface Organization {
  id: string;
  name: string;
  sector: Sector;
  created_at: string;
}

export interface Profile {
  id: string;
  org_id: string | null;
  role: UserRole;
  full_name: string;
  email: string;
  created_at: string;
  organization?: Organization | null;
}

export interface Scenario {
  id: string;
  slug: string;
  title: string;
  description: string;
  is_synthetic: boolean;
  created_at: string;
}

export interface CoalitionPledge {
  id: string;
  gap_id: string;
  org_id: string;
  user_id: string;
  leg_type: LegType;
  note: string | null;
  status: PledgeStatus;
  created_at: string;
  organization?: Pick<Organization, "id" | "name" | "sector"> | null;
  profile?: Pick<Profile, "id" | "full_name" | "role"> | null;
}

export interface HandoffLog {
  id: string;
  gap_id: string;
  actor_id: string | null;
  actor_org_id: string | null;
  event_type: HandoffEventType;
  metadata: Record<string, unknown>;
  prev_hash?: string | null;
  entry_hash?: string | null;
  created_at: string;
  actor?: Pick<Profile, "id" | "full_name" | "role"> | null;
  actor_org?: Pick<Organization, "id" | "name" | "sector"> | null;
}

export interface Gap {
  id: string;
  scenario_id: string;
  zone_code: string;
  zone_name: string;
  category: string;
  quantity_needed: number;
  priority: GapPriority;
  status: GapStatus;
  claimed_by_org_id: string | null;
  lease_expires_at: string | null;
  handoff_expires_at: string | null;
  created_by: string | null;
  updated_at: string;
  created_at: string;
}

export interface GapWithRelations extends Gap {
  scenario?: Pick<Scenario, "id" | "slug" | "title" | "is_synthetic"> | null;
  claimed_by_org?: Pick<Organization, "id" | "name" | "sector"> | null;
  coalition_pledges?: CoalitionPledge[];
}

export interface FourWRow {
  who: string;
  sectors: string;
  what: string;
  quantity: number;
  where: string;
  zone_code: string;
  when: string;
  status: GapStatus;
  priority: GapPriority;
  scenario: string;
  coalition_legs_filled: string;
  lease_status: string;
}
