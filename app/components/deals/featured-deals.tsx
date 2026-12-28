"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronDown, Flame, Plane } from "lucide-react";
import { cn } from "cn";

import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import type { SearchRow } from "@/components/search/edit-search-form";
import { SearchQuickActions } from "@/components/search/search-quick-actions";
import {
  GROUP_BY_OPTIONS,
  groupDeals,
  type DealGroup,
  type GroupBy,
} from "@/src/domain/deals/group";
import {
  ORDER_BY_OPTIONS,
  orderDeals,
  type OrderBy,
} from "@/src/domain/deals/order";
import {
  cheapestIn,
  rankDeals,
  topIsProfileCurrency,
} from "@/src/domain/deals/rank";
import { DealCard, type Deal } from "./deal-card";

function groupHeading(group: DealGroup<Deal>, by: GroupBy) {
  const first = group.deals[0];
  const cities = first.cities;
  const fromCity = cities[first.origin] ?? first.origin;
  const toCity = cities[first.destination] ?? first.destination;

  if (by === "destino") {
    const origins = [...new Set(group.deals.map((deal) => deal.origin))];
    return {
      title: `${toCity} (${first.destination})`,
      subtitle: `Desde ${origins
        .map((code) => `${cities[code] ?? code} (${code})`)
        .join(", ")}`,
    };
  }

  if (by === "ruta") {
    return {
      title: `${first.origin} → ${first.destination}`,
      subtitle: `${fromCity} → ${toCity}`,
    };
  }

  const start = first.departDate ? `Salida ${first.departDate}` : "Sin fecha fija";
  const back = first.returnDate ? ` · regreso ${first.returnDate}` : "";
  const trip = first.tripType === "one_way" ? " · solo ida" : "";
  return {
    title: `${first.origin} → ${first.destination}`,
    subtitle: `${start}${back}${trip}`,
  };
}

export type EmptySearch = {
  search: SearchRow;
  executionStatus: string | null;
  cities: Record<string, string>;
};

function emptySearchMessage(status: string | null): string {
  if (status === "pending" || status === "running") return "Buscando vuelos…";
  if (status === "degraded") return "La última búsqueda no pudo consultar las fuentes.";
  if (status === "failed") return "La última búsqueda falló.";
  if (status === "completed") return "No se encontraron vuelos para esta fecha.";
  return "Todavía no se ha ejecutado esta búsqueda.";
}

function EmptySearchCard({ item }: { item: EmptySearch }) {
  const search = item.search;
  const city = (code: string) => item.cities[code] ?? code;
  const dates = search.depart_date ? `Salida ${search.depart_date}` : "Sin fecha fija";
  const back = search.return_date ? ` · regreso ${search.return_date}` : "";
  const trip = search.trip_type === "one_way" ? " · solo ida" : "";
  return (
    <article className="overflow-hidden rounded-[25px] border border-dashed border-border bg-card shadow-soft">
      <div className="flex items-center gap-3 p-5 pb-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sky text-brand" aria-hidden>
          <Plane className="size-5" />
        </div>
        <div className="min-w-0">
          <h4 className="text-lg font-extrabold tracking-tight text-brand-dark">
            {search.origin} <span className="text-brand">→</span> {search.destination}
          </h4>
          <div className="truncate text-xs text-muted-foreground">
            {city(search.origin)} ({search.origin}) → {city(search.destination)} ({search.destination})
          </div>
        </div>
      </div>
      <SearchQuickActions search={search} />
      <div className="flex flex-col gap-3 p-5 pt-4">
        <div className="text-xs text-muted-foreground">
          {dates}
          {back}
          {trip}
        </div>
        <p className="text-sm text-muted-foreground">{emptySearchMessage(item.executionStatus)}</p>
        <Link
          className="flex min-h-11 items-center justify-center rounded-xl border border-brand/40 bg-sky px-3 text-sm font-extrabold text-brand-dark transition-colors hover:bg-sky-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          href={`/searches/${search.id}`}
        >
          Ver vuelos
        </Link>
      </div>
    </article>
  );
}

