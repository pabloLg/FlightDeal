import { rankDeals, type RankableDeal } from "./rank";

export type OrderBy = "fecha" | "precio";

export const ORDER_BY_OPTIONS: { value: OrderBy; label: string }[] = [
  { value: "fecha", label: "Fecha de búsqueda" },
  { value: "precio", label: "Precio" },
];

// La fecha de búsqueda es la de creación (`searches.created_at`). Por defecto
// las más recientes primero; el precio conserva el ranking con moneda del perfil.
export function parseOrderBy(value: string | string[] | undefined): OrderBy {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "precio" ? "precio" : "fecha";
}

export function orderDeals<T extends RankableDeal & { createdAt: string }>(
  deals: T[],
  by: OrderBy,
  profileCurrency: string,
): T[] {
  if (by === "precio") return rankDeals(deals, profileCurrency);
  return [...deals].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
