"use client";

import { useEffect, useActionState, useState } from "react";

import { updateSearch, type SearchFormState } from "@/app/actions/search";
import { AirportInput } from "@/components/search/airport-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RUN_INTERVAL_OPTIONS } from "@/src/domain/search/interval";

export type SearchRow = {
  id: string;
  origin: string;
  destination: string;
  depart_date: string | null;
  return_date: string | null;
  trip_type: "round_trip" | "one_way";
  cabin_class: "economy" | "premium_economy" | "business" | "first";
  stops: "any" | "non_stop";
  adults: number;
  enabled: boolean;
  alert_threshold_eur: number | null;
  date_flex_days: number;
  run_interval_hours: number;
};

const emptyState: SearchFormState = {};

export function EditSearchForm({
  search,
  busy = false,
  onDone,
}: {
  search: SearchRow;
  busy?: boolean;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    updateSearch.bind(null, search.id),
    emptyState,
  );
  const [roundTrip, setRoundTrip] = useState(search.trip_type === "round_trip");

  useEffect(() => {
    if (state !== emptyState && !("error" in state) && !pending) {
      onDone();
    }
  }, [state, pending, onDone]);

  // Al abrir la edición, enfocar el primer campo lleva al usuario al formulario
  // aunque la tarjeta sea larga en móvil.
  useEffect(() => {
    document.getElementById(`origin-${search.id}`)?.focus();
  }, [search.id]);

  return (
    <div className="@container">
    <form action={formAction} className="grid gap-3 @sm:grid-cols-2 @2xl:grid-cols-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`origin-${search.id}`}>Origen</Label>
        <AirportInput
          id={`origin-${search.id}`}
          name="origin"
          placeholder="Ciudad o código (MAD)"
          required
          defaultValue={search.origin}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`destination-${search.id}`}>Destino</Label>
        <AirportInput
          id={`destination-${search.id}`}
          name="destination"
          placeholder="Ciudad o código (BCN)"
          required
          defaultValue={search.destination}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`depart-${search.id}`}>Salida</Label>
        <Input
          id={`depart-${search.id}`}
          name="depart_date"
          type="date"
          required
          defaultValue={search.depart_date ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`return-${search.id}`}>Regreso</Label>
        <Input
          id={`return-${search.id}`}
          name="return_date"
          type="date"
          disabled={!roundTrip}
          defaultValue={search.return_date ?? ""}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`cabin-${search.id}`}>Cabina</Label>
        <select
          id={`cabin-${search.id}`}
          name="cabin_class"
          className="field-control h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
          defaultValue={search.cabin_class}
        >
          <option value="economy">Económica</option>
          <option value="premium_economy">Premium economy</option>
          <option value="business">Business</option>
          <option value="first">Primera</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`stops-${search.id}`}>Escalas</Label>
        <select
          id={`stops-${search.id}`}
          name="stops"
          className="field-control h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
          defaultValue={search.stops}
        >
          <option value="any">Cualquiera</option>
          <option value="non_stop">Solo directos</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`adults-${search.id}`}>Pasajeros</Label>
        <Input
          id={`adults-${search.id}`}
          name="adults"
          type="number"
          min={1}
          max={9}
          defaultValue={search.adults}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`flex-${search.id}`}>Flexibilidad (± días)</Label>
        <Input
          id={`flex-${search.id}`}
          name="date_flex_days"
          type="number"
          min={0}
          max={21}
          defaultValue={search.date_flex_days}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`interval-${search.id}`}>Cada cuánto buscar</Label>
        <select
          id={`interval-${search.id}`}
          name="run_interval_hours"
          className="field-control h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
          defaultValue={String(search.run_interval_hours)}
        >
          {RUN_INTERVAL_OPTIONS.map((option) => (
            <option key={option.hours} value={option.hours}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`alert-${search.id}`}>Avisarme por debajo de</Label>
        <div className="flex items-center gap-2">
          <Input
            id={`alert-${search.id}`}
            name="alert_threshold_eur"
            type="number"
            min={0}
            step="0.01"
            placeholder="sin umbral"
            defaultValue={search.alert_threshold_eur ?? ""}
          />
          <span className="text-sm text-muted-foreground">EUR</span>
        </div>
      </div>

      <div className="flex items-end gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input
            checked={roundTrip}
            onChange={(e) => setRoundTrip(e.target.checked)}
            type="checkbox"
          />
          Ida y vuelta
        </label>
      </div>
      <input
        name="trip_type"
        type="hidden"
        value={roundTrip ? "round_trip" : "one_way"}
      />

      <div className="flex items-end @sm:col-span-2 @2xl:col-span-4">
        <Button type="submit" size="sm" disabled={pending || busy}>
          Guardar cambios
        </Button>
      </div>
      {state?.error && (
        <p className="text-sm text-destructive @sm:col-span-2 @2xl:col-span-4" role="alert">
          {state.error}
        </p>
      )}
    </form>
    </div>
  );
}
