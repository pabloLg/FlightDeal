"use client";

import { useEffect, useActionState, useRef, useState } from "react";
import { Search } from "lucide-react";

import { createSearch, type SearchFormState } from "@/app/actions/search";
import { useSearchRun } from "@/lib/search-run";
import { AirportInput } from "@/components/search/airport-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const emptyState: SearchFormState = {};

export function SearchForm() {
  const [state, formAction, pending] = useActionState(createSearch, emptyState);
  const [roundTrip, setRoundTrip] = useState(false);
  const [flexible, setFlexible] = useState(false);
  const { run, runningId } = useSearchRun();
  const startedRef = useRef<string | null>(null);

  // La acción crea la búsqueda y devuelve su id: en cuanto está, se ejecuta
  // una sola vez por búsqueda creada (el ref evita repetirla al re-renderizar).
  useEffect(() => {
    const searchId = state.searchId;
    if (!searchId || startedRef.current === searchId) return;
    startedRef.current = searchId;
    void run(searchId);
  }, [state.searchId, run]);

  const busy = pending || runningId !== null;

  return (
    <Card className="ring-brand/15 shadow-card overflow-visible">
      <CardHeader>
        <CardTitle className="text-base">Nueva búsqueda</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          action={formAction}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="origin">Origen</Label>
            <AirportInput id="origin" name="origin" placeholder="Ciudad o código (MAD)" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="destination">Destino</Label>
            <AirportInput id="destination" name="destination" placeholder="Ciudad o código (BCN)" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="depart_date">Salida</Label>
            <Input id="depart_date" name="depart_date" type="date" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="return_date">Regreso</Label>
            <Input
              id="return_date"
              name="return_date"
              type="date"
              disabled={!roundTrip}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="adults">Pasajeros</Label>
            <Input
              id="adults"
              name="adults"
              type="number"
              min={1}
              max={9}
              defaultValue={1}
            />
          </div>
          <label className="flex items-end gap-2 pb-1.5 text-sm">
            <input
              checked={roundTrip}
              onChange={(e) => setRoundTrip(e.target.checked)}
              type="checkbox"
            />
            Ida y vuelta
          </label>
          <input
            name="trip_type"
            type="hidden"
            value={roundTrip ? "round_trip" : "one_way"}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="alert_threshold_eur">Umbral de alerta (EUR)</Label>
            <Input
              id="alert_threshold_eur"
              name="alert_threshold_eur"
              type="number"
              min={0}
              step="0.01"
              placeholder="Opcional"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="date_flex_days">Flexibilidad (± días)</Label>
            <Input
              id="date_flex_days"
              name="date_flex_days"
              type="number"
              min={0}
              max={21}
              defaultValue={0}
              placeholder="0 = fechas exactas"
              onChange={(event) => setFlexible(Number(event.target.value) > 0)}
            />
            {flexible ? (
              <p className="text-xs text-opportunity">
                Con fechas flexibles solo se consulta Google Flights: SerpAPI e
                Ignav degradan a propósito para no buscar en silencio solo tus
                fechas exactas.
              </p>
            ) : null}
          </div>
          <div className="flex flex-col justify-end sm:col-span-2 lg:col-span-4">
            <Button type="submit" className="h-9" disabled={busy}>
              <Search className="size-4" aria-hidden />
              {pending
                ? "Creando…"
                : runningId
                  ? "Buscando vuelos…"
                  : "Buscar vuelos"}
            </Button>
          </div>
          {state?.error && (
            <p
              className="text-sm text-destructive sm:col-span-2 lg:col-span-4"
              role="alert"
            >
              {state.error}
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
