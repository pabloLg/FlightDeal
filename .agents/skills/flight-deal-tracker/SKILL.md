---
name: flight-deal-tracker
description: 'Project memory for the Flight Deal Tracker app: frozen decisions, architecture, data model, phases, commands. Use for ANY task on this codebase before writing code/research to stay consistent with the frozen plan (docs/plans/FLIGHT-DEAL-TRACKER.md).'
---

# Flight Deal Tracker — Memoria del proyecto

Fuente de verdad del plan ejecutable: `docs/plans/FLIGHT-DEAL-TRACKER.md` (con las fases F1–F10 y criterios de aceptación).

## Decisiones congeladas (resumen ejecutivo)

| Área | Decisión |
|---|---|
| Stack | Next.js (App Router) + TypeScript + React + Tailwind + Supabase + Vercel |
| Backend | Sin backend separado. Route Handlers + Server Actions. Scheduler: tick interno en Postgres + Vercel Cron |
| Fuentes | Cadena con failover (`chain.ts`, `FLIGHT_SOURCES` en orden): `GoogleFlightsScraperSource` (PRINCIPAL, aún sin wiring de producción), `SerpApiFlightSource` + `IgnavFlightSource` (F8), `MockFlightSource` (dev/test). **NO Amadeus, NO Kiwi/Tequila** (cerrado 2024-05) |
| TFS | Server-side determinista, `hl=es&gl=ES&curr=EUR` en MVP |
| Cookies | Consent-only anónimas (SOCS). Prohibido login/NID |
| Bloqueo | Fail-closed + `POST /admin/sources/retry` manual auditado. Sin evasión |
| Retención | Detalle 3 meses TTL (`run_retention()`); `price_stats_daily` indefinido salvo flag `retention_keep_aggregates=false` (purgar todo) |
| Alertas | Patrón de alertas; umbral configurable y cooldown. Los avisos se registran en /alerts. |
| Concurrencia | Leases (tick) en Postgres |
| Seguridad | RLS multi-tenant día 1 |

## Arquitectura

- Interfaz `FlightSource`: `search(params) → FlightSourceResult`, `health() → HealthStatus`.
- Scraper componenteizado: URL builder / navigation / session / parser / normalizer / structure-guard / fixtures.
- Modelo de datos: profiles, searches, search_executions (estado+leases+ratelimit), flight_options, flight_prices (TTL), price_stats_daily, alerts_edge, alert_dispatches, source_structure_versions.

## Rutas / archivos clave esperados

- `docs/plans/FLIGHT-DEAL-TRACKER.md` — plan congelado.
- `src/domain/sources/FlightSource.ts` — interfaz.
- `src/domain/sources/GoogleFlightsScraperSource.ts` — scraper.
- `src/domain/sources/MockFlightSource.ts` — dev/test.
- `src/domain/sources/chain.ts` — failover: gana la 1ª no degradada; `no_flights` **no** hace failover; `mock` se descarta si hay fuente real; todas degradadas → ejecución `degraded` sin persistir.
- `src/domain/sources/option-key.ts` — `dedupe_key` derivada de segmentos (nunca del índice).
- `src/domain/sources/serpapi-source.ts` / `ignav-source.ts` — APIs con fetcher inyectable + fixtures.
- `src/domain/search/execute-search.ts` — `runExecution` (persistencia + alertas + `context` de auditoría) y `runSearchById` (carga búsqueda + moneda, la usan el cron y el retry).
- `src/domain/search/retry-guard.ts` — reglas puras del reintento manual (D6).
- `app/api/scheduler/tick/route.ts` — cron: retención + `scheduler_tick` + ejecuciones esperadas.
- `app/api/admin/sources/retry/route.ts` — reintento manual auditado (`Bearer CRON_SECRET`, body `{ searchId }`).
- `src/domain/search/archive.ts` — `isSearchExpired` (`depart_date < today`, `null` nunca vence) e `isSearchArchived` (`archived_at != null` o vencida); `interval.ts` — `RUN_INTERVAL_OPTIONS`/`parseRunInterval`.
- `src/domain/deals/group.ts` — agrupación del dashboard (`destino|ruta|busqueda`, `parseGroupBy` acepta legacy `destination|route|search`).
- `app/alerts/page.tsx` + `app/archived/page.tsx` + `components/alerts/alert-list.tsx` — Activas/Archivadas y búsquedas vencidas.
- `supabase/tests/scheduler_tick_test.sql` — pgTAP del scheduler (`npm run test:db`, requiere Supabase local).
- `.agents/skills/google-flights-scraper/` — skill del scraper.

