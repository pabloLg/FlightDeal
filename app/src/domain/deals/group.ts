export type GroupBy = "destino" | "ruta" | "busqueda";

export const GROUP_BY_OPTIONS: { value: GroupBy; label: string }[] = [
  { value: "destino", label: "Destino" },
  { value: "ruta", label: "Ruta" },
  { value: "busqueda", label: "Búsqueda" },
];

// Valores ingleses usados por el primer deploy de la agrupación.
const LEGACY_GROUP_BY: Record<string, GroupBy> = {
  destination: "destino",
  route: "ruta",
  search: "busqueda",
};

export type GroupableDeal = {
  searchId: string;
  origin: string;
  destination: string;
};

export type DealGroup<T extends GroupableDeal> = {
  key: string;
  deals: T[];
};

function groupKey(deal: GroupableDeal, by: GroupBy): string {
  switch (by) {
    case "destino":
      return deal.destination;
    case "ruta":
      return `${deal.origin}>${deal.destination}`;
    case "busqueda":
      return deal.searchId;
  }
}

// Preserves the incoming ranking order both inside each group and for the
// groups themselves (a group leads when its best-ranked deal does).
export function groupDeals<T extends GroupableDeal>(
  deals: T[],
  by: GroupBy,
): DealGroup<T>[] {
  const groups: DealGroup<T>[] = [];
  const byKey = new Map<string, DealGroup<T>>();
  for (const deal of deals) {
    const key = groupKey(deal, by);
    const existing = byKey.get(key);
    if (existing) {
      existing.deals.push(deal);
      continue;
    }
    const group = { key, deals: [deal] };
    byKey.set(key, group);
    groups.push(group);
  }
  return groups;
}

export function parseGroupBy(value: string | string[] | undefined): GroupBy {
  const raw = Array.isArray(value) ? value[0] : value;
  const match = GROUP_BY_OPTIONS.find((option) => option.value === raw);
  if (match) return match.value;
  return (raw && LEGACY_GROUP_BY[raw]) || "destino";
}
