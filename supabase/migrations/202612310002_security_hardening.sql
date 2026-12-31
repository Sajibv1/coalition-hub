-- CoalitionHub Security Hardening Migration
-- Addresses RLS bypass on gaps, atomic pledge/handoff RPCs, server-side
-- append-only handoff_logs protection, and database-anchored SHA-256 hash chaining.
-- Fully idempotent and safe to re-run without destructive DROP statements.

create extension if not exists pgcrypto;

-- 1. Add DB-anchored hash-chain columns on handoff_logs for genuine tamper detection
alter table public.handoff_logs
  add column if not exists prev_hash text,
  add column if not exists entry_hash text;

-- Lock handoff_logs hash-chain trigger (computes SHA-256 over previous log entry + payload)
create or replace function public.compute_handoff_log_hash()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_prev text;
  v_payload text;
begin
  -- Serialize hash-chain appends per gap_id
  perform pg_advisory_xact_lock(hashtext(new.gap_id::text));

  select l.entry_hash into v_prev
  from public.handoff_logs l
  where l.gap_id = new.gap_id
    and l.entry_hash is not null
  order by l.created_at desc, l.id desc
  limit 1;

  if v_prev is null then
    v_prev := repeat('0', 64);
  end if;

  new.prev_hash := v_prev;
  v_payload := concat_ws(
    '|',
    new.prev_hash,
    new.id::text,
    new.gap_id::text,
    new.event_type,
    coalesce(new.actor_id::text, ''),
    coalesce(new.actor_org_id::text, ''),
    coalesce(new.metadata::text, '{}')
  );
  new.entry_hash := encode(extensions.digest(v_payload, 'sha256'), 'hex');
  return new;
end;
$$;

create or replace trigger trg_handoff_logs_hash_chain
  before insert on public.handoff_logs
  for each row
  execute function public.compute_handoff_log_hash();

-- Backfill existing rows that predate hash-chain columns
do $$
declare
  v_gap record;
  v_row record;
  v_prev text;
  v_payload text;
  v_hash text;
begin
  for v_gap in select distinct gap_id from public.handoff_logs where entry_hash is null loop
    v_prev := repeat('0', 64);
    for v_row in
      select * from public.handoff_logs
      where gap_id = v_gap.gap_id
      order by created_at asc, id asc
    loop
      v_payload := concat_ws(
        '|',
        v_prev,
        v_row.id::text,
        v_row.gap_id::text,
        v_row.event_type,
        coalesce(v_row.actor_id::text, ''),
        coalesce(v_row.actor_org_id::text, ''),
        coalesce(v_row.metadata::text, '{}')
      );
      v_hash := encode(extensions.digest(v_payload, 'sha256'), 'hex');
      update public.handoff_logs
      set prev_hash = v_prev, entry_hash = v_hash
      where id = v_row.id;
      v_prev := v_hash;
    end loop;
  end loop;
end $$;

-- 2. Automatically record gap_created inside PostgreSQL (so clients never need direct INSERT on handoff_logs)
create or replace function public.log_gap_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
begin
  if new.created_by is not null then
    select org_id into v_org_id from public.profiles where id = new.created_by;
  end if;

  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (
    new.id,
    new.created_by,
    v_org_id,
    'gap_created',
    jsonb_build_object(
      'zone_code', new.zone_code,
      'category', new.category,
      'quantity_needed', new.quantity_needed,
      'priority', new.priority
    )
  );
  return new;
end;
$$;

create or replace trigger trg_gaps_log_created
  after insert on public.gaps
  for each row
  execute function public.log_gap_created();

-- 3. Lock down direct table mutations that previously allowed PostgREST bypasses:
--    a) Only admins may directly UPDATE gaps (all partner/coordinator state transitions MUST go through RPCs)
alter policy "Authorized roles can update gaps"
  on public.gaps
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

--    b) Block direct client INSERT on handoff_logs (only SECURITY DEFINER RPCs & triggers append audit logs)
alter policy "Authenticated users can append handoff logs"
  on public.handoff_logs
  with check (false);

--    c) Block direct client INSERT/UPDATE on coalition_pledges (pledges must go through pledge_coalition_leg RPC)
--       Handles both the clean policy name and any legacy 63-byte truncated identifier without DROP statements.
do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'coalition_pledges'
      and policyname = 'Partners, coordinators, and admins can create pledges'
  ) then
    execute 'alter policy "Partners, coordinators, and admins can create pledges" on public.coalition_pledges with check (false)';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'coalition_pledges'
      and policyname = 'Partners, coordinators, and admins can create pledges for their'
  ) then
    execute 'alter policy "Partners, coordinators, and admins can create pledges for their" on public.coalition_pledges with check (false)';
  end if;
end $$;

