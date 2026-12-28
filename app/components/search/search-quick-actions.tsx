"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { archiveSearch, deleteSearch } from "@/app/actions/search";
import { Button } from "@/components/ui/button";
import { EditSearchForm, type SearchRow } from "./edit-search-form";

// Dashboard card actions: edit inline with the same form as the results page,
// archive (hidden from the dashboard, kept in /archived) and hard delete with
// an inline confirmation.
export function SearchQuickActions({ search }: { search: SearchRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const togglePanel = () => {
    setOpen((value) => !value);
    setEditing(false);
    setConfirmingDelete(false);
    setError(null);
  };

  const onArchive = () => {
    setError(null);
    startTransition(async () => {
      try {
        await archiveSearch(search.id, true);
        setOpen(false);
        setEditing(false);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo archivar la búsqueda");
      }
    });
  };

  const onDelete = () => {
    setError(null);
    startTransition(async () => {
      try {
        await deleteSearch(search.id);
        setOpen(false);
        setEditing(false);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo eliminar la búsqueda");
      }
    });
  };

  return (
    <div className="flex flex-col">
      <div className="flex justify-end border-b border-border/60 bg-card px-4 py-1.5 sm:px-6">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`quick-actions-${search.id}`}
          onClick={togglePanel}
          className="flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-brand-dark focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <MoreHorizontal className="size-4" aria-hidden />
          Gestionar
        </button>
      </div>

      {open && (
        <div
          id={`quick-actions-${search.id}`}
          className="flex flex-col gap-3 border-b border-border bg-card px-4 py-3 sm:px-6"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              aria-expanded={editing}
              aria-controls={`quick-edit-${search.id}`}
              onClick={() => {
                setEditing((value) => !value);
                setConfirmingDelete(false);
              }}
            >
              <Pencil className="size-3.5" aria-hidden />
              {editing ? "Cerrar edición" : "Editar"}
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={onArchive}>
              <Archive className="size-3.5" aria-hidden />
              Archivar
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
            <div id={`quick-edit-${search.id}`} className="border-t border-border pt-3">
              <EditSearchForm
                search={search}
                busy={pending}
                onDone={() => {
                  setEditing(false);
                  setOpen(false);
                  router.refresh();
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
