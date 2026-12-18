# Dashboard y tarjeta de oportunidad — Auditoría UX/UI (2026-12-16)

Alcance: quitar «Mis búsquedas» del dashboard, llevar el botón **«Ejecutar
búsqueda»** completo a cada tarjeta de «Oportunidades detectadas» y mover la
gestión de búsquedas a `/searches/[id]`. La revisión visual se hace con las
skills `frontend-design`, `ui-ux-pro-max` y `web-design-guidelines`; sin
rediseño visual completo (la tarjeta de resultados `FlightDealCard` no se toca).

## Cambios funcionales

- `app/app/dashboard/page.tsx`: fuera `<section id="searches">` y
  `SearchesView`; `DealCard` recibe `searchEnabled: s.enabled` para cada
  oportunidad.
- `app/components/layout/header-nav.tsx`: fuera el enlace y el icono de
  «Mis búsquedas» (quedan 4 enlaces).
- `app/components/search/searches-view.tsx` y su test: eliminados.
- `app/components/search/edit-search-form.tsx`: formulario de edición
  extraído (mismos campos, etiquetas visibles y `updateSearch`).
- `app/components/search/search-manage-panel.tsx`: tarjeta «Gestionar
  búsqueda» en `/searches/[id]` con Editar (despliega el form inline),
  Activar/Desactivar (`toggleSearch` + `router.refresh()`) y Eliminar con
  confirmación inline (`deleteSearch` + `router.replace("/dashboard")`).
- `app/app/searches/[id]/page.tsx`: selecciona `enabled` y monta el panel;
  copys de error y de umbral dejan de apuntar a «Mis búsquedas».
- `app/components/trends/trends-view.tsx` y
  `app/components/deals/price-history.tsx`: enlace/copy reorientados a
  `/dashboard` y «Gestionar búsqueda».
- `app/lib/search-run.tsx`: los errores se muestran también con toast y se
  capturan fallos de red (antes solo quedaban inline).

## Hallazgos por skill y correcciones

### web-design-guidelines

- **Contraste insuficiente de texto secundario**: `--muted-foreground`
  `#6b8192` sobre blanco/sky no llegaba a 4.5:1. Corregido a `#586f80` en
  `app/app/globals.css` (y declaración duplicada eliminada).
- **Cursor y foco ausentes en controles artesanales**: botones del
  `WeeklyCalendar`, `DateEmptyState`, `FavoriteButton`, `UpdateBanner` y
  `button.tsx` (cva base) ganan `cursor-pointer` y
  `focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none`.
- **Objetivo táctil**: botones de navegación de semana pasan a `size-11`
  (44 px) con iconos `ChevronLeft`/`ChevronRight` en vez de glifos `‹`/`›`.
- **Estados de botón**: «Ejecutar búsqueda» lleva `aria-busy`, `aria-label`
  con ruta, `title` que explica por qué está deshabilitado (otra búsqueda en
  curso o búsqueda pausada), `disabled:opacity-60` y `disabled:cursor-not-allowed`;
  `SearchManagePanel` usa `aria-expanded` + `aria-controls` en Editar,
  `role="alertdialog"` en la confirmación de borrado y `role="alert"` en
  errores.
- **Zona horaria coherente**: `fmtChecked` de `UpdateBanner` y `fmtDateTime`
  de `OfferCard` fijan `timeZone: "Europe/Madrid"` (evita discrepancias
  servidor/cliente en fechas).
- **Etiquetas legibles**: `text-[11px]` y `text-[10px]` de la tarjeta y del
  banner suben a `text-xs`.

### frontend-design

- **Jerarquía de acciones**: la tarjeta tiene un único CTA primario sólido,
  **«Ver oferta»** (reserva, `bg-brand`); «Ejecutar búsqueda» es un botón
  secundario outline a ancho completo con icono `RefreshCw` (gira con
  `motion-reduce:animate-none`), y «Ver vuelos» queda como botón
  secundario sky. Así lanzar la búsqueda es visible sin competir con la
  conversión principal.
- **Ruido eliminado**: ramas muertas de `OfferCard` (`isBestPrice`, badge
  `vía <fuente>`, bloque `providerLinks` con `splitPostData`) nunca recibidas
  desde su único llamador (`DealCard`) se borran junto a sus imports.
- **Columna lateral duplicada**: la tercera columna (media observada /
  última comprobación) se pliega en la columna de precio; la información
  aparece una sola vez.
- **Placeholder honesto**: «Oferta encontrada» sin enlace se sustituye por
  un estado discontinuo «Sin enlace de reserva».
- **Badge condicional**: «Mejor oportunidad» solo se pinta si `featured`.

### ui-ux-pro-max

- **Un run a la vez**: el botón de cada tarjeta se deshabilita mientras
  `runningId` existe; la tarjeta en curso muestra spinner y «Ejecutando…»,
  las demás explican «Ya hay una búsqueda en curso.».
- **Búsqueda pausada**: botón deshabilitado + nota que indica dónde
  activarla («Gestionar búsqueda» en su página de resultados); la tarjeta no
  promete una acción que no puede hacer.
- **Feedback de error**: el proveedor de ejecución lanza toast además del
  error inline, y los fallos de red del `fetch` ya no se pierden.
- **Confirmación destructiva**: eliminar exige confirmación inline con
  «Sí, eliminar» / «Cancelar»; mientras se envía muestra «Eliminando…».

## Verificación

- `npm run typecheck`, `npm run lint`, `npm test` (36 ficheros / 279 tests)
  y `npm run build` en verde.
- Tests nuevos: `app/components/deals/offer-card.test.tsx` (4) y
  `app/components/search/search-manage-panel.test.tsx` (4).
- Local con Playwright (Chromium) contra Supabase local (`_app`), sin lanzar
  ejecuciones reales (cuota SerpAPI):
  - 1440 px y 375 px: sin «Mis búsquedas», 0 `#searches`, 2 tarjetas de
    oportunidad con «Ejecutar búsqueda», nav con 4 enlaces, sin overflow
    horizontal a 375 px.
  - `/searches/[id]`: botones Editar / Desactivar / Eliminar presentes; Editar
    despliega el formulario con `Origen = MAD`; 0 errores de consola.

## Limitaciones conocidas

- `/searches/[id]` sigue devolviendo `notFound()` si la búsqueda no tiene
  ninguna ejecución: una búsqueda sin opciones observadas no tiene tarjeta en
  el dashboard (ni enlace a su gestión) tras quitar «Mis búsquedas».
- Los botones de la tarjeta no lanzan una ejecución real en las pruebas
  automáticas; el POST real y el polling siguen siendo los mismos de
  `/api/searches/[id]` que ya usaba el dashboard.