alter policy "Admins and pledge org members can update pledges"
  on public.coalition_pledges
  using (false)
  with check (false);

-- 4. Harden release_gap_lease so in_transit gaps cannot be stranded with null owner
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

  if v_gap.status = 'verified' or v_gap.status = 'in_transit' then
    return jsonb_build_object('ok', false, 'code', 409, 'message', 'Cannot release a gap that is in transit or verified');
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

-- 5. Atomic Coalition Leg Pledge RPC (FOR UPDATE lock + pledge insert + status recomputation + log)
create or replace function public.pledge_coalition_leg(
  p_gap_id uuid,
  p_leg_type text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor public.profiles%rowtype;
  v_gap public.gaps%rowtype;
  v_pledge_id uuid;
  v_pledge_count integer;
  v_has_active_lease boolean;
  v_next_status text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'code', 401, 'message', 'Authentication required');
  end if;

  select * into v_actor from public.profiles where id = auth.uid();
  if not found or v_actor.role not in ('admin', 'coordinator', 'partner') then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Forbidden');
  end if;

  if v_actor.org_id is null then
    return jsonb_build_object('ok', false, 'code', 400, 'message', 'Profile must belong to an organization');
  end if;

  if p_leg_type not in ('funding_transport', 'supplies', 'last_mile_delivery') then
    return jsonb_build_object('ok', false, 'code', 400, 'message', 'Invalid coalition leg type');
  end if;

  select * into v_gap from public.gaps where id = p_gap_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 404, 'message', 'Gap not found');
  end if;

  if v_gap.status in ('verified', 'in_transit') then
    return jsonb_build_object('ok', false, 'code', 409, 'message', 'Cannot pledge new legs after a gap is in transit or verified');
  end if;

  begin
    insert into public.coalition_pledges (gap_id, org_id, user_id, leg_type, note, status)
    values (p_gap_id, v_actor.org_id, v_actor.id, p_leg_type, nullif(trim(coalesce(p_note, '')), ''), 'pledged')
    returning id into v_pledge_id;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 409, 'message', 'This coalition leg has already been pledged by an organization');
  end;

  select count(distinct leg_type) into v_pledge_count
  from public.coalition_pledges
  where gap_id = p_gap_id;

  v_has_active_lease := (v_gap.claimed_by_org_id is not null and v_gap.lease_expires_at > now());

  if v_pledge_count >= 3 then
    v_next_status := 'coalition_ready';
  elsif v_pledge_count > 0 or v_has_active_lease then
    v_next_status := 'partially_committed';
  else
    v_next_status := 'open';
  end if;

  update public.gaps
  set status = v_next_status,
      updated_at = now()
  where id = p_gap_id;

  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (
    p_gap_id,
    v_actor.id,
    v_actor.org_id,
    'pledge_added',
    jsonb_build_object(
      'leg_type', p_leg_type,
      'note', nullif(trim(coalesce(p_note, '')), ''),
      'next_status', v_next_status,
      'total_legs_filled', v_pledge_count
    )
  );

  return jsonb_build_object(
    'ok', true,
    'code', 201,
    'pledge_id', v_pledge_id,
    'gap_status', v_next_status,
    'total_legs_filled', v_pledge_count
  );
end;
$$;

-- 6. Atomic Handoff Issue RPC (requires active lease for partners, FOR UPDATE lock)
create or replace function public.issue_gap_handoff(
  p_gap_id uuid,
  p_code_hash text,
  p_expires_hours integer default 6,
  p_custodian_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor public.profiles%rowtype;
  v_gap public.gaps%rowtype;
  v_safe_hours integer;
  v_expires_at timestamptz;
  v_has_active_own_lease boolean;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'code', 401, 'message', 'Authentication required');
  end if;

  select * into v_actor from public.profiles where id = auth.uid();
  if not found or v_actor.role not in ('admin', 'coordinator', 'partner') then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Forbidden');
  end if;

  if p_code_hash is null or length(p_code_hash) <> 64 then
    return jsonb_build_object('ok', false, 'code', 400, 'message', 'Invalid handoff hash');
  end if;

  select * into v_gap from public.gaps where id = p_gap_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 404, 'message', 'Gap not found');
  end if;

  v_has_active_own_lease := (
    v_actor.org_id is not null
    and v_gap.claimed_by_org_id = v_actor.org_id
    and v_gap.lease_expires_at is not null
    and v_gap.lease_expires_at > now()
  );

  if v_actor.role not in ('admin', 'coordinator') and not v_has_active_own_lease then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Only coordinators, admins, or the active lease holder can issue a dispatch code');
  end if;

  if v_gap.status = 'verified' then
    return jsonb_build_object('ok', false, 'code', 409, 'message', 'Gap is already verified');
  end if;

  if v_gap.status = 'open' then
    return jsonb_build_object('ok', false, 'code', 409, 'message', 'Claim a lease or pledge a coalition leg before dispatching');
  end if;

  v_safe_hours := greatest(1, least(coalesce(p_expires_hours, 6), 48));
  v_expires_at := now() + make_interval(hours => v_safe_hours);

  update public.gaps
  set status = 'in_transit',
      handoff_code_hash = p_code_hash,
      handoff_expires_at = v_expires_at,
      updated_at = now()
  where id = p_gap_id;

  update public.coalition_pledges
  set status = 'dispatched'
  where gap_id = p_gap_id
    and status = 'pledged';

  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (
    p_gap_id,
    v_actor.id,
    v_actor.org_id,
    'handoff_code_issued',
    jsonb_build_object(
      'expires_at', v_expires_at,
      'expires_hours', v_safe_hours,
      'custodian_chain', 'Warehouse -> Transporter -> Local Coordinator',
      'note', nullif(trim(coalesce(p_custodian_note, '')), '')
    )
  );

  return jsonb_build_object(
    'ok', true,
    'code', 200,
    'gap_status', 'in_transit',
    'handoff_expires_at', v_expires_at
  );
