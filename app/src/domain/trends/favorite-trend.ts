// Favorite trend overlay: the daily minimum the favorited itinerary itself
// reached, computed straight from flight_prices. Date-level like the route
// trends, and nothing is invented: a day without an observation simply does
// not exist in the series.

import { shiftIsoDate } from "./summary";

export type FavoriteObservation = {
  flight_option_id: string;
  price_eur: number | string;
  observed_at: string;
};

export type FavoriteTrend = {
  min: number;
  last: number;
  /** (last - first) / first * 100 over the window, null with a single day. */
  change: number | null;
};

// Same 7-day window the route trends use by default.
export function favoriteTrendsByOption(
  rows: FavoriteObservation[],
  todayIso: string,
  days = 7,
): Map<string, FavoriteTrend> {
  const from = shiftIsoDate(todayIso, -(days - 1));
  const byOption = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const day = row.observed_at.slice(0, 10);
    if (day > todayIso || day < from) continue;
    const price = Number(row.price_eur);
    const perDay = byOption.get(row.flight_option_id);
    if (perDay) {
      const current = perDay.get(day);
      if (current === undefined || price < current) perDay.set(day, price);
    } else {
      byOption.set(row.flight_option_id, new Map([[day, price]]));
    }
  }
  const out = new Map<string, FavoriteTrend>();
  for (const [optionId, perDay] of byOption) {
    const series = [...perDay.entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    );
    const min = Math.min(...series.map(([, price]) => price));
    const first = series[0][1];
    const last = series[series.length - 1][1];
    out.set(optionId, {
      min,
      last,
      change:
        series.length >= 2 && first > 0 ? ((last - first) / first) * 100 : null,
    });
  }
  return out;
}
