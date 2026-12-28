-- pgTAP: scheduler_tick respeta el intervalo por búsqueda y excluye vencidas.
-- Requiere `supabase start` + `supabase db reset` (usa el perfil demo del seed).
begin;

select plan(14);

-- Aísla el test dentro de la transacción (rollback al final): el scheduler sólo
-- debe ver las búsquedas y ejecuciones de este fichero.
delete from public.search_executions;
delete from public.searches;

insert into public.searches (
  id, profile_id, origin, destination, depart_date, enabled, run_interval_hours
)
values
  -- debidas: sin ejecuciones previas
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-0000-0000-000000000001', 'MAD', 'BCN', current_date + 10, true, 24),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-0000-0000-000000000001', 'MAD', 'LHR', null, true, 24),
  ('00000000-0000-4000-8000-000000000110', '00000000-0000-0000-0000-000000000001', 'MAD', 'LHR', current_date, true, 24),
  -- excluida: vencida
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-0000-0000-000000000001', 'MAD', 'FCO', current_date - 1, true, 24),
  -- excluida: intervalo de 48 h aún vigente
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-0000-0000-000000000001', 'BCN', 'LHR', current_date + 10, true, 48),
  -- debida: intervalo de 24 h vencido
  ('00000000-0000-4000-8000-000000000105', '00000000-0000-0000-0000-000000000001', 'BCN', 'LIS', current_date + 10, true, 24),
  -- excluida: última ejecución dentro de 24 h - 5 min de gracia
  ('00000000-0000-4000-8000-000000000106', '00000000-0000-0000-0000-000000000001', 'MAD', 'AMS', current_date + 10, true, 24),
  -- debida: última ejecución fuera de la gracia de 5 min
  ('00000000-0000-4000-8000-000000000107', '00000000-0000-0000-0000-000000000001', 'MAD', 'FRA', current_date + 10, true, 24),
  -- excluidas: deshabilitada y con ejecución pendiente
  ('00000000-0000-4000-8000-000000000108', '00000000-0000-0000-0000-000000000001', 'MAD', 'LHR', current_date + 10, false, 24),
  ('00000000-0000-4000-8000-000000000109', '00000000-0000-0000-0000-000000000001', 'MAD', 'LHR', current_date + 10, true, 24);

-- excluida: archivada manualmente aunque la fecha sea futura
insert into public.searches (
  id, profile_id, origin, destination, depart_date, enabled, run_interval_hours, archived_at
)
values (
  '00000000-0000-4000-8000-000000000111',
  '00000000-0000-0000-0000-000000000001',
  'MAD', 'CDG', current_date + 10, true, 24, now()
);

insert into public.search_executions (search_id, status, created_at, finished_at)
values
  ('00000000-0000-4000-8000-000000000104', 'completed', now() - interval '25 hours', now() - interval '25 hours'),
  ('00000000-0000-4000-8000-000000000105', 'completed', now() - interval '25 hours', now() - interval '25 hours'),
  ('00000000-0000-4000-8000-000000000106', 'completed', now() - interval '23 hours 50 minutes', now() - interval '23 hours 50 minutes'),
  ('00000000-0000-4000-8000-000000000107', 'completed', now() - interval '23 hours 56 minutes', now() - interval '23 hours 56 minutes'),
  ('00000000-0000-4000-8000-000000000109', 'pending', now(), null);

create temp table tick_result as
  select * from public.scheduler_tick(p_batch_size => 10);

select results_eq(
  $$select search_id from pg_temp.tick_result order by search_id$$,
  $$values
    ('00000000-0000-4000-8000-000000000101'::uuid),
    ('00000000-0000-4000-8000-000000000102'::uuid),
    ('00000000-0000-4000-8000-000000000105'::uuid),
    ('00000000-0000-4000-8000-000000000107'::uuid),
    ('00000000-0000-4000-8000-000000000110'::uuid)$$,
  'lanza sólo las búsquedas habilitadas, no vencidas y con intervalo cumplido'
);

select ok(exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000102'), 'depart_date null nunca vence');
select ok(exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000110'), 'depart_date hoy todavía no está vencida');
select ok(not exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000103'), 'excluye la búsqueda vencida');
select ok(not exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000104'), 'excluye la de 48 h con última ejecución hace 25 h');
select ok(exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000105'), 'lanza la de 24 h con última ejecución hace 25 h');
select ok(not exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000106'), 'excluye la de 24 h ejecutada hace 23 h 50 min');
select ok(exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000107'), 'la gracia de 5 min permite lanzar a las 23 h 56 min');
select ok(not exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000108'), 'excluye la búsqueda deshabilitada');
select ok(not exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000109'), 'excluye la búsqueda con ejecución pendiente');
select ok(not exists (select 1 from pg_temp.tick_result where search_id = '00000000-0000-4000-8000-000000000111'), 'excluye la búsqueda archivada manualmente');

select is(
  (select count(*)::int from public.search_executions where search_id in (
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000000102',
    '00000000-0000-4000-8000-000000000105',
    '00000000-0000-4000-8000-000000000107',
    '00000000-0000-4000-8000-000000000110'
  ) and status = 'running' and lease_holder like 'tick:%'),
  5,
  'inserta una ejecución running con lease por cada búsqueda lanzada'
);

select is(
  (select count(*)::int from public.search_executions where search_id in (
    '00000000-0000-4000-8000-000000000103',
    '00000000-0000-4000-8000-000000000104',
    '00000000-0000-4000-8000-000000000106',
    '00000000-0000-4000-8000-000000000108',
    '00000000-0000-4000-8000-000000000109',
    '00000000-0000-4000-8000-000000000111'
  ) and status = 'running'),
  0,
  'no inserta ejecuciones para las búsquedas excluidas'
);

create temp table second_tick as
  select * from public.scheduler_tick(p_batch_size => 10);

select is(
  (select count(*)::int from pg_temp.second_tick),
  0,
  'un segundo tick inmediato no duplica ejecuciones'
);

select * from finish();
rollback;
