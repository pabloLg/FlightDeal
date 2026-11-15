import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { RecentAlertsCard } from "@/components/alerts/recent-alerts";
import { type Deal as DealType } from "@/components/deals/deal-card";
import { FeaturedDeals } from "@/components/deals/featured-deals";
import { SearchHero } from "@/components/search/search-hero";
import { SearchesView } from "@/components/search/searches-view";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { SearchRunProvider } from "@/lib/search-run";
import { cityMapFor } from "@/src/domain/sources/airports";
import { isoDaysAgo, outboundDepartDate } from "@/src/domain/deals/date-window";
import {
  cheapestIn,
  favoritesFirst,
  rankDeals,
  topIsProfileCurrency,
  type RankableDeal,
} from "@/src/domain/deals/rank";
import {
  buildTrends,
  pickDashboardRoutes,
  routeKeyOf,
  type SearchLike,
  type StatLike,
} from "@/src/domain/trends/summary";
import {
  favoriteTrendsByOption,
  type FavoriteObservation,
} from "@/src/domain/trends/favorite-trend";
import type { FlightLeg } from "@/src/domain/sources/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Descubrir | FlightDeal",
};

type ExecutionRow = {
  search_id: string;
  id: string;
  status: string;
  finished_at: string | null;
  created_at: string;
};

type FlightOptionRow = {
  id: string;
  search_id: string;
  execution_id: string;
  dedupe_key: string;
  price_eur: number;
  currency: string;
  airlines: string[] | null;
  total_duration_min: number | null;
  outbound_legs: unknown;
  inbound_legs: unknown;
};

type FavoriteRow = {
  search_id: string;
  dedupe_key: string;
  flight_option_id: string | null;
  price_eur: number | string;
  currency: string;
};

type StatRow = {
  search_id: string;
  stats_date: string;
  min_price_eur: number | null;
  avg_price_eur: number | null;
};

