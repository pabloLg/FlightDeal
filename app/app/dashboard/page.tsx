import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { type Deal as DealType } from "@/components/deals/deal-card";
import { FeaturedDeals } from "@/components/deals/featured-deals";
import type { SearchRow } from "@/components/search/edit-search-form";
import { SearchHero } from "@/components/search/search-hero";
import { createClient } from "@/lib/supabase/server";
import { SearchRunProvider } from "@/lib/search-run";
import { cityMapFor } from "@/src/domain/sources/airports";
import { isoDaysAgo, outboundDepartDate } from "@/src/domain/deals/date-window";
import { parseGroupBy } from "@/src/domain/deals/group";
import { parseOrderBy } from "@/src/domain/deals/order";
import { cheapestIn, type RankableDeal } from "@/src/domain/deals/rank";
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

type StatRow = {
  search_id: string;
  stats_date: string;
  min_price_eur: number | null;
  avg_price_eur: number | null;
};

function toSearchRow(s: SearchRow): SearchRow {
  return {
    id: s.id,
    origin: s.origin,
    destination: s.destination,
    depart_date: s.depart_date,
    return_date: s.return_date,
    trip_type: s.trip_type,
    cabin_class: s.cabin_class,
    stops: s.stops,
    adults: s.adults,
    enabled: s.enabled,
    alert_threshold_eur: s.alert_threshold_eur,
    date_flex_days: s.date_flex_days,
    run_interval_hours: s.run_interval_hours,
  };
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const sp = await searchParams;
  const initialGroupBy = parseGroupBy(sp.agrupar);
  const initialOrderBy = parseOrderBy(sp.orden);
  const today = isoDaysAgo(0);

  // Profile currency decides which group leads and which badge is honest, so
  // it is fetched next to the searches instead of at the end of the page.
  const [{ data: searches }, { data: profile }] = await Promise.all([
    supabase
      .from("searches")
      .select("*")
      .eq("profile_id", user.id)
      .is("archived_at", null)
      .or(`depart_date.is.null,depart_date.gte.${today}`)
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("currency").eq("id", user.id).single(),
  ]);
  const profileCurrency = profile?.currency ?? "EUR";
  const activeSearches = (searches ?? []) as unknown as (SearchRow & {
    created_at: string;
  })[];

  const searchIds = activeSearches.map((s) => s.id);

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
    .select("search_id, dedupe_key");
  const favoriteKeys = new Set(
    (favorites ?? []).map((f) => `${f.search_id}:${f.dedupe_key}`),
  );

  // City names for every airport the page is about to draw, resolved once from
  // the static dataset and shared by all cards.
  const codes = new Set<string>();
  for (const s of activeSearches) {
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
  const cheapestBySearch = new Map<
    string,
    RankableDeal & { opt: FlightOptionRow }
  >();
  for (const [id, list] of optionsBySearch) {
    const cheapest = cheapestIn(
      list.map((opt) => ({
        price: Number(opt.price_eur),
        currency: opt.currency,
        opt,
      })),
      profileCurrency,
    );
    if (cheapest) cheapestBySearch.set(id, cheapest);
  }

  // One card per search: its best offer (cheapest observed option), as before
  // the favorites/grouping refactor expanded every option.
  const deals: DealType[] = activeSearches.flatMap((s) => {
    const cheapest = cheapestBySearch.get(s.id);
    if (!cheapest) return [];
    const opt = cheapest.opt;
    // When the newest run degraded, the prices on screen are the last good
    // run's, so the freshness chip must date them, not the failed attempt.
    const executedAt =
      (displayExecBySearch.get(s.id) ?? lastExecution.get(s.id))?.finished_at ??
      null;
    const baseline = baselineBySearch.get(s.id) ?? null;
    const availableDates = [...(availableDatesBySearch.get(s.id) ?? [])].sort();
    const executionStatus = lastExecution.get(s.id)?.status ?? null;
    return [
      {
        searchId: s.id,
        search: toSearchRow(s),
        optionId: opt.id,
        origin: s.origin,
        destination: s.destination,
        departDate: s.depart_date,
        returnDate: s.return_date,
        tripType: s.trip_type,
        cabinClass: s.cabin_class,
        stops: s.stops,
        adults: s.adults,
        searchEnabled: s.enabled,
        price: Number(opt.price_eur),
        currency: opt.currency,
        airlines: opt.airlines ?? [],
        legs: (opt.outbound_legs ?? []) as FlightLeg[],
        totalDurationMin: opt.total_duration_min,
        baseline,
        createdAt: s.created_at,
        executedAt,
        availableDates,
        executionStatus,
        cities,
        isFavorite: favoriteKeys.has(`${s.id}:${opt.dedupe_key}`),
      } satisfies DealType,
    ];
  });

  const lastCheckedAt = activeSearches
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
        deals={deals}
        emptySearches={activeSearches
          .filter((s) => !cheapestBySearch.has(s.id))
          .map((s) => ({
            search: toSearchRow(s),
            executionStatus: lastExecution.get(s.id)?.status ?? null,
            cities,
          }))}
        searchCount={searchIds.length}
        profileCurrency={profileCurrency}
        initialGroupBy={initialGroupBy}
        initialOrderBy={initialOrderBy}
      />
      </main>
    </SearchRunProvider>
  );
}
