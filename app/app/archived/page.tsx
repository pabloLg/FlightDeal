import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Archive } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { createClient } from "@/lib/supabase/server";
import { isoDaysAgo } from "@/src/domain/deals/date-window";
import { cityMapFor } from "@/src/domain/sources/airports";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Archivados | FlightDeal",
};

type ArchivedSearch = {
  id: string;
  origin: string;
  destination: string;
  depart_date: string | null;
  return_date: string | null;
  trip_type: "round_trip" | "one_way";
};

const fmtDay = (iso: string | null) => {
  if (!iso) return "—";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

export default async function ArchivedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const today = isoDaysAgo(0);
  const { data: searches } = await supabase
    .from("searches")
    .select("id, origin, destination, depart_date, return_date, trip_type")
    .eq("profile_id", user.id)
    .not("depart_date", "is", null)
    .lt("depart_date", today)
    .order("depart_date", { ascending: false });

  const rows = (searches ?? []) as ArchivedSearch[];
  const codes = new Set<string>();
  for (const search of rows) {
    codes.add(search.origin);
    codes.add(search.destination);
  }
  const cities = cityMapFor(codes);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-6 pb-16">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-dark">
          Búsquedas archivadas
        </h1>
        <p className="text-sm text-muted-foreground">
          Búsquedas cuya fecha de salida ya pasó. No se ejecutan en las
          comprobaciones programadas.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Archive className="size-8" aria-hidden />}
          title="Sin búsquedas archivadas"
          body="Cuando pase la fecha de salida de una búsqueda, aparecerá aquí."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((search) => (
            <li
              key={search.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card p-4 shadow-soft ring-1 ring-foreground/10"
            >
              <div className="min-w-0">
                <div className="font-semibold text-brand-dark">
                  {search.origin} → {search.destination}
                </div>
                <div className="text-xs text-muted-foreground">
                  {cities[search.origin] ?? search.origin} →{" "}
                  {cities[search.destination] ?? search.destination}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Salida {fmtDay(search.depart_date)}
                  {search.trip_type === "round_trip"
                    ? ` · Regreso ${fmtDay(search.return_date)}`
                    : " · Solo ida"}
                </div>
              </div>
              <Link
                href={`/searches/${search.id}`}
                className="text-sm font-semibold text-brand hover:underline"
              >
                Ver resultados →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