// Shape of a dispatch joined to its alert edge and, through it, its search.
// Only used to label the row with a route; nothing here is written back.
type DispatchRow = {
  id: string;
  price_eur: number;
  status: "dispatched" | "delivered" | "failed";
  dispatched_at: string;
  alerts_edge:
    | {
        threshold_eur: number | null;
        searches: { origin: string; destination: string } | { origin: string; destination: string }[];
      }
    | {
        threshold_eur: number | null;
        searches: { origin: string; destination: string } | { origin: string; destination: string }[];
      }[];
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Profile currency decides which group leads and which badge is honest, so
  // it is fetched next to the searches instead of at the end of the page.
  const [{ data: searches }, { data: profile }] = await Promise.all([
    supabase
      .from("searches")
      .select("*")
      .eq("profile_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("currency").eq("id", user.id).single(),
  ]);
  const profileCurrency = profile?.currency ?? "EUR";

  const searchIds = (searches ?? []).map((s) => s.id);

  const lastExecution = new Map<string, ExecutionRow>();
  const execRank = new Map<string, number>();
  const execById = new Map<string, ExecutionRow>();
  const baselineBySearch = new Map<string, number>();
  let statRows: StatRow[] = [];
  if (searchIds.length > 0) {
    // Executions and stats share no dependency, so they run together.
    const [{ data: executions }, { data: stats }] = await Promise.all([
      supabase
        .from("search_executions")
        .select("search_id, id, status, finished_at, created_at")
        .in("search_id", searchIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("price_stats_daily")
        .select("search_id, stats_date, min_price_eur, avg_price_eur")
        .in("search_id", searchIds)
        .gte("stats_date", isoDaysAgo(30)),
    ]);

    // Executions arrive newest first, so the array index is a per-search "how
    // recent" rank. Both maps are read below to keep, per search, the newest
    // run that actually returned rows.
    ((executions ?? []) as ExecutionRow[]).forEach((exec, i) => {
      execRank.set(exec.id, i);
      execById.set(exec.id, exec);
      if (!lastExecution.has(exec.search_id))
        lastExecution.set(exec.search_id, exec);
    });

    const avgAcc = new Map<string, { sum: number; n: number }>();
    statRows = (stats ?? []) as StatRow[];
    for (const s of statRows) {
      if (s.avg_price_eur != null) {
        const acc = avgAcc.get(s.search_id) ?? { sum: 0, n: 0 };
        acc.sum += Number(s.avg_price_eur);
        acc.n += 1;
        avgAcc.set(s.search_id, acc);
      }
    }
    for (const [id, acc] of avgAcc) {
      baselineBySearch.set(id, acc.sum / acc.n);
    }
  }

  const optionsBySearch = new Map<string, FlightOptionRow[]>();
  const availableDatesBySearch = new Map<string, Set<string>>();
  const displayExecBySearch = new Map<string, ExecutionRow>();
  if (searchIds.length > 0) {
    // Options belong to the search, not to one run: every execution's rows
    // coexist in flight_options (the dedupe key folds in the departure date).
    // A degraded run persists nothing, so picking it as "the results run"
    // blanked prices a previous good run had already found. Keep, per search,
    // the rows of the newest execution that actually returned some.
    const { data: options } = await supabase
      .from("flight_options")
      .select(
        "id, search_id, execution_id, dedupe_key, price_eur, currency, airlines, total_duration_min, outbound_legs, inbound_legs",
      )
      .in("search_id", searchIds)
      .order("price_eur", { ascending: true });
    const rows = (options ?? []) as FlightOptionRow[];

    const bestRank = new Map<string, number>();
    for (const opt of rows) {
      const rank = execRank.get(opt.execution_id) ?? Number.POSITIVE_INFINITY;
      const current = bestRank.get(opt.search_id);
      if (current === undefined || rank < current) {
        bestRank.set(opt.search_id, rank);
        const exec = execById.get(opt.execution_id);
        if (exec) displayExecBySearch.set(opt.search_id, exec);
      }
    }

    for (const opt of rows) {
      const winner = displayExecBySearch.get(opt.search_id);
      if (!winner || winner.id !== opt.execution_id) continue;
      const list = optionsBySearch.get(opt.search_id);
      if (list) list.push(opt);
      else optionsBySearch.set(opt.search_id, [opt]);

      const outDate = outboundDepartDate(opt.outbound_legs);
      if (outDate) {
        const dates = availableDatesBySearch.get(opt.search_id);
        if (dates) dates.add(outDate);
        else availableDatesBySearch.set(opt.search_id, new Set([outDate]));
      }
    }
  }

  const { data: favorites } = await supabase
    .from("favorite_deals")
    .select("search_id, dedupe_key, flight_option_id, price_eur, currency");
  const favoriteKeys = new Set(
    (favorites ?? []).map((f) => `${f.search_id}:${f.dedupe_key}`),
  );

  // Observed history of the favorited itineraries, so the trends card can show
  // the favorite's own price line and not only the route-level minimum.
  const favoriteOptionIds = [
    ...new Set(
      (favorites ?? [])
        .map((f) => f.flight_option_id)
        .filter((v): v is string => v != null),
    ),
  ];
  let favPriceRows: FavoriteObservation[] = [];
  if (favoriteOptionIds.length > 0) {
    const { data: favPrices } = await supabase
      .from("flight_prices")
      .select("flight_option_id, price_eur, observed_at")
      .in("flight_option_id", favoriteOptionIds)
      .gte("observed_at", isoDaysAgo(6))
      .order("observed_at", { ascending: false });
    favPriceRows = (favPrices ?? []) as FavoriteObservation[];
  }

  // City names for every airport the page is about to draw, resolved once from
  // the static dataset and shared by all cards.
  const codes = new Set<string>();
  for (const s of searches ?? []) {
    codes.add(s.origin);
    codes.add(s.destination);
  }
  for (const list of optionsBySearch.values()) {
    for (const opt of list) {
      for (const leg of (opt.outbound_legs as FlightLeg[] | null) ?? []) {
        codes.add(leg.departAirport);
        codes.add(leg.arriveAirport);
      }
    }
  }
  const cities = cityMapFor(codes);

  // Cheapest option per search with the currency it was quoted in: a search
  // whose sources quote different currencies shows the profile-currency one
  // and never an assumed EUR.
  const cheapestBySearch = new Map<string, RankableDeal>();
  for (const [id, list] of optionsBySearch) {
    const cheapest = cheapestIn(
      list.map((opt) => ({ price: Number(opt.price_eur), currency: opt.currency })),
      profileCurrency,
    );
    if (cheapest) cheapestBySearch.set(id, cheapest);
  }

  const deals: DealType[] = (searches ?? [])
    .flatMap((s) => {
      // When the newest run degraded, the prices on screen are the last good
      // run's, so the freshness chip must date them, not the failed attempt.
      const executedAt =
        (displayExecBySearch.get(s.id) ?? lastExecution.get(s.id))?.finished_at ??
        null;
      const baseline = baselineBySearch.get(s.id) ?? null;
      const availableDates = [...(availableDatesBySearch.get(s.id) ?? [])].sort();
      const executionStatus = lastExecution.get(s.id)?.status ?? null;
      return (optionsBySearch.get(s.id) ?? []).map(
        (opt) =>
          ({
            searchId: s.id,
            optionId: opt.id,
            origin: s.origin,
            destination: s.destination,
            departDate: s.depart_date,
            returnDate: s.return_date,
            tripType: s.trip_type,
            cabinClass: s.cabin_class,
            stops: s.stops,
            adults: s.adults,
            price: Number(opt.price_eur),
            currency: opt.currency,
            airlines: opt.airlines ?? [],
            legs: (opt.outbound_legs ?? []) as FlightLeg[],
            totalDurationMin: opt.total_duration_min,
            baseline,
            executedAt,
            availableDates,
            executionStatus,
            cities,
            isFavorite: favoriteKeys.has(`${s.id}:${opt.dedupe_key}`),
          }) satisfies DealType,
      );
    });

  // Amounts in different currencies are never compared: the profile-currency
  // group leads and only that group earns the global "best opportunity" badge.
  // Favorites float to the front afterwards, keeping that ranking inside each
  // group.
  const rankedDeals = favoritesFirst(rankDeals(deals, profileCurrency));
  const featuredIsHonest = topIsProfileCurrency(rankedDeals, profileCurrency);

  // Trends as a compact teaser: the /trends page owns the full picture. This
  // only decides which few routes fit here, and it never scores "best
  // opportunity": recent observations first, drops among them, then the rest.
  const today = isoDaysAgo(0);

  // Favorite overlay: routes the user favorited lead the list and carry the
  // favorite's own observed price. Same currency rule as the deals ranking:
  // amounts are never compared across currencies, the profile-currency
  // favorite leads and the displayed price keeps its own currency.
  const favTrendByOption = favoriteTrendsByOption(favPriceRows, today);
  const searchById = new Map((searches ?? []).map((s) => [s.id, s]));
  const favCandidatesByRoute = new Map<
    string,
    { price: number; currency: string; change: number | null }[]
  >();
  for (const f of (favorites ?? []) as FavoriteRow[]) {
    const s = searchById.get(f.search_id);
    if (!s) continue;
    const trend = f.flight_option_id
      ? favTrendByOption.get(f.flight_option_id)
      : undefined;
    const key = routeKeyOf(s);
    const candidates = favCandidatesByRoute.get(key);
    const candidate = {
      price: Number(f.price_eur),
      currency: f.currency,
      change: trend?.change ?? null,
    };
    if (candidates) candidates.push(candidate);
    else favCandidatesByRoute.set(key, [candidate]);
  }
  const favByRoute = new Map<
    string,
    { price: number; currency: string; change: number | null }
  >();
  for (const [key, candidates] of favCandidatesByRoute) {
    const pick = cheapestIn(candidates, profileCurrency);
    const chosen = candidates.find((c) => c === pick);
    if (chosen) favByRoute.set(key, chosen);
  }

  const rankedTrends = pickDashboardRoutes(
    buildTrends(
      (searches ?? []).map(
        (s) =>
          ({
            id: s.id,
            origin: s.origin,
            destination: s.destination,
            depart_date: s.depart_date,
            return_date: s.return_date,
            trip_type: s.trip_type,
            date_flex_days: s.date_flex_days,
          }) satisfies SearchLike,
      ),
      statRows.map(
        (s) =>
          ({
            search_id: s.search_id,
            stats_date: s.stats_date,
            min_price_eur: s.min_price_eur,
          }) satisfies StatLike,
      ),
      Object.fromEntries(
        (searches ?? []).map((s) => [
          s.id,
          lastExecution.get(s.id)?.finished_at ?? null,
        ]),
      ),
      { period: "7", today },
    ),
    today,
    3,
  );
  // Favorited routes always make the teaser, ahead of the recency pick.
  const favoriteRouteKeys = new Set(favByRoute.keys());
  const dashboardTrends = [
    ...rankedTrends.filter((t) => favoriteRouteKeys.has(t.key)),
    ...rankedTrends.filter((t) => !favoriteRouteKeys.has(t.key)),
  ];

  // Recent alerts, scoped to this profile by RLS. The join to searches exists
  // only to label each dispatch with its route; there is no second source of
  // truth for alerts. Dispatches store price_eur: alerts are evaluated
  // against a EUR threshold, so both numbers are shown in EUR.
  const { data: dispatches } = await supabase
    .from("alert_dispatches")
    .select(
      "id, price_eur, status, dispatched_at, alerts_edge!inner(threshold_eur, searches!inner(origin, destination))",
    )
    .order("dispatched_at", { ascending: false })
    .limit(8);

  const recentAlerts = ((dispatches ?? []) as unknown as DispatchRow[]).map(
    (dispatch) => {
      const edge = Array.isArray(dispatch.alerts_edge)
        ? dispatch.alerts_edge[0]
        : dispatch.alerts_edge;
      const search = Array.isArray(edge?.searches)
        ? edge.searches[0]
        : edge?.searches;
      return {
        id: dispatch.id,
        route: search
          ? `${search.origin} → ${search.destination}`
          : "Ruta desconocida",
        thresholdEur: edge?.threshold_eur ?? null,
        price: Number(dispatch.price_eur),
        status: dispatch.status,
        dispatchedAt: dispatch.dispatched_at,
      };
    },
  );

  const lastCheckedAt = (searches ?? [])
    .map((s) => lastExecution.get(s.id)?.finished_at ?? null)
    .filter((value): value is string => value != null)
    .sort()
    .at(-1) ?? null;

  return (
    <SearchRunProvider>
      <main className="mx-auto flex w-full max-w-[1420px] flex-col gap-8 px-6 pb-16">
      <SearchHero
        summary={{
          searches: searchIds.length,
          priced: cheapestBySearch.size,
          lastCheckedAt,
        }}
      />

      <FeaturedDeals
        deals={rankedDeals}
        searchCount={searchIds.length}
        featuredIsHonest={featuredIsHonest}
      />

      <section id="searches" className="scroll-mt-24">
        <SearchesView
          searches={(searches ?? []).map((s) => ({
            ...s,
            lastExecution: lastExecution.get(s.id) ?? null,
            bestPrice: cheapestBySearch.get(s.id) ?? null,
          }))}
          currency={profileCurrency}
        />
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section id="trends" className="scroll-mt-24">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Tendencias</CardTitle>
              <CardDescription>
                Mínimos observados por ruta en los últimos 7 días. ♥ es el
                precio de tu favorito.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {dashboardTrends.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Todavía no hay datos. Ejecuta una búsqueda para ver tendencias.
                </p>
              ) : (
                <>
                  {profileCurrency !== "EUR" && (
                    <p className="text-xs text-muted-foreground">
                      Histórico disponible en EUR.
                    </p>
                  )}
                  <ul className="flex flex-col gap-2">
                    {dashboardTrends.map((route) => {
                      const fav = favByRoute.get(route.key);
                      return (
                        <li
                          key={route.key}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-sm"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="font-medium text-brand-dark">
                              {route.origin} → {route.destination}
                            </span>
                            {route.change !== null && route.change < 0 && (
                              <Badge variant="ok">
                                ↓ {Math.abs(route.change).toFixed(0)}%
                              </Badge>
                            )}
                          </span>
                          <span className="shrink-0 text-muted-foreground">
                            {fav && (
                              <span
                                className="mr-2 font-medium text-brand"
                                title="Tu vuelo favorito"
                              >
                                ♥ {fav.price.toFixed(2)} {fav.currency}
                              </span>
                            )}
                            desde {route.minPeriod.toFixed(2)} EUR
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
              <Link
                href="/trends"
                className="text-sm font-semibold text-brand hover:underline"
              >
                Ver todas las tendencias →
              </Link>
            </CardContent>
          </Card>
        </section>

        <div className="scroll-mt-24">
          <RecentAlertsCard alerts={recentAlerts} />
        </div>
      </div>
      </main>
    </SearchRunProvider>
  );
}