end;
$$;

-- 7. Atomic Handoff Verification RPC (checks status=in_transit, non-null valid expiry, hash match, and org/role auth)
create or replace function public.verify_gap_handoff(
  p_gap_id uuid,
  p_expected_hash text,
  p_custodian_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor public.profiles%rowtype;
  v_gap public.gaps%rowtype;
  v_is_coalition_partner boolean;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'code', 401, 'message', 'Authentication required');
  end if;

  select * into v_actor from public.profiles where id = auth.uid();
  if not found or v_actor.role not in ('admin', 'coordinator', 'partner') then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Forbidden');
  end if;

  select * into v_gap from public.gaps where id = p_gap_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 404, 'message', 'Gap not found');
  end if;

  if v_gap.status = 'verified' then
    return jsonb_build_object('ok', false, 'code', 409, 'message', 'This handoff has already been verified');
  end if;

  if v_gap.status <> 'in_transit' then
    return jsonb_build_object('ok', false, 'code', 409, 'message', 'Gap must be in transit before verifying physical handoff');
  end if;

  select exists(
    select 1 from public.coalition_pledges
    where gap_id = p_gap_id and org_id = v_actor.org_id
  ) into v_is_coalition_partner;

  if v_actor.role not in ('admin', 'coordinator')
     and not v_is_coalition_partner
     and v_gap.claimed_by_org_id is distinct from v_actor.org_id then
    return jsonb_build_object('ok', false, 'code', 403, 'message', 'Only coordinators, admins, or participating coalition organizations can verify arrival');
  end if;

  if v_gap.handoff_code_hash is null or v_gap.handoff_expires_at is null then
    return jsonb_build_object('ok', false, 'code', 400, 'message', 'No active handoff code has been issued for this gap');
  end if;

  if v_gap.handoff_expires_at <= now() then
    return jsonb_build_object('ok', false, 'code', 400, 'message', 'Handoff code has expired. Issue a fresh code.');
  end if;

  if p_expected_hash is distinct from v_gap.handoff_code_hash then
    return jsonb_build_object('ok', false, 'code', 400, 'message', 'Verification code does not match');
  end if;

  update public.gaps
  set status = 'verified',
      handoff_code_hash = null,
      handoff_expires_at = null,
      lease_expires_at = null,
      updated_at = now()
  where id = p_gap_id;

  update public.coalition_pledges
  set status = 'confirmed'
  where gap_id = p_gap_id;

  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (
    p_gap_id,
    v_actor.id,
    v_actor.org_id,
    'handoff_verified',
    jsonb_build_object(
      'verified_by_role', v_actor.role,
      'custodian_chain', 'Warehouse -> Transporter -> Local Coordinator',
      'note', nullif(trim(coalesce(p_custodian_note, '')), '')
    )
  );

  return jsonb_build_object(
    'ok', true,
    'code', 200,
    'gap_status', 'verified',
    'message', 'Physical handoff verified and recorded in append-only audit log.'
  );
end;
$$;

revoke all on function public.compute_handoff_log_hash() from public, anon, authenticated;
revoke all on function public.log_gap_created() from public, anon, authenticated;
revoke all on function public.pledge_coalition_leg(uuid, text, text) from public, anon;
revoke all on function public.issue_gap_handoff(uuid, text, integer, text) from public, anon;
revoke all on function public.verify_gap_handoff(uuid, text, text) from public, anon;

grant execute on function public.pledge_coalition_leg(uuid, text, text) to authenticated;
grant execute on function public.issue_gap_handoff(uuid, text, integer, text) to authenticated;
grant execute on function public.verify_gap_handoff(uuid, text, text) to authenticated;
