-- seed: deterministic local data (no network). Resets on `supabase db reset`.
-- Demo user logs in with demo@example.com / DemoPass123!
-- Includes 90 days of synthetic price_stats_daily across several routes so
-- /trends, /dashboard grouping, /alerts tabs and /archived can be tested.

create extension if not exists pgcrypto;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, confirmation_token, recovery_token,
  email_change_token_new, email_change, phone,
  raw_app_meta_data, raw_user_meta_data,
  last_sign_in_at, created_at, updated_at
)
values (
  '00000000-0000-0000-0000-000000000000',
  '00000000-0000-0000-0000-000000000001',
  'authenticated',
  'authenticated',
  'demo@example.com',
  crypt('DemoPass123!', gen_salt('bf')),
  now(),
  '',
  '',
  '',
  '',
  '',
  '{"provider": "email", "providers": ["email"]}',
  '{}',
  now(),
  now(),
  now()
)
on conflict do nothing;

insert into public.profiles (id, email, currency, retention_keep_aggregates)
values (
  '00000000-0000-0000-0000-000000000001',
  'demo@example.com',
  'EUR',
  true
)
on conflict (id) do update set
  email = excluded.email,
  currency = excluded.currency,
  retention_keep_aggregates = excluded.retention_keep_aggregates;

insert into public.searches (
  id, profile_id, origin, destination, depart_date, return_date,
  trip_type, cabin_class, stops, adults, enabled, alert_threshold_eur,
  date_flex_days, run_interval_hours
)
values
  (
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000001',
    'MAD', 'BCN',
    current_date + 30, current_date + 37,
    'round_trip', 'economy', 'any', 1, true, 80.00, 0, 24
  ),
  (
    '00000000-0000-0000-0000-00000000000a',
    '00000000-0000-0000-0000-000000000001',
    'MAD', 'LHR',
    current_date + 40, current_date + 47,
    'round_trip', 'economy', 'any', 1, true, null, 5, 24
  ),
  (
    '00000000-0000-0000-0000-00000000000b',
    '00000000-0000-0000-0000-000000000001',
    'BCN', 'LHR',
    current_date + 25, current_date + 32,
    'round_trip', 'economy', 'any', 1, true, 150.00, 0, 48
  ),
  (
    '00000000-0000-0000-0000-00000000000c',
    '00000000-0000-0000-0000-000000000001',
    'BCN', 'LIS',
    current_date + 18, current_date + 24,
    'round_trip', 'economy', 'any', 1, true, 90.00, 0, 72
  ),
  (
    '00000000-0000-0000-0000-00000000000d',
    '00000000-0000-0000-0000-000000000001',
    'MAD', 'FCO',
    current_date - 12, current_date - 5,
    'round_trip', 'economy', 'any', 1, true, 100.00, 0, 24
  )
on conflict (id) do update set
  origin = excluded.origin,
  destination = excluded.destination,
  depart_date = excluded.depart_date,
  return_date = excluded.return_date,
  trip_type = excluded.trip_type,
  enabled = excluded.enabled,
  alert_threshold_eur = excluded.alert_threshold_eur,
  date_flex_days = excluded.date_flex_days,
  run_interval_hours = excluded.run_interval_hours;

insert into public.search_executions (
  id, search_id, status, structure_check_passed,
  scheduled_start, started_at, finished_at
)
values
  (
    '00000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000002',
    'completed', true,
    now() - interval '1 day',
    now() - interval '1 day' + interval '5 seconds',
    now() - interval '1 day' + interval '20 seconds'
  ),
  (
    '00000000-0000-0000-0000-000000000103',
    '00000000-0000-0000-0000-00000000000a',
    'completed', true,
    now() - interval '2 hours',
    now() - interval '2 hours' + interval '5 seconds',
    now() - interval '2 hours' + interval '20 seconds'
  ),
  (
    '00000000-0000-0000-0000-000000000104',
    '00000000-0000-0000-0000-00000000000b',
    'completed', true,
    now() - interval '3 hours',
    now() - interval '3 hours' + interval '5 seconds',
    now() - interval '3 hours' + interval '20 seconds'
  ),
  (
    '00000000-0000-0000-0000-000000000105',
    '00000000-0000-0000-0000-00000000000c',
    'completed', true,
    now() - interval '4 hours',
    now() - interval '4 hours' + interval '5 seconds',
    now() - interval '4 hours' + interval '20 seconds'
  ),
  (
    '00000000-0000-0000-0000-000000000106',
    '00000000-0000-0000-0000-00000000000d',
    'completed', true,
    now() - interval '13 days',
    now() - interval '13 days' + interval '5 seconds',
    now() - interval '13 days' + interval '20 seconds'
  )