## Comandos estándar

Determinados en F1. Referente: `npm run lint`, `npm run typecheck` (o `tsc --noEmit`), `npm test`. Actualizar `AGENTS.md` cuando se definan.

## Estado actual

### Incremento 2026-12-18 ✅ (archivado + `/alerts` + `/archived` + agrupación + intervalo por búsqueda)

- **Archivado por fecha (2026-12-18)**: `isSearchExpired` en `src/domain/search/archive.ts` (`depart_date < current_date`, `null` nunca vence). `scheduler_tick()` (migración `20261218000000_search_interval.sql`) excluye vencidas y respeta `searches.run_interval_hours` (24–720 h; opciones 24/48/72/168) con 5 min de gracia. `run_interval_hours` se edita en `/searches/[id]` (`parseRunInterval`, mínimo 24 h por el cron diario de Hobby).
- **Archivado manual y acciones en tarjeta (2026-12-28)**: migración `20261228120000_search_archive.sql` añade `searches.archived_at timestamptz` y `scheduler_tick()` excluye `archived_at is not null`; archivada = `archived_at != null` o `depart_date < today` (`isSearchArchived`). `SearchQuickActions` (`components/search/search-quick-actions.tsx`) en cada tarjeta del dashboard (oferta y «Sin oferta todavía»): «Gestionar» → Editar inline (`EditSearchForm`), Archivar (`archiveSearch(id, true)`) y Eliminar con confirmación inline (`deleteSearch`); `/archived` muestra badges «Vencida»/«Archivada» y `ArchiveSearchButton` («Desarchivar», `archiveSearch(id, false)`); `/alerts` separa Activas/Archivadas con la misma regla. `scheduler_tick_test.sql` pasa a 14 asserts pgTAP (excluye archivada manual con fecha futura).
- **UI**: dashboard sólo hero + oportunidades agrupadas por Destino (defecto) / Ruta / Búsqueda (`src/domain/deals/group.ts`), grupos colapsados si hay varios, `?agrupar=ruta|busqueda` persistido (legacy `destination|route|search` aceptado); botón «Ejecutar búsqueda» azul oculto cuando la tarjeta muestra `UpdateBanner`; `/alerts` (Activas/Archivadas) y `/archived`; nav Descubrir/Alertas/Tendencias/Archivados/Configuración.
- **Seed local**: 5 búsquedas (4 activas + 1 vencida), 6 opciones, 410 filas de `price_stats_daily` en 4 rutas, 2 alertas (1 activa + 1 archivada); `supabase db reset` lo reproduce sin red.
- **Producción**: migración aplicada en la BD hospedada el 2026-12-18 (build temporal ya eliminado; no hay `supabase_migrations.schema_migrations`). Deploy `flight-deal-appk3u7ne-pablo-cdfb` → `flight-deal-alpha.vercel.app` (commit `b81814b`) verificado con smoke autenticado 25/25: login demo, nav de 5 destinos, dashboard agrupado por Destino/Ruta/Búsqueda con `?agrupar=ruta|busqueda` persistente, `/alerts` (Activas/Archivadas), `/archived`, `/trends`, selector de intervalo 48↔24 persistente en `/searches/[id]` y tarjeta vencida con «Actualizar este día» sin «Ejecutar búsqueda». El smoke destapó un desfase SSR/cliente de horas de vuelo sin zona (`React #418`): `fmtClock` en `lib/flight-display.ts` interpreta ISO sin offset como UTC y formatea en UTC; compartido por `OfferCard` y `FlightDealCard`. Pendiente único: confirmar el cron real de las 06:00 (pospuesto por decisión del usuario).
- **Producción 2026-12-28**: migración `20261228120000_search_archive.sql` aplicada en la BD hospedada antes del deploy mediante un build temporal (ruta `pg` + `POSTGRES_URL_NON_POOLING`, luego eliminado; `npm ci` restaura dependencias). Deploy `flight-deal-j8to9l2eg-pablo-cdfb` → `flight-deal-alpha.vercel.app` (commit `4ffa555`); smoke autenticado 14/14 sin errores de consola: crear búsqueda, «Gestionar» → editar umbral (persistido 77), archivar (desaparece del dashboard, fila en `/archived` con badge «Archivada»), desarchivar (vuelve al dashboard), eliminar con confirmación (cancelar no borra; confirmar borra y desaparece de `/archived`), `/alerts` carga con `archived_at`. `npm run test:db`: 14 asserts pgTAP en verde; suite 42 ficheros / 317 tests, typecheck/lint/build verdes.
- **Pulido «Gestionar» (2026-12-28)**: deploy `flight-deal-hf4w193q4-pablo-cdfb` → `flight-deal-alpha.vercel.app` (commit `e61f857`) tras auditoría con `web-design-guidelines`/`frontend-design`/`ui-ux-pro-max`. `AirportInput` renderiza el listbox en portal a `document.body` con posición `fixed` (voltea hacia arriba si no cabe) para que el `overflow-hidden` de las tarjetas no lo recorte; `EditSearchForm` usa `@container` (`@sm:grid-cols-2 @2xl:grid-cols-4`) por ancho de tarjeta y enfoca Origen al abrir; `SearchQuickActions`/`ArchiveSearchButton` con `aria-label` por ruta (`Gestionar búsqueda MAD → LIS`), foco en «Cancelar» y Escape en el alertdialog, Escape cierra el panel (no mientras se edita), toast `useToast` al archivar/eliminar/desarchivar, `min-h-11 sm:min-h-0` en móvil, «Eliminar» con `ml-auto` separado de «Archivar» y «Archivando…» pendiente; `/archived` con «Desarchivar» y «Ver resultados» a 44 px en móvil. Smoke producción 19/19 sin errores de consola: foco inicial en Origen, grid 2 columnas, listbox en body fixed sin recorte, Escape y foco, toasts, targets 44 px a 375, limpieza de datos; suite 42/317 + typecheck/lint/build verdes.

