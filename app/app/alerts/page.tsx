import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { cn } from "cn";

import { AlertList, type AlertItem } from "@/components/alerts/alert-list";
import { EmptyState } from "@/components/ui/empty-state";
import { createClient } from "@/lib/supabase/server";
import { isoDaysAgo } from "@/src/domain/deals/date-window";
import { isSearchArchived } from "@/src/domain/search/archive";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Alertas | FlightDeal",
};

type AlertSearch = {
  origin: string;
  destination: string;
  depart_date: string | null;
  archived_at: string | null;
};

type AlertEdge = {
  threshold_eur: number | null;
  searches: AlertSearch | AlertSearch[];
};

type DispatchRow = {
  id: string;
  price_eur: number;
  status: "dispatched" | "delivered" | "failed";
  dispatched_at: string;
  alerts_edge: AlertEdge | AlertEdge[];
};

type AlertWithDate = AlertItem & { archived: boolean };

function first<T>(value: T | T[] | undefined): T | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const tab = sp.tab === "archivadas" ? "archivadas" : "activas";

  const today = isoDaysAgo(0);
  const { data: dispatches } = await supabase
    .from("alert_dispatches")
    .select(
      "id, price_eur, status, dispatched_at, alerts_edge!inner(threshold_eur, searches!inner(origin, destination, depart_date, archived_at))",
    )
    .order("dispatched_at", { ascending: false });

  const rows: AlertWithDate[] = ((dispatches ?? []) as unknown as DispatchRow[]).map(
    (dispatch) => {
      const edge = first(dispatch.alerts_edge);
      const search = edge ? first(edge.searches) : undefined;
      return {
        id: dispatch.id,
        route: search
          ? `${search.origin} → ${search.destination}`
          : "Ruta desconocida",
        thresholdEur: edge?.threshold_eur ?? null,
        price: Number(dispatch.price_eur),
        status: dispatch.status,
        dispatchedAt: dispatch.dispatched_at,
        archived:
          search != null &&
          isSearchArchived(
            {
              depart_date: search.depart_date,
              archived_at: search.archived_at,
            },
            today,
          ),
      };
    },
  );

  const active = rows.filter((row) => !row.archived);
  const archived = rows.filter((row) => row.archived);
  const shown = tab === "archivadas" ? archived : active;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-6 pb-16">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-dark">
          Alertas
        </h1>
        <p className="text-sm text-muted-foreground">
          Avisos disparados por tus umbrales. Las alertas de búsquedas vencidas
          o archivadas se muestran en Archivadas.
        </p>
      </div>

      <nav
        aria-label="Estado de las alertas"
        className="flex w-fit gap-1 rounded-xl bg-card p-1 ring-1 ring-foreground/10"
      >
        <Link
          href="/alerts"
          aria-current={tab === "activas" ? "page" : undefined}
          className={cn(
            "min-h-9 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            tab === "activas"
              ? "bg-sky-2 text-brand-dark"
              : "text-muted-foreground hover:text-brand-dark",
          )}
        >
          Activas ({active.length})
        </Link>
        <Link
          href="/alerts?tab=archivadas"
          aria-current={tab === "archivadas" ? "page" : undefined}
          className={cn(
            "min-h-9 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            tab === "archivadas"
              ? "bg-sky-2 text-brand-dark"
              : "text-muted-foreground hover:text-brand-dark",
          )}
        >
          Archivadas ({archived.length})
        </Link>
      </nav>

      {shown.length === 0 ? (
        <EmptyState
          icon={<Bell className="size-8" aria-hidden />}
          title={
            tab === "archivadas"
              ? "Sin alertas archivadas"
              : "Sin alertas activas"
          }
          body={
            tab === "archivadas"
              ? "Las alertas de búsquedas vencidas o archivadas aparecerán aquí."
              : "Cuando el mejor precio de una ruta activa baje de su umbral, lo verás aquí."
          }
        />
      ) : (
        <AlertList alerts={shown} />
      )}
    </main>
  );
}
