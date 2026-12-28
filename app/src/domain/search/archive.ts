// A search is archived once its departure date is in the past or the owner
// archived it manually. Without a date it only expires when archived manually.
// The SQL scheduler_tick() applies the same rule.
export type SearchDates = {
  depart_date: string | null;
  archived_at?: string | null;
};

export function isSearchExpired(search: SearchDates, today: string): boolean {
  return search.depart_date != null && search.depart_date < today;
}

export function isSearchArchived(search: SearchDates, today: string): boolean {
  return search.archived_at != null || isSearchExpired(search, today);
}