**F10 (Optimization) ✅ 2026-10-01** — slices 1-3 más la verificación en deploy real:
- **Slice 1 (2026-09-28)**: bug real de F7 corregido — el tick lanzaba con `void` y Vercel congela la invocación al responder, así que el cron no ejecutaba nada en prod. Ahora espera secuencialmente con presupuesto de 45 s (el resto `deferred` → siguiente tick). Métricas sin tablas nuevas: `ms` por intento en `attempts`, `durationMs` en `raw_result`. Scraper ~10 s/ruta vs ~0,5 s de las APIs.
- **Slice 2 (2026-09-28)**: Chromium en Vercel vía wireframe `@sparticuz/chromium` (bundle no entra); `browserPlan(env)` = `CHROMIUM_PATH` > `VERCEL` > playwright-core propio; `next.config.ts` `outputFileTracingIncludes` para los `.br`.
- **Slice 3 (2026-09-29)**: `run_retention()` (F4) **no tenía caller** → el tick la ejecuta con `service_role` antes de raspar (también en ticks vacíos) y devuelve `pricesPurged`. `POST /api/admin/sources/retry` (D6): `Bearer <CRON_SECRET>`, body `{ searchId }`, `maxDuration = 60` con el scrape esperado, auditoría **sin tabla nueva** (otra fila de `search_executions` + `context` 5º param de `runExecution` → `raw_result.actor = "admin"`, `retriedFrom`). Guard puro `src/domain/search/retry-guard.ts`: 429 `execution_in_flight` | `last_execution_completed` | `cooldown` (15 min, solo si la última fue ya retry admin). `runSearchById` compartido por cron y retry. 96 tests. Auditoría: `docs/audits/f10-optimization-audit.md`.
- **Producción (2026-10-01)**: desplegado y verificado de verdad en Vercel contra el Supabase hospedado. **Cinco bugs, una sola causa raíz: el tope de 60 s de `maxDuration` y nada acotado a él.** (1) `playwright-core` fuera del bundle → `serverExternalPackages` + trace; (2) `mark()` borraba el lease al marcar `running`, dejando ejecuciones muertas bloqueando su search para siempre; (3) el reaper sólo miraba el lease y el retry manual inserta sin lease → ahora recupera por lease **y por edad** (`20261001210000_f10_lease_reaper_by_age.sql`, gracia 15 min), y el retry lo llama antes de `canRetry`; (4) sin presupuesto por búsqueda → `SCRAPE_BUDGET_MS` (30 s) calculado en `search()`, `stepTimeout()` acota cada espera, el chain no pregunta a otra fuente si se agotó; (5) caché de navegador validada con `isConnected()`. Más `AbortSignal.timeout(10_000)` en `httpJsonFetcher`. Tiempos reales: launch 3.167 ms, HTML 4.017 ms, MAD→BCN 9.830 ms, MAD→LHR 6.221 ms, tick con 2 búsquedas 19.194 ms. 102 tests.
- **Producción, verificación real (2026-10-01/02)**: quitada la Deployment Protection, dos bugs más que sólo se ven usándolo. (1) `runExecution` insertaba una fila de `flight_prices` por cada opción del search, no por cada opción observada: las no revisitadas caían en `price_eur: 0` por el `?? 0` y la tarjeta de Tendencias mostraba `desde 0.00 EUR`; ahora sólo se registra el precio observado y en la BD hospedada se borraron las 5 filas con 0 y se recalcularon las stats. (2) El botón **Ejecutar** del dashboard, en la primera invocación tras un deploy, dejaba la ejecución en `running` toda la invocación: Playwright sólo acota las llamadas con opción `timeout` (`goto`, `waitFor`, `waitForResponse`) y el resto esperaba sin techo (unpack del wireframe, `launch`, `newContext`, `content`, `response.text`, el click). `withBudget()` les pone el deadline de la búsqueda; el teardown del contexto lleva 5 s propios. **El cold start cuesta ~25-30 s** (descomprimir el wireframe): en frío la fuente completa pero pierde el enriquecimiento del tramo de regreso (enriquecimiento, nunca puerta) y la cadena sigue; en caliente ~9-10 s con regreso. 106 tests. Deploy que lo verifica: `flight-deal-gqyf9x4rg`.
- **Ojo al desplegar**: las env de Vercel deben apuntar al Supabase **hospedado**; `app/.env` tiene `localhost:54321` y el tick escribiría en la BD local. Desplegar desde la **raíz** del repo. `vercel curl` con `$env:VERCEL_TOKEN`.
- **Pendiente**: el cron real `0 6 * * *` aún no ha disparado (smokes manuales) y el cold start matinal se comerá el tramo de regreso de la primera búsqueda del día.

