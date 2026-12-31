-- CoalitionHub 100% Synthetic Seed Data (UN SDG 17, Target 17.17)
-- Seeds 4 organizations, 4 pre-created RBAC demo accounts, 3 scenario presets,
-- 13 synthetic regional gaps, multi-sector coalition pledges, and append-only handoff logs.
-- Zero real personal data.
-- Run AFTER all three migrations in supabase/migrations/.

do $$
declare
  v_org_sec uuid;
  v_org_ngo uuid;
  v_org_corp uuid;
  v_org_vol uuid;

  v_uid_admin uuid := '11111111-1111-4111-8111-111111111101';
  v_uid_coord uuid := '11111111-1111-4111-8111-111111111102';
  v_uid_ngo   uuid := '11111111-1111-4111-8111-111111111103';
  v_uid_corp  uuid := '11111111-1111-4111-8111-111111111104';

  v_sc_monsoon uuid;
  v_sc_winter  uuid;
  v_sc_medical uuid;

  v_gap_id uuid;
  v_existing_gaps integer;
  v_demo_code_hash text := encode(extensions.digest('CH-7492', 'sha256'), 'hex');
begin
  -- 1. Organizations
  insert into public.organizations (name, sector)
  values
    ('District Coordination Secretariat (Synthetic)', 'public'),
    ('Delta Civil Relief Network (Synthetic)', 'civil_society'),
    ('Apex Logistics & CSR Corp (Synthetic)', 'private'),
    ('Civic Youth Response Brigade (Synthetic)', 'civil_society')
  on conflict (name) do nothing;

  select id into v_org_sec  from public.organizations where name = 'District Coordination Secretariat (Synthetic)';
  select id into v_org_ngo  from public.organizations where name = 'Delta Civil Relief Network (Synthetic)';
  select id into v_org_corp from public.organizations where name = 'Apex Logistics & CSR Corp (Synthetic)';
  select id into v_org_vol  from public.organizations where name = 'Civic Youth Response Brigade (Synthetic)';

  -- 2. Pre-created RBAC Demo Auth Users (email confirmed, ready for immediate login)
  -- Admin
  if not exists (select 1 from auth.users where email = 'admin@coalitionhub.demo') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, confirmation_token, recovery_token,
      email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_uid_admin,
      'authenticated',
      'authenticated',
      'admin@coalitionhub.demo',
      extensions.crypt('Spark2026!Admin', extensions.gen_salt('bf')),
      now(), '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Amina Rahman (Demo Admin)","role":"admin"}'::jsonb,
      now(), now()
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at
    ) values (
      gen_random_uuid(), v_uid_admin, v_uid_admin::text, 'email',
      jsonb_build_object('sub', v_uid_admin::text, 'email', 'admin@coalitionhub.demo', 'email_verified', true, 'phone_verified', false),
      now(), now(), now()
    );
  else
    select id into v_uid_admin from auth.users where email = 'admin@coalitionhub.demo';
  end if;

  -- Field Coordinator
  if not exists (select 1 from auth.users where email = 'coordinator@coalitionhub.demo') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, confirmation_token, recovery_token,
      email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_uid_coord,
      'authenticated',
      'authenticated',
      'coordinator@coalitionhub.demo',
      extensions.crypt('Spark2026!Coord', extensions.gen_salt('bf')),
      now(), '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Tariq Hasan (Field Coordinator)","role":"coordinator"}'::jsonb,
      now(), now()
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at
    ) values (
      gen_random_uuid(), v_uid_coord, v_uid_coord::text, 'email',
      jsonb_build_object('sub', v_uid_coord::text, 'email', 'coordinator@coalitionhub.demo', 'email_verified', true, 'phone_verified', false),
      now(), now(), now()
    );
  else
    select id into v_uid_coord from auth.users where email = 'coordinator@coalitionhub.demo';
  end if;

  -- NGO Partner
  if not exists (select 1 from auth.users where email = 'ngo@coalitionhub.demo') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, confirmation_token, recovery_token,
      email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_uid_ngo,
      'authenticated',
      'authenticated',
      'ngo@coalitionhub.demo',
      extensions.crypt('Spark2026!Partner', extensions.gen_salt('bf')),
      now(), '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Nadia Karim (NGO Partner)","role":"partner"}'::jsonb,
      now(), now()
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at
    ) values (
      gen_random_uuid(), v_uid_ngo, v_uid_ngo::text, 'email',
      jsonb_build_object('sub', v_uid_ngo::text, 'email', 'ngo@coalitionhub.demo', 'email_verified', true, 'phone_verified', false),
      now(), now(), now()
    );
  else
    select id into v_uid_ngo from auth.users where email = 'ngo@coalitionhub.demo';
  end if;

  -- Corporate CSR Partner
  if not exists (select 1 from auth.users where email = 'corporate@coalitionhub.demo') then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, confirmation_token, recovery_token,
      email_change_token_new, email_change,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_uid_corp,
      'authenticated',
      'authenticated',
      'corporate@coalitionhub.demo',
      extensions.crypt('Spark2026!Corp', extensions.gen_salt('bf')),
      now(), '', '', '', '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Rafiq Chowdhury (Corporate CSR)","role":"partner"}'::jsonb,
      now(), now()
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at
    ) values (
      gen_random_uuid(), v_uid_corp, v_uid_corp::text, 'email',
      jsonb_build_object('sub', v_uid_corp::text, 'email', 'corporate@coalitionhub.demo', 'email_verified', true, 'phone_verified', false),
      now(), now(), now()
    );
  else
    select id into v_uid_corp from auth.users where email = 'corporate@coalitionhub.demo';
  end if;

  -- 3. Profiles
  insert into public.profiles (id, org_id, role, full_name, email)
  values
    (v_uid_admin, v_org_sec,  'admin',       'Amina Rahman (Demo Admin)',        'admin@coalitionhub.demo'),
    (v_uid_coord, v_org_sec,  'coordinator', 'Tariq Hasan (Field Coordinator)',  'coordinator@coalitionhub.demo'),
    (v_uid_ngo,   v_org_ngo,  'partner',     'Nadia Karim (NGO Partner)',        'ngo@coalitionhub.demo'),
    (v_uid_corp,  v_org_corp, 'partner',     'Rafiq Chowdhury (Corporate CSR)',  'corporate@coalitionhub.demo')
  on conflict (id) do update
    set org_id = excluded.org_id,
        role = excluded.role,
        full_name = excluded.full_name,
        email = excluded.email;

  -- 4. Scenarios
  insert into public.scenarios (slug, title, description, is_synthetic)
  values
    (
      'monsoon-response-synthetic',
      'Monsoon Response (Synthetic District)',
      'Primary demonstration scenario coordinating public offices, corporate logistics fleets, and NGO relief units across 4 synthetic monsoon-affected upazilas.',
      true
    ),
    (
      'winter-blanket-northern',
      'Winter Blanket Drive (Northern Belt)',
      'Secondary scenario demonstrating cross-sector coordination for thermal blankets, transport trucks, and local distribution hubs during cold-wave weeks.',
      true
    ),
    (
      'rural-mobile-medical',
      'Rural Mobile Medical Camp',
      'Secondary scenario coordinating diagnostic kits, mobile clinic vans, and community health workers across hard-to-reach rural clusters.',
      true
    )
  on conflict (slug) do nothing;

  select id into v_sc_monsoon from public.scenarios where slug = 'monsoon-response-synthetic';
  select id into v_sc_winter  from public.scenarios where slug = 'winter-blanket-northern';
  select id into v_sc_medical from public.scenarios where slug = 'rural-mobile-medical';

  -- 5. Synthetic Gaps (idempotent check)
  select count(*) into v_existing_gaps from public.gaps;
  if v_existing_gaps > 0 then
    return;
  end if;

  -- SCENARIO 1: Monsoon Response (Synthetic District, 7 gaps)
  insert into public.gaps (scenario_id, zone_code, zone_name, category, quantity_needed, priority, status, created_by)
  values (v_sc_monsoon, 'UPZ-01-W03', 'Riverbend Ward 03 (Synthetic)', 'water_kits', 250, 'critical', 'open', v_uid_coord)
  returning id into v_gap_id;
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"field_verification"}'::jsonb);

  insert into public.gaps (scenario_id, zone_code, zone_name, category, quantity_needed, priority, status, created_by)
  values (v_sc_monsoon, 'UPZ-01-W05', 'Charland East Cluster (Synthetic)', 'dry_ration_packs', 400, 'critical', 'open', v_uid_coord)
  returning id into v_gap_id;
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"field_verification"}'::jsonb);

  insert into public.gaps (
    scenario_id, zone_code, zone_name, category, quantity_needed, priority, status,
    claimed_by_org_id, lease_expires_at, created_by
  )
  values (
    v_sc_monsoon, 'UPZ-02-W01', 'Lowland Union North (Synthetic)', 'water_kits', 180, 'high', 'partially_committed',
    v_org_ngo, now() + interval '5 hours', v_uid_coord
  )
  returning id into v_gap_id;
  insert into public.coalition_pledges (gap_id, org_id, user_id, leg_type, note, status) values
    (v_gap_id, v_org_ngo, v_uid_ngo, 'supplies', '180 purification kits staged at Warehouse B (synthetic)', 'pledged'),
    (v_gap_id, v_org_corp, v_uid_corp, 'funding_transport', '2 flatbed trucks funded by CSR logistics fleet', 'pledged');
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata) values
    (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"field_verification"}'::jsonb),
    (v_gap_id, v_uid_ngo, v_org_ngo, 'lease_claimed', '{"lease_hours":6}'::jsonb),
    (v_gap_id, v_uid_ngo, v_org_ngo, 'pledge_added', '{"leg_type":"supplies"}'::jsonb),
    (v_gap_id, v_uid_corp, v_org_corp, 'pledge_added', '{"leg_type":"funding_transport"}'::jsonb);

  -- Simulated expired lease example (auto re-opened!)
  insert into public.gaps (
    scenario_id, zone_code, zone_name, category, quantity_needed, priority, status,
    claimed_by_org_id, lease_expires_at, created_by
  )
  values (
    v_sc_monsoon, 'UPZ-02-W04', 'Embankment Sector 04 (Synthetic)', 'shelter_tarps', 120, 'high', 'partially_committed',
    v_org_corp, now() - interval '2 hours', v_uid_coord
  )
  returning id into v_gap_id;
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata) values
    (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"field_verification"}'::jsonb),
    (v_gap_id, v_uid_corp, v_org_corp, 'lease_claimed', '{"lease_hours":6,"note":"simulated_expired_lease"}'::jsonb);

  -- Coalition ready gap (3/3 legs filled)
  insert into public.gaps (
    scenario_id, zone_code, zone_name, category, quantity_needed, priority, status,
    claimed_by_org_id, lease_expires_at, created_by
  )
  values (
    v_sc_monsoon, 'UPZ-03-W02', 'South Canal Crossing (Synthetic)', 'medical_packs', 95, 'critical', 'coalition_ready',
    v_org_ngo, now() + interval '4 hours', v_uid_coord
  )
  returning id into v_gap_id;
  insert into public.coalition_pledges (gap_id, org_id, user_id, leg_type, note, status) values
    (v_gap_id, v_org_corp, v_uid_corp, 'funding_transport', 'Cold-chain van allocated for 08:00 dispatch', 'pledged'),
    (v_gap_id, v_org_ngo, v_uid_ngo, 'supplies', '95 ORS & first-aid packs packed', 'pledged'),
    (v_gap_id, v_org_sec, v_uid_coord, 'last_mile_delivery', 'Union parishad boat crew assigned for canal crossing', 'pledged');
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata) values
    (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"field_verification"}'::jsonb),
    (v_gap_id, v_uid_ngo, v_org_ngo, 'lease_claimed', '{"lease_hours":6}'::jsonb),
    (v_gap_id, v_uid_corp, v_org_corp, 'pledge_added', '{"leg_type":"funding_transport"}'::jsonb),
    (v_gap_id, v_uid_ngo, v_org_ngo, 'pledge_added', '{"leg_type":"supplies"}'::jsonb),
    (v_gap_id, v_uid_coord, v_org_sec, 'pledge_added', '{"leg_type":"last_mile_delivery"}'::jsonb);

  -- In-transit gap with the documented synthetic demo handoff code.
  -- Only its SHA-256 hash is stored, in the private gap_handoff_secrets table
  -- (no client grants). Valid for 30 days so judges can test after the round.
  insert into public.gaps (
    scenario_id, zone_code, zone_name, category, quantity_needed, priority, status,
    claimed_by_org_id, lease_expires_at, handoff_expires_at, created_by
  )
  values (
    v_sc_monsoon, 'UPZ-03-W06', 'Bridge Point Relief Hub (Synthetic)', 'dry_ration_packs', 300, 'high', 'in_transit',
    v_org_corp, now() + interval '8 hours', now() + interval '30 days', v_uid_coord
  )
  returning id into v_gap_id;
  insert into app_private.gap_handoff_secrets (gap_id, code_hash, expires_at, issued_by)
  values (v_gap_id, v_demo_code_hash, now() + interval '30 days', v_uid_coord)
  on conflict (gap_id) do update
    set code_hash = excluded.code_hash, expires_at = excluded.expires_at, failed_attempts = 0;
  insert into public.coalition_pledges (gap_id, org_id, user_id, leg_type, note, status) values
    (v_gap_id, v_org_corp, v_uid_corp, 'funding_transport', 'Dispatch truck #04 en route', 'dispatched'),
    (v_gap_id, v_org_ngo, v_uid_ngo, 'supplies', '300 dry ration sacks loaded at central depot', 'dispatched'),
    (v_gap_id, v_org_vol, v_uid_admin, 'last_mile_delivery', '12 local volunteers awaiting arrival at Bridge Point', 'pledged');
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata) values
    (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"field_verification"}'::jsonb),
    (v_gap_id, v_uid_corp, v_org_corp, 'lease_claimed', '{"lease_hours":6}'::jsonb),
    (v_gap_id, v_uid_coord, v_org_sec, 'handoff_code_issued', '{"expires_in_hours":720,"synthetic_demo":true}'::jsonb);

  -- Verified gap
  insert into public.gaps (
    scenario_id, zone_code, zone_name, category, quantity_needed, priority, status,
    claimed_by_org_id, lease_expires_at, created_by
  )
  values (
    v_sc_monsoon, 'UPZ-04-W01', 'Upland School Shelter (Synthetic)', 'water_kits', 150, 'medium', 'verified',
    v_org_ngo, null, v_uid_coord
  )
  returning id into v_gap_id;
  insert into public.coalition_pledges (gap_id, org_id, user_id, leg_type, note, status) values
    (v_gap_id, v_org_corp, v_uid_corp, 'funding_transport', 'Transport completed on schedule', 'confirmed'),
    (v_gap_id, v_org_ngo, v_uid_ngo, 'supplies', '150 water kits delivered', 'confirmed'),
    (v_gap_id, v_org_sec, v_uid_coord, 'last_mile_delivery', 'Verified by local shelter coordinator', 'confirmed');
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata) values
    (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"field_verification"}'::jsonb),
    (v_gap_id, v_uid_ngo, v_org_ngo, 'lease_claimed', '{"lease_hours":6}'::jsonb),
    (v_gap_id, v_uid_coord, v_org_sec, 'handoff_code_issued', '{"expires_in_hours":6}'::jsonb),
    (v_gap_id, v_uid_coord, v_org_sec, 'handoff_verified', '{"custodian_chain":"Warehouse -> Transporter -> Local Coordinator"}'::jsonb);

  -- SCENARIO 2: Winter Blanket Drive (Northern Belt, 3 gaps)
  insert into public.gaps (scenario_id, zone_code, zone_name, category, quantity_needed, priority, status, created_by)
  values (v_sc_winter, 'NB-01-S02', 'Northern Rail Station Ward (Synthetic)', 'blankets', 500, 'critical', 'open', v_uid_coord)
  returning id into v_gap_id;
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"cold_wave_assessment"}'::jsonb);

  insert into public.gaps (
    scenario_id, zone_code, zone_name, category, quantity_needed, priority, status,
    claimed_by_org_id, lease_expires_at, created_by
  )
  values (
    v_sc_winter, 'NB-02-S04', 'Border Union Settlement (Synthetic)', 'thermal_jackets', 220, 'high', 'partially_committed',
    v_org_corp, now() + interval '5 hours', v_uid_coord
  )
  returning id into v_gap_id;
  insert into public.coalition_pledges (gap_id, org_id, user_id, leg_type, note, status)
  values (v_gap_id, v_org_corp, v_uid_corp, 'funding_transport', 'Overnight highway freight truck sponsored', 'pledged');
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata) values
    (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"cold_wave_assessment"}'::jsonb),
    (v_gap_id, v_uid_corp, v_org_corp, 'lease_claimed', '{"lease_hours":6}'::jsonb),
    (v_gap_id, v_uid_corp, v_org_corp, 'pledge_added', '{"leg_type":"funding_transport"}'::jsonb);

  insert into public.gaps (
    scenario_id, zone_code, zone_name, category, quantity_needed, priority, status,
    claimed_by_org_id, created_by
  )
  values (
    v_sc_winter, 'NB-03-S01', 'Riverbank Agricultural Hub (Synthetic)', 'blankets', 350, 'medium', 'verified',
    v_org_ngo, v_uid_coord
  )
  returning id into v_gap_id;
  insert into public.coalition_pledges (gap_id, org_id, user_id, leg_type, note, status) values
    (v_gap_id, v_org_corp, v_uid_corp, 'funding_transport', 'Freight confirmed', 'confirmed'),
    (v_gap_id, v_org_ngo, v_uid_ngo, 'supplies', '350 fleece blankets sourced', 'confirmed'),
    (v_gap_id, v_org_sec, v_uid_coord, 'last_mile_delivery', 'Distributed via union parishad list', 'confirmed');
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata) values
    (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"cold_wave_assessment"}'::jsonb),
    (v_gap_id, v_uid_coord, v_org_sec, 'handoff_verified', '{"units_confirmed":350}'::jsonb);

  -- SCENARIO 3: Rural Mobile Medical Camp (3 gaps)
  insert into public.gaps (scenario_id, zone_code, zone_name, category, quantity_needed, priority, status, created_by)
  values (v_sc_medical, 'RM-01-C01', 'Haor Basin Clinic Point (Synthetic)', 'medical_packs', 160, 'critical', 'open', v_uid_coord)
  returning id into v_gap_id;
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"health_directorate_sync"}'::jsonb);

  insert into public.gaps (
    scenario_id, zone_code, zone_name, category, quantity_needed, priority, status,
    claimed_by_org_id, lease_expires_at, created_by
  )
  values (
    v_sc_medical, 'RM-02-C03', 'Hilltop Community Post (Synthetic)', 'diagnostic_kits', 85, 'high', 'coalition_ready',
    v_org_ngo, now() + interval '4 hours', v_uid_coord
  )
  returning id into v_gap_id;
  insert into public.coalition_pledges (gap_id, org_id, user_id, leg_type, note, status) values
    (v_gap_id, v_org_corp, v_uid_corp, 'funding_transport', '4x4 mobile clinic van + fuel voucher', 'pledged'),
    (v_gap_id, v_org_ngo, v_uid_ngo, 'supplies', '85 rapid diagnostic & maternal kits', 'pledged'),
    (v_gap_id, v_org_sec, v_uid_coord, 'last_mile_delivery', 'Community health clinic reception confirmed', 'pledged');
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata) values
    (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"health_directorate_sync"}'::jsonb),
    (v_gap_id, v_uid_ngo, v_org_ngo, 'lease_claimed', '{"lease_hours":6}'::jsonb),
    (v_gap_id, v_uid_corp, v_org_corp, 'pledge_added', '{"leg_type":"funding_transport"}'::jsonb),
    (v_gap_id, v_uid_ngo, v_org_ngo, 'pledge_added', '{"leg_type":"supplies"}'::jsonb),
    (v_gap_id, v_uid_coord, v_org_sec, 'pledge_added', '{"leg_type":"last_mile_delivery"}'::jsonb);

  insert into public.gaps (scenario_id, zone_code, zone_name, category, quantity_needed, priority, status, created_by)
  values (v_sc_medical, 'RM-03-C02', 'Coastal Union Sub-Center (Synthetic)', 'cold_chain_boxes', 40, 'medium', 'open', v_uid_coord)
  returning id into v_gap_id;
  insert into public.handoff_logs (gap_id, actor_id, actor_org_id, event_type, metadata)
  values (v_gap_id, v_uid_coord, v_org_sec, 'gap_created', '{"source":"health_directorate_sync"}'::jsonb);
end $$;
