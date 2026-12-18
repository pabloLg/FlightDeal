"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Flame, Plane } from "lucide-react";
import { cn } from "cn";

import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { cheapestIn } from "@/src/domain/deals/rank";
import {
  GROUP_BY_OPTIONS,
  groupDeals,
  type DealGroup,
  type GroupBy,
} from "@/src/domain/deals/group";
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

// The dashboard's most valuable module: every observed option of each active
// search, grouped so a profile with many routes does not become an endless
// feed. Favorites and cheapest stay first inside the profile currency group.
export function FeaturedDeals({
  deals,
  searchCount,
  featuredIsHonest,
  profileCurrency,
  initialGroupBy,
}: {
  deals: Deal[];
  searchCount: number;
  featuredIsHonest: boolean;
  profileCurrency: string;
  initialGroupBy: GroupBy;
}) {
  const singleSearch = searchCount === 1;
  const [groupBy, setGroupBy] = useState<GroupBy>(initialGroupBy);
  // null = default state per grouping: one group opens, many stay collapsed.
  const [expandedKeys, setExpandedKeys] = useState<Set<string> | null>(null);

  const groups = useMemo(() => groupDeals(deals, groupBy), [deals, groupBy]);
  const bestOptionId = deals[0]?.optionId;

  const changeGroup = (next: GroupBy) => {
    setGroupBy(next);
    setExpandedKeys(null);
    const params = new URLSearchParams(window.location.search);
    if (next === "destino") params.delete("agrupar");
    else params.set("agrupar", next);
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}`,
    );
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

  const selector =
    deals.length > 0 ? (
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        Agrupar por
        <select
          className="field-control h-8 rounded-lg border border-border bg-card px-2 text-sm text-ink"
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
    ) : undefined;

  return (
    <SectionCard
      id="opportunities"
      icon={<Flame className="size-5 text-opportunity" aria-hidden />}
      title={singleSearch ? "Tu mejor oportunidad" : "Oportunidades detectadas"}
      description={
        singleSearch
          ? "Todas las opciones observadas en tu ruta vigilada."
          : "Todas las opciones observadas en tus rutas, agrupadas por destino, ruta o búsqueda."
      }
      action={selector}
    >
      {searchCount === 0 ? (
        <EmptyState
          icon={<Plane className="size-8" aria-hidden />}
          title="☁️ Estamos esperando tus primeros resultados"
          body="Crea tu primera búsqueda arriba y aquí aparecerán las oportunidades que encontremos."
        />
      ) : deals.length === 0 ? (
        <EmptyState
          title="Todavía no hay precios"
          body="Tus rutas están monitorizadas. En cuanto se ejecute una búsqueda verás aquí los precios encontrados."
        />
      ) : (
        <div className="flex flex-col gap-4">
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
                  <div
                    id={panelId}
                    className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {group.deals.map((deal) => (
                      <DealCard
                        key={deal.optionId}
                        deal={deal}
                        featured={
                          featuredIsHonest && deal.optionId === bestOptionId
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </SectionCard>
  );
}