**F9 (Flexible search) ✅ completado 2026-09-26** (alcance acotado por el usuario a moneda + tendencias + rangos flexibles; multidestino y geografía fuera):
- Migración `20260925200000_f9_flexible_search.sql`: `searches.date_flex_days` int 0–21. Sin schema nuevo para moneda (`profiles.currency` ya existía) ni tendencias (`price_stats_daily` + trigger F4).
- `FlightSearchParams.flexDays` (misma interfaz de fuente): `MockFlightSource` devuelve una opción por día de la ventana `-n..+n` (desplaza `departDate`/`returnDate` con `addDays` UTC, determinista, dedupe por fecha real). Sin flex mantiene 3 opciones. `toSearchParams` mapea `date_flex_days`. **Las fuentes de API (SerpAPI/Ignav) no hacen flexible**: devuelven `degraded: flex_unsupported` en vez de buscar solo las fechas exactas (fail-closed, sin mentir en silencio); upgrade de una llamada pendiente con `POST /api/fares/search` de Ignav.
- Moneda por perfil: `app/actions/profile.ts` `updateProfileCurrency` (valida `/^[A-Z]{3}$/` sobre `profiles.currency`, RLS `profiles_owner_update`), UI `components/profile/currency-form.tsx`.
- Tendencias globales: dashboard con "Tendencias (últimos 7 días)" — mínimo de `price_stats_daily` por búsqueda, ordenado ascendente (RLS existente, sin schema nuevo).
- Moneda en etiquetas: `PriceHistory`/`AlertHistory` de `/searches/[id]` reciben la moneda del perfil (ya no hardcodean EUR). Sin FX (D8 opcional): cambiar moneda con datos ya guardados mezcla monedas en el histórico — ceiling anotado en la auditoría.
- Seed: 2ª búsqueda demo `MAD → LHR` con flex 5 (`…000a`). E2E: EUR→USD→USD en UI, flex 5 → 11 opciones, flex 2 → 5, flex 0 → 2. Unit 33/33, typecheck/lint/build verdes. Auditoría: `docs/audits/f9-flexible-search-audit.md`.

