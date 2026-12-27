"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Power, Trash2 } from "lucide-react";

import { deleteSearch, toggleSearch } from "@/app/actions/search";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EditSearchForm, type SearchRow } from "./edit-search-form";

export function SearchManagePanel({ search }: { search: SearchRow }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onToggle = () => {
    setError(null);
    startTransition(async () => {
      try {
        await toggleSearch(search.id, !search.enabled);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo actualizar la búsqueda");
      }
    });
  };

  const onDelete = () => {
    setError(null);
    startTransition(async () => {
      try {
        await deleteSearch(search.id);
        router.replace("/dashboard");
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo eliminar la búsqueda");
      }
    });
  };

  return (
    <Card size="sm" className="overflow-visible">
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-brand-dark">Gestionar búsqueda</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Edita fechas y umbral, pausa la vigilancia o elimina esta búsqueda.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              aria-expanded={editing}
              aria-controls={`edit-search-${search.id}`}
              onClick={() => setEditing((value) => !value)}
            >
              <Pencil className="size-3.5" aria-hidden />
              {editing ? "Cerrar edición" : "Editar"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={onToggle}
            >
              <Power className="size-3.5" aria-hidden />
              {search.enabled ? "Desactivar" : "Activar"}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={pending}
              onClick={() => setConfirmingDelete(true)}
            >
              <Trash2 className="size-3.5" aria-hidden />
              Eliminar
            </Button>
          </div>
        </div>

        {!search.enabled && (
          <p className="text-xs text-muted-foreground">
            Búsqueda desactivada: no se ejecuta desde el dashboard ni en las comprobaciones
            programadas.
          </p>
        )}

        {confirmingDelete && (
          <div
            role="alertdialog"
            aria-label="Confirmar eliminación de la búsqueda"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm"
          >
            <p className="text-brand-dark">
              ¿Eliminar {search.origin} → {search.destination} y todo su historial?
            </p>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="destructive"
                disabled={pending}
                onClick={onDelete}
              >
                {pending ? "Eliminando…" : "Sí, eliminar"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => setConfirmingDelete(false)}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        {editing && (
          <div id={`edit-search-${search.id}`} className="border-t border-border pt-3">
            <EditSearchForm
              search={search}
              busy={pending}
              onDone={() => {
                setEditing(false);
                router.refresh();
              }}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
