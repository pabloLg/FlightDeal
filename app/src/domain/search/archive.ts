// A search is archived once its departure date is in the past. Without a date
// it never expires. The SQL scheduler_tick() applies the same rule.
export type SearchDates = {
  depart_date: string | null;
};

export function isSearchExpired(search: SearchDates, today: string): boolean {
  return search.depart_date != null && search.depart_date < today;
}