on conflict (id) do update set
  status = excluded.status,
  structure_check_passed = excluded.structure_check_passed,
  scheduled_start = excluded.scheduled_start,
  started_at = excluded.started_at,
  finished_at = excluded.finished_at;

insert into public.flight_options (
  id, search_id, execution_id, dedupe_key, outbound_legs, inbound_legs,
  price_eur, currency, airlines, total_duration_min
)
values
  (
    '00000000-0000-0000-0000-000000000004',
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000003',
    'mad-bcn-ib3210',
    jsonb_build_array(jsonb_build_object(
      'airline', 'IB', 'flightNumber', 'IB3210',
      'departAirport', 'MAD', 'arriveAirport', 'BCN',
      'departAt', to_char(current_date + interval '30 days' + time '08:30', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '30 days' + time '10:05', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 95
    )),
    jsonb_build_array(jsonb_build_object(
      'airline', 'IB', 'flightNumber', 'IB3211',
      'departAirport', 'BCN', 'arriveAirport', 'MAD',
      'departAt', to_char(current_date + interval '37 days' + time '18:20', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '37 days' + time '19:55', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 95
    )),
    95.00, 'EUR', '["Iberia"]', 90
  ),
  (
    '00000000-0000-0000-0000-000000000005',
    '00000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000003',
    'mad-bcn-vy-4231',
    jsonb_build_array(jsonb_build_object(
      'airline', 'VY', 'flightNumber', 'VY4231',
      'departAirport', 'MAD', 'arriveAirport', 'BCN',
      'departAt', to_char(current_date + interval '30 days' + time '11:10', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '30 days' + time '12:45', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 95
    )),
    jsonb_build_array(jsonb_build_object(
      'airline', 'VY', 'flightNumber', 'VY4232',
      'departAirport', 'BCN', 'arriveAirport', 'MAD',
      'departAt', to_char(current_date + interval '37 days' + time '20:10', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '37 days' + time '21:45', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 95
    )),
    60.00, 'EUR', '["Vueling"]', 90
  ),
  (
    '00000000-0000-0000-0000-000000000006',
    '00000000-0000-0000-0000-00000000000a',
    '00000000-0000-0000-0000-000000000103',
    'mad-lhr-ba-0451',
    jsonb_build_array(jsonb_build_object(
      'airline', 'BA', 'flightNumber', 'BA0451',
      'departAirport', 'MAD', 'arriveAirport', 'LHR',
      'departAt', to_char(current_date + interval '40 days' + time '09:15', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '40 days' + time '10:45', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 150
    )),
    jsonb_build_array(jsonb_build_object(
      'airline', 'BA', 'flightNumber', 'BA0452',
      'departAirport', 'LHR', 'arriveAirport', 'MAD',
      'departAt', to_char(current_date + interval '47 days' + time '17:00', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '47 days' + time '18:30', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 150
    )),
    125.00, 'EUR', '["British Airways"]', 130
  ),
  (
    '00000000-0000-0000-0000-000000000007',
    '00000000-0000-0000-0000-00000000000b',
    '00000000-0000-0000-0000-000000000104',
    'bcn-lhr-ba-0471',
    jsonb_build_array(jsonb_build_object(
      'airline', 'BA', 'flightNumber', 'BA0471',
      'departAirport', 'BCN', 'arriveAirport', 'LHR',
      'departAt', to_char(current_date + interval '25 days' + time '10:00', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '25 days' + time '11:20', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 140
    )),
    jsonb_build_array(jsonb_build_object(
      'airline', 'BA', 'flightNumber', 'BA0472',
      'departAirport', 'LHR', 'arriveAirport', 'BCN',
      'departAt', to_char(current_date + interval '32 days' + time '16:30', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '32 days' + time '17:50', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 140
    )),
    140.00, 'EUR', '["British Airways"]', 120
  ),
  (
    '00000000-0000-0000-0000-000000000008',
    '00000000-0000-0000-0000-00000000000c',
    '00000000-0000-0000-0000-000000000105',
    'bcn-lis-tp-1021',
    jsonb_build_array(jsonb_build_object(
      'airline', 'TP', 'flightNumber', 'TP1021',
      'departAirport', 'BCN', 'arriveAirport', 'LIS',
      'departAt', to_char(current_date + interval '18 days' + time '08:00', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '18 days' + time '09:05', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 125
    )),
    jsonb_build_array(jsonb_build_object(
      'airline', 'TP', 'flightNumber', 'TP1022',
      'departAirport', 'LIS', 'arriveAirport', 'BCN',
      'departAt', to_char(current_date + interval '24 days' + time '18:00', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date + interval '24 days' + time '19:05', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 125
    )),
    92.00, 'EUR', '["TAP Air Portugal"]', 105
  ),
  (
    '00000000-0000-0000-0000-000000000009',
    '00000000-0000-0000-0000-00000000000d',
    '00000000-0000-0000-0000-000000000106',
    'mad-fco-ib-1141',
    jsonb_build_array(jsonb_build_object(
      'airline', 'IB', 'flightNumber', 'IB1141',
      'departAirport', 'MAD', 'arriveAirport', 'FCO',
      'departAt', to_char(current_date - interval '12 days' + time '07:30', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date - interval '12 days' + time '09:45', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 135
    )),
    jsonb_build_array(jsonb_build_object(
      'airline', 'IB', 'flightNumber', 'IB1142',
      'departAirport', 'FCO', 'arriveAirport', 'MAD',
      'departAt', to_char(current_date - interval '5 days' + time '18:00', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'arriveAt', to_char(current_date - interval '5 days' + time '20:15', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'durationMin', 135
    )),
    88.00, 'EUR', '["Iberia"]', 120
  )
on conflict (search_id, dedupe_key) do nothing;

insert into public.alerts_edge (
  id, search_id, threshold_eur, provider, cooldown_hours, last_fired_at
)
values
  (
    '00000000-0000-0000-0000-000000000010',
    '00000000-0000-0000-0000-000000000002',
    80.00, 'telegram', 24, now() - interval '2 hours'
  ),
  (
    '00000000-0000-0000-0000-000000000012',
    '00000000-0000-0000-0000-00000000000d',
    100.00, 'telegram', 24, now() - interval '12 days'
  )
on conflict (search_id, provider, threshold_eur) do update set
  last_fired_at = excluded.last_fired_at;

insert into public.alert_dispatches (
  id, alert_id, flight_option_id, price_eur, dispatched_at, status
)
values
  (
    '00000000-0000-0000-0000-000000000011',
    '00000000-0000-0000-0000-000000000010',
    '00000000-0000-0000-0000-000000000005',
    60.00, now() - interval '2 hours', 'dispatched'
  ),
  (
    '00000000-0000-0000-0000-000000000013',
    '00000000-0000-0000-0000-000000000012',
    '00000000-0000-0000-0000-000000000009',
    88.00, now() - interval '12 days', 'dispatched'
  )
on conflict (id) do nothing;

-- 90 days of deterministic history per route: drops, rises, and gaps.
insert into public.price_stats_daily
  (search_id, stats_date, min_price_eur, max_price_eur, avg_price_eur, observations)
select
  cfg.search_id,
  current_date - (89 - g.day_idx),
  m.min_price,
  round((m.min_price + cfg.spread)::numeric, 2),
  round((m.min_price + cfg.spread / 2)::numeric, 2),
  2
from (
  values
    ('00000000-0000-0000-0000-000000000002'::uuid, 95::numeric, (-0.35)::numeric, 4::numeric, 6::numeric, 0),
    ('00000000-0000-0000-0000-00000000000a'::uuid, 110::numeric, 0.35::numeric, 5::numeric, 8::numeric, 3),
    ('00000000-0000-0000-0000-00000000000b'::uuid, 120::numeric, (-0.12)::numeric, 6::numeric, 9::numeric, 5),
    ('00000000-0000-0000-0000-00000000000c'::uuid, 100::numeric, 0.10::numeric, 3::numeric, 5::numeric, 7),
    ('00000000-0000-0000-0000-00000000000d'::uuid, 80::numeric, 0.08::numeric, 2::numeric, 4::numeric, 2)
) as cfg(search_id, base, slope, wave, spread, gap_offset)
cross join generate_series(0, 89) as g(day_idx)
cross join lateral (
  select round((
    cfg.base
    + cfg.slope * g.day_idx
    + cfg.wave * sin(g.day_idx::float8 / 5.0)::numeric
  )::numeric, 2) as min_price
) as m
where g.day_idx = 89 or (g.day_idx + cfg.gap_offset) % 11 <> 0
on conflict (search_id, stats_date) do update set
  min_price_eur = excluded.min_price_eur,
  max_price_eur = excluded.max_price_eur,
  avg_price_eur = excluded.avg_price_eur,
  observations = excluded.observations;

insert into public.flight_prices (flight_option_id, price_eur, currency, observed_at)
select
  id::uuid as flight_option_id,
  price_eur,
  currency,
  now() - interval '1 day' + interval '30 minutes'
from public.flight_options
where search_id = '00000000-0000-0000-0000-000000000002'
on conflict do nothing;
