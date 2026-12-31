-- CoalitionHub Initial Schema (UN SDG 17, Target 17.17)
-- Multi-organization partnership & resource clearinghouse
-- All tables enforce Row-Level Security (RLS).

create extension if not exists pgcrypto;

-- 1. Organizations (public, private, civil_society)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sector text not null check (sector in ('public', 'private', 'civil_society')),
  created_at timestamptz not null default now()
);

-- 2. Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid references public.organizations(id) on delete set null,
  role text not null check (role in ('admin', 'coordinator', 'partner')),
  full_name text not null,
  email text not null,
  created_at timestamptz not null default now()
);

-- 3. Scenarios (scenario-agnostic presets, 100% synthetic by default)
create table if not exists public.scenarios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  is_synthetic boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Gaps (core regional need/resource unit)
create table if not exists public.gaps (
  id uuid primary key default gen_random_uuid(),
  scenario_id uuid not null references public.scenarios(id) on delete cascade,
  zone_code text not null,
  zone_name text not null,
  category text not null,
  quantity_needed integer not null check (quantity_needed > 0),
  priority text not null check (priority in ('critical', 'high', 'medium')) default 'high',
  status text not null check (status in ('open', 'partially_committed', 'coalition_ready', 'in_transit', 'verified')) default 'open',
  claimed_by_org_id uuid references public.organizations(id) on delete set null,
  lease_expires_at timestamptz,
  handoff_code_hash text,
  handoff_expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 5. Coalition Pledges (split multi-org fulfillment legs)
create table if not exists public.coalition_pledges (
  id uuid primary key default gen_random_uuid(),
  gap_id uuid not null references public.gaps(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  leg_type text not null check (leg_type in ('funding_transport', 'supplies', 'last_mile_delivery')),
  note text,
  status text not null check (status in ('pledged', 'dispatched', 'confirmed')) default 'pledged',
  created_at timestamptz not null default now(),
  unique (gap_id, leg_type)
);

-- 6. Handoff Logs (append-only audit trail)
create table if not exists public.handoff_logs (
  id uuid primary key default gen_random_uuid(),
  gap_id uuid not null references public.gaps(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_org_id uuid references public.organizations(id) on delete set null,
  event_type text not null check (
    event_type in (
      'gap_created',
      'lease_claimed',
      'lease_released',
      'pledge_added',
      'handoff_code_issued',
      'handoff_verified'
    )
  ),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_gaps_scenario_status_zone
  on public.gaps (scenario_id, status, zone_code);

create index if not exists idx_gaps_lease_expires
  on public.gaps (lease_expires_at)
  where lease_expires_at is not null;

create index if not exists idx_pledges_gap
  on public.coalition_pledges (gap_id);

create index if not exists idx_handoff_logs_gap
  on public.handoff_logs (gap_id, created_at desc);

create index if not exists idx_profiles_org
  on public.profiles (org_id);

create index if not exists idx_gaps_claimed_by_org
  on public.gaps (claimed_by_org_id);

create index if not exists idx_gaps_created_by
  on public.gaps (created_by);

create index if not exists idx_pledges_org
  on public.coalition_pledges (org_id);

create index if not exists idx_pledges_user
  on public.coalition_pledges (user_id);

create index if not exists idx_handoff_logs_actor
  on public.handoff_logs (actor_id);

create index if not exists idx_handoff_logs_actor_org
  on public.handoff_logs (actor_org_id);

-- Updated-at trigger for gaps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_gaps_updated_at on public.gaps;
create trigger trg_gaps_updated_at
  before update on public.gaps
  for each row
  execute function public.set_updated_at();

-- Helper function for RLS role lookup (security definer avoids recursive RLS checks)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select org_id from public.profiles where id = auth.uid();
$$;

-- Enable Row-Level Security on EVERY table
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.scenarios enable row level security;
alter table public.gaps enable row level security;
alter table public.coalition_pledges enable row level security;
alter table public.handoff_logs enable row level security;

-- RLS Policies: organizations
drop policy if exists "Authenticated users can read organizations" on public.organizations;
create policy "Authenticated users can read organizations"
  on public.organizations for select
  to authenticated
  using (true);

drop policy if exists "Admins can manage organizations" on public.organizations;
create policy "Admins can manage organizations"
  on public.organizations for all
  to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- RLS Policies: profiles
drop policy if exists "Authenticated users can read profiles" on public.profiles;
create policy "Authenticated users can read profiles"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Admins can manage profiles" on public.profiles;
create policy "Admins can manage profiles"
  on public.profiles for all
  to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- RLS Policies: scenarios
drop policy if exists "Authenticated users can read scenarios" on public.scenarios;
create policy "Authenticated users can read scenarios"
  on public.scenarios for select
  to authenticated
  using (true);

drop policy if exists "Admins can manage scenarios" on public.scenarios;
create policy "Admins can manage scenarios"
  on public.scenarios for all
  to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- RLS Policies: gaps
drop policy if exists "Authenticated users can read gaps" on public.gaps;
create policy "Authenticated users can read gaps"
  on public.gaps for select
  to authenticated
  using (true);

drop policy if exists "Coordinators and admins can create gaps" on public.gaps;
create policy "Coordinators and admins can create gaps"
  on public.gaps for insert
  to authenticated
  with check (public.current_user_role() in ('admin', 'coordinator'));

drop policy if exists "Authorized roles can update gaps" on public.gaps;
create policy "Authorized roles can update gaps"
  on public.gaps for update
  to authenticated
  using (
    public.current_user_role() in ('admin', 'coordinator')
    or (
      public.current_user_role() = 'partner'
      and (
        claimed_by_org_id = public.current_user_org_id()
        or claimed_by_org_id is null
        or lease_expires_at <= now()
      )
    )
  )
  with check (
    public.current_user_role() in ('admin', 'coordinator', 'partner')
  );

drop policy if exists "Admins can delete gaps" on public.gaps;
create policy "Admins can delete gaps"
  on public.gaps for delete
  to authenticated
  using (public.current_user_role() = 'admin');

-- RLS Policies: coalition_pledges
drop policy if exists "Authenticated users can read pledges" on public.coalition_pledges;
create policy "Authenticated users can read pledges"
  on public.coalition_pledges for select
  to authenticated
  using (true);

drop policy if exists "Partners, coordinators, and admins can create pledges" on public.coalition_pledges;
create policy "Partners, coordinators, and admins can create pledges"
  on public.coalition_pledges for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      public.current_user_role() = 'admin'
      or org_id = public.current_user_org_id()
    )
  );

drop policy if exists "Admins and pledge org members can update pledges" on public.coalition_pledges;
create policy "Admins and pledge org members can update pledges"
  on public.coalition_pledges for update
  to authenticated
  using (
    public.current_user_role() in ('admin', 'coordinator')
    or org_id = public.current_user_org_id()
  )
  with check (
    public.current_user_role() in ('admin', 'coordinator')
    or org_id = public.current_user_org_id()
  );

-- RLS Policies: handoff_logs (append-only: SELECT and INSERT only, never UPDATE/DELETE)
drop policy if exists "Authenticated users can read handoff logs" on public.handoff_logs;
create policy "Authenticated users can read handoff logs"
  on public.handoff_logs for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can append handoff logs" on public.handoff_logs;
create policy "Authenticated users can append handoff logs"
  on public.handoff_logs for insert
  to authenticated
  with check (actor_id = (select auth.uid()));

-- Atomic Claim-Lease RPC (PostgreSQL FOR UPDATE row lock)
create or replace function public.claim_gap_lease(
  p_gap_id uuid,
  p_org_id uuid,
  p_actor_id uuid,
  p_lease_hours integer default 6
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gap public.gaps%rowtype;
  v_actor public.profiles%rowtype;
  v_next_gap jsonb;
  v_new_expiry timestamptz;
  v_safe_hours integer;
begin
  -- Verify caller identity and organization membership
  if auth.uid() is null or auth.uid() <> p_actor_id then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Authentication required');
  end if;

  select * into v_actor from public.profiles where id = auth.uid();
  if not found or (v_actor.role <> 'admin' and v_actor.org_id is distinct from p_org_id) then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Organization mismatch');
  end if;

  v_safe_hours := greatest(1, least(coalesce(p_lease_hours, 6), 48));

  -- Lock target row to prevent race conditions
  select * into v_gap from public.gaps where id = p_gap_id for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 404, 'message', 'Gap not found');
  end if;

  if v_gap.status = 'verified' or v_gap.status = 'in_transit' then
    return jsonb_build_object(
      'ok', false,
      'code', 409,
      'message', 'Gap already in transit or verified'
    );
  end if;

  -- Block if actively leased by another organization
  if v_gap.claimed_by_org_id is not null
     and v_gap.claimed_by_org_id <> p_org_id
     and v_gap.lease_expires_at > now() then

    select jsonb_build_object(
      'id', g.id,
      'zone_code', g.zone_code,
      'zone_name', g.zone_name,
      'category', g.category,
      'priority', g.priority,
      'quantity_needed', g.quantity_needed
    )
    into v_next_gap
    from public.gaps g
    where g.scenario_id = v_gap.scenario_id
      and g.id <> v_gap.id
      and g.status not in ('verified', 'in_transit')
      and (
        g.claimed_by_org_id is null
        or g.lease_expires_at is null
        or g.lease_expires_at <= now()
      )
    order by
      case g.priority
        when 'critical' then 1
        when 'high' then 2
        else 3
      end asc,
      g.created_at asc
    limit 1;

    return jsonb_build_object(
      'ok', false,
      'code', 409,
      'message', 'Gap is currently locked by another organization',
      'lease_expires_at', v_gap.lease_expires_at,
      'claimed_by_org_id', v_gap.claimed_by_org_id,
      'suggested_next_gap', v_next_gap
    );
  end if;

  v_new_expiry := now() + make_interval(hours => v_safe_hours);

  -- Grant or renew lease
  update public.gaps
  set claimed_by_org_id = p_org_id,
      lease_expires_at = v_new_expiry,
      status = case when status = 'open' then 'partially_committed' else status end,
      updated_at = now()
  where id = p_gap_id;

  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (
    p_gap_id,
    p_actor_id,
    p_org_id,
    'lease_claimed',
    jsonb_build_object(
      'lease_hours', v_safe_hours,
      'lease_expires_at', v_new_expiry,
      'renewed', (v_gap.claimed_by_org_id = p_org_id)
    )
  );

  return jsonb_build_object(
    'ok', true,
    'code', 200,
    'gap_id', p_gap_id,
    'lease_expires_at', v_new_expiry
  );
end;
$$;

-- Atomic Lease Release RPC (for Admin / Coordinator / Lease Owner)
create or replace function public.release_gap_lease(
  p_gap_id uuid,
  p_actor_id uuid,
  p_reason text default 'manual_release'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gap public.gaps%rowtype;
  v_actor public.profiles%rowtype;
  v_pledge_count integer;
begin
  if auth.uid() is null or auth.uid() <> p_actor_id then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Authentication required');
  end if;

  select * into v_actor from public.profiles where id = p_actor_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Profile not found');
  end if;

  select * into v_gap from public.gaps where id = p_gap_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 404, 'message', 'Gap not found');
  end if;

  if v_gap.status = 'verified' then
    return jsonb_build_object('ok', false, 'code', 409, 'message', 'Cannot release a verified gap');
  end if;

  if v_actor.role not in ('admin', 'coordinator')
     and v_gap.claimed_by_org_id is distinct from v_actor.org_id then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Not authorized to release this lease');
  end if;

  select count(*) into v_pledge_count
  from public.coalition_pledges
  where gap_id = p_gap_id;

  update public.gaps
  set claimed_by_org_id = null,
      lease_expires_at = null,
      status = case
        when status = 'in_transit' then 'in_transit'
        when v_pledge_count >= 3 then 'coalition_ready'
        when v_pledge_count > 0 then 'partially_committed'
        else 'open'
      end,
      updated_at = now()
  where id = p_gap_id;

  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (
    p_gap_id,
    p_actor_id,
    v_actor.org_id,
    'lease_released',
    jsonb_build_object(
      'reason', coalesce(p_reason, 'manual_release'),
      'previous_org_id', v_gap.claimed_by_org_id
    )
  );

  return jsonb_build_object('ok', true, 'code', 200, 'gap_id', p_gap_id);
end;
$$;

-- Revoke default PUBLIC/anon execute on SECURITY DEFINER functions (defense in depth)
revoke all on function public.current_user_role() from public, anon;
revoke all on function public.current_user_org_id() from public, anon;
revoke all on function public.claim_gap_lease(uuid, uuid, uuid, integer) from public, anon;
revoke all on function public.release_gap_lease(uuid, uuid, text) from public, anon;

grant execute on function public.current_user_role() to authenticated;
grant execute on function public.current_user_org_id() to authenticated;
grant execute on function public.claim_gap_lease(uuid, uuid, uuid, integer) to authenticated;
grant execute on function public.release_gap_lease(uuid, uuid, text) to authenticated;

-- Explicit table grants for authenticated Data API access (RLS policies enforce row-level rules)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.organizations to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.scenarios to authenticated;
grant select, insert, update, delete on public.gaps to authenticated;
grant select, insert, update on public.coalition_pledges to authenticated;
grant select, insert on public.handoff_logs to authenticated;

-- Enable Supabase Realtime for live Zone Coverage Matrix updates
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.gaps;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.coalition_pledges;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.handoff_logs;
    exception when duplicate_object then null;
    end;
  end if;
end $$;