// The dashboard's most valuable module: the best observed option of each
// search, favorites in their own block first and the rest grouped by the
// selected criterion (destino/ruta/búsqueda); both ordered by search creation
// date (default) or price. Searches with no offer yet keep a card of their own.
export function FeaturedDeals({
  deals,
  emptySearches = [],
  searchCount,
  profileCurrency,
  initialGroupBy,
  initialOrderBy,
}: {
  deals: Deal[];
  emptySearches?: EmptySearch[];
  searchCount: number;
  profileCurrency: string;
  initialGroupBy: GroupBy;
  initialOrderBy: OrderBy;
}) {
  const singleSearch = searchCount === 1;
  const [groupBy, setGroupBy] = useState<GroupBy>(initialGroupBy);
  const [orderBy, setOrderBy] = useState<OrderBy>(initialOrderBy);
  // null = default state per grouping: one group opens, many stay collapsed.
  const [expandedKeys, setExpandedKeys] = useState<Set<string> | null>(null);

  const sorted = useMemo(
    () => orderDeals(deals, orderBy, profileCurrency),
    [deals, orderBy, profileCurrency],
  );
  const favorites = useMemo(
    () => sorted.filter((deal) => deal.isFavorite),
    [sorted],
  );
  const rest = useMemo(
    () => sorted.filter((deal) => !deal.isFavorite),
    [sorted],
  );
  const groups = useMemo(() => groupDeals(rest, groupBy), [rest, groupBy]);

  // El badge "mejor oportunidad" es la oferta más barata en moneda del perfil,
  // independiente del orden visible (ordenar por fecha no debe moverlo).
  const priceOrdered = useMemo(
    () => rankDeals(deals, profileCurrency),
    [deals, profileCurrency],
  );
  const featuredOptionId = topIsProfileCurrency(priceOrdered, profileCurrency)
    ? (priceOrdered[0]?.optionId ?? null)
    : null;

  const updateParams = (mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(window.location.search);
    mutate(params);
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}`,
    );
  };

  const changeGroup = (next: GroupBy) => {
    setGroupBy(next);
    setExpandedKeys(null);
    updateParams((params) => {
      if (next === "destino") params.delete("agrupar");
      else params.set("agrupar", next);
    });
  };

  const changeOrder = (next: OrderBy) => {
    setOrderBy(next);
    updateParams((params) => {
      if (next === "fecha") params.delete("orden");
      else params.set("orden", next);
    });
  };

  const isOpen = (key: string) =>
    expandedKeys === null
      ? groups.length === 1
      : expandedKeys.has(key);

  const toggleGroup = (key: string) => {
    setExpandedKeys((prev) => {
      const base =
        prev ??
        new Set(groups.length === 1 ? groups.map((group) => group.key) : []);
      const next = new Set(base);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectClass =
    "field-control h-8 rounded-lg border border-border bg-card px-2 text-sm text-ink";

  const selector =
    deals.length > 0 ? (
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Agrupar por
          <select
            className={selectClass}
            value={groupBy}
            onChange={(event) => changeGroup(event.target.value as GroupBy)}
          >
            {GROUP_BY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Ordenar por
          <select
            className={selectClass}
            value={orderBy}
            onChange={(event) => changeOrder(event.target.value as OrderBy)}
          >
            {ORDER_BY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    ) : undefined;

  const grid = (list: Deal[]) => (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((deal) => (
        <DealCard
          key={deal.optionId}
          deal={deal}
          featured={deal.optionId === featuredOptionId}
        />
      ))}
    </div>
  );

  return (
    <SectionCard
      id="opportunities"
      icon={<Flame className="size-5 text-opportunity" aria-hidden />}
      title={singleSearch ? "Tu mejor oportunidad" : "Oportunidades detectadas"}
      description={
        singleSearch
          ? "El mejor precio observado en tu ruta vigilada."
          : "El mejor precio observado en cada una de tus rutas."
      }
      action={selector}
    >
      {searchCount === 0 ? (
        <EmptyState
          icon={<Plane className="size-8" aria-hidden />}
          title="☁️ Estamos esperando tus primeros resultados"
          body="Crea tu primera búsqueda arriba y aquí aparecerán las oportunidades que encontremos."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {favorites.length > 0 && (
            <section className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-brand-dark">Favoritos</h3>
              {grid(favorites)}
            </section>
          )}
          {groups.map((group, index) => {
            const open = isOpen(group.key);
            const heading = groupHeading(group, groupBy);
            const cheapest = cheapestIn(
              group.deals.map((deal) => ({
                price: deal.price,
                currency: deal.currency,
              })),
              profileCurrency,
            );
            const panelId = `deals-group-${index}`;
            return (
              <div key={group.key} className="flex flex-col gap-3">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => toggleGroup(group.key)}
                  className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-brand/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-brand transition-transform",
                        open && "rotate-180",
                      )}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span className="block font-bold text-brand-dark">
                        {heading.title}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {heading.subtitle}
                      </span>
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      {group.deals.length} oferta
                      {group.deals.length > 1 ? "s" : ""}
                    </span>
                    {cheapest ? (
                      <span className="font-semibold text-brand-dark tabular-nums">
                        desde {cheapest.price.toFixed(0)} {cheapest.currency}
                      </span>
                    ) : null}
                  </span>
                </button>
                {open && (
                  <div id={panelId} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {group.deals.map((deal) => (
                      <DealCard
                        key={deal.optionId}
                        deal={deal}
                        featured={deal.optionId === featuredOptionId}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {emptySearches.length > 0 && (
            <section className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-brand-dark">
                Sin oferta todavía
              </h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {emptySearches.map((item) => (
                  <EmptySearchCard key={item.search.id} item={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </SectionCard>
  );
}