**F7 (Scheduler) ✅ completado 2026-09-25**:
- Migración `20260925150000_f7_scheduler.sql`: `scheduler_tick()` (advisory lock global `flight_deal_tracker_tick`, selección de searches habilitados sin ejecución activa ni terminal en ventana `p_min_interval`, inserta `search_executions` con lease `tick:<txid>` y devuelve las ejecuciones) + `release_expired_leases()` (leases zombie → `failed` tras gracia).
- Endpoint `POST /api/scheduler/tick` (auth Bearer `CRON_SECRET`, cliente service_role `lib/supabase/admin.ts`, fire-and-forget) + `vercel.json` cron `0 6 * * *` (Vercel Hobby: 1/día).
- Refactor: ejecución compartida en `src/domain/search/execute-search.ts` (endpoint manual y cron la reutilizan; `mark()` limpia leases). `.env`: `SUPABASE_SERVICE_ROLE_KEY` (164 chars local), `CRON_SECRET`.
- F6-prep: sección **Alertas** en `/searches/[id]` (historial de `alert_dispatches`: fecha, precio, umbral, estado). La UI consulta alerts_edge embebido (tolerante objeto/array).
- E2E: tick → ejecución `completed` con 3 precios → alerta 60≤80 registrada, visible en UI. Auditoría: `docs/audits/f7-scheduler-audit.md`. Suite 32/32, lint/typecheck/build verdes.

**F5 (Alerts) ✅ completado 2026-09-25**:
- Engine puro `src/domain/alerts/evaluate-alert.ts` (7 tests): decide fire según `alert_threshold_eur` (single source, UI crear/editar búsqueda), mejor precio y cooldown (`alerts_edge` telegram 24h, `last_fired_at`).
- Hook `evaluateAndDispatchAlerts()` en `POST /api/searches/[id]` tras ejecución completada → materializa `alerts_edge` + insert `alert_dispatches` (`dispatched`; envío real a Telegram en F6). Engine aislado, nunca hace fallar la ejecución.
- E2E verificado: 60≤80 dispach+edge; 2ª ejecución en ventana sin duplicado; umbral 50 sin disparo. Auditoría: `docs/audits/f5-alerts-audit.md`. Checks verdes (lint, typecheck, 32 tests, build).

**F4 (Historical) ✅ completado 2026-09-25**:
- Migración `20260925120910_f4_historical.sql`: trigger `refresh_daily_stats` (AFTER INSERT en `flight_prices`) mantiene `price_stats_daily` (min/avg/max/obs por search+day, recomputado desde detalle, upsert `on conflict (search_id, stats_date)`); `run_retention(age default 3 meses)` purga `flight_prices` viejos conservando agregados salvo profile `retention_keep_aggregates=false` (purgar todo).
- Seed: `on conflict do update` en profiles (el profile demo lo crea el trigger `handle_new_user` antes que el seed; `do nothing` no actualizaba el flag) + demo `retention_keep_aggregates=true`.
- UI: sección "Histórico de precios" en `/searches/[id]` (barra CSS de mínimo + `min–max EUR · media X`, sin librerías, datos via RLS de `price_stats_daily`).
- Auditoría: `docs/audits/f4-historical-audit.md`. E2E UI: histórico 2 días (95–110.50 / 60–95). Checks verdes (lint, typecheck, 25 tests, build).

