-- Manual archive: archived_at set by the owner from the dashboard. A search is
-- archived when archived_at is set or its depart_date is in the past (matching
-- src/domain/search/archive.ts). Archived searches never enter the scheduler.

alter table public.searches
  add column if not exists archived_at timestamptz;

create or replace function public.scheduler_tick(
  p_batch_size int default 10,
  p_lease_ttl interval default interval '10 minutes',
  p_min_interval interval default interval '30 minutes'
)
returns table (execution_id uuid, search_id uuid)
language plpgsql
security definer set search_path = public, pg_catalog
as $$
declare
  v_acquired boolean;
begin
  -- Un solo tick activo: si otro runner ya tomó el lock, no hacemos nada.
  select pg_try_advisory_xact_lock(hashtext('flight_deal_tracker_tick'))
    into v_acquired;
  if not coalesce(v_acquired, false) then
    return;
  end if;

  -- Limpia leases huérfanos antes de re-planificar.
  perform public.release_expired_leases(p_lease_ttl);

  -- Cada search habilitado, no archivado y no vencido se ejecuta una vez por su
  -- propio intervalo (p_min_interval queda como suelo global). 5 min de gracia:
  -- el cron diario de Hobby puede disparar unos segundos antes que el tick
  -- previo y un 24h estricto se saltaría el día entero.
  return query
  insert into public.search_executions as ex (search_id, status, lease_holder, lease_expires_at)
  select s.id, 'running', 'tick:' || txid_current()::text, now() + p_lease_ttl
    from public.searches s
   where s.enabled
     and s.archived_at is null
     and (s.depart_date is null or s.depart_date >= current_date)
     and not exists (
       select 1 from public.search_executions e
        where e.search_id = s.id
          and e.status in ('pending', 'running')
     )
     and not exists (
       select 1 from public.search_executions e
        where e.search_id = s.id
          and e.created_at > now() - greatest(
            make_interval(hours => s.run_interval_hours) - interval '5 minutes',
            p_min_interval
          )
          and e.status in ('completed', 'degraded', 'failed')
     )
   order by s.created_at, s.id
   limit p_batch_size
  returning ex.id, ex.search_id;
end;
$$;