**F3 (Results) ✅ completado 2026-09-25**:
- Página `/searches/[id]` (server component, RLS): opciones de la última ejecución terminada (precio, aerolíneas, duración, legs ida+regreso). Botón "Ver resultados" en dashboard (solo si hay ejecución).
- E2E: MAD→BCN con MockFlightSource → 3 opciones; 2ª ejecución mantiene 3 (dedupe). Commit `a24ea2d`.

**F1 (Foundation) ✅ completado 2026-09-24**:
- Supabase local OK (CLI, Docker), migración `20260924102308_init.sql` + seed aplicados, `supabase db reset` reproduce limpio.
- RLS audit 9/9 verde (`docs/audits/rls-audit-f1.md`). Trigger `handle_new_user` es `security definer set search_path = public`.
- Auth E2E UI OK (login demo, signup con profile auto, signout, `/dashboard` protegido → `/login?next=`).
- CI GitHub verde (lint, typecheck, test, build, Node 22). `npm ci` estricto: lockfile regenerado bajo Node 22. Ojo: `LayoutProps`/`PageProps` de Next 16 requieren `.next/types` generados — no usar en código que `tsc --noEmit` revisa antes del build.
- Usuario seed: `demo@example.com` / `DemoPass123!` (creado por `supabase db reset`).

**F2a (Search + Domain) ✅ completado 2026-09-24**:
- Dominio en `src/domain/sources/` (una vez dentro de `app/`): `types.ts`, `FlightSource.ts`, `MockFlightSource.ts` (hash determinista, fixture `XXX` → `no_flights`) + tests vitest.
- CRUD searches: Server Actions en `app/actions/search.ts` + UI en `components/search/searches-view.tsx` (cliente).
- Runner: `app/api/searches/[id]/route.ts` (POST run async 202 + GET status, runtime nodejs). Ejecución mock end-to-end: `pending→running→completed`, upsert de `flight_options` (dedupe `search_id,dedupe_key`) + snapshot `flight_prices`. Poll en cliente: GET cada 600ms hasta `completed|degraded|failed`.
- E2E UI validado: crear/editar/desactivar/eliminar search, ejecutar con poll, `no_flights` → `completed` con mensaje. Checks locales verdes (lint, typecheck, 6 tests, build), CI GitHub OK. Commit `db4248d`.
- Advertencia: el `useEffect` de cierre en `EditSearchForm` compara `state !== emptyState` (referencia), no `state &&`, para no cerrar el form al montar.

## Fases pendientes por orden

Ejecución: **F1–F5 ✅, F2c ✅, F7 ✅, F8 ✅, F9 ✅, F10 ✅** (verificado en producción real el 2026-10-02). **MVP cerrado.** **F6 Telegram pospuesta post-MVP por decisión del usuario (2026-10-02)**: no arrancarla sin que lo pida. **F11 agregación cableada el 2026-10-08 (tarjeta por fuente, sin fusión)**: `searchWithSequentialMerge` en `execute-search`, `flight_options.source_id`, badge de fuente en UI. **Fase booking en curso (2026-10-08)**: híbrido SerpAPI-baratísima (POST handoff) + Ignav top-3 (GET), `flight_options.booking_links`, genérico siempre visible. Aplazados: flexible-dates de Ignav, multidestino/geografía (decisión del usuario).

## Normas de trabajo

- Leer este skill y el plan antes de tocar código.
- No inventar decisiones: si algo no está en el plan congelado, consultar al usuario.
- Los tests no deben depender de red (fixtures + MockFlightSource).