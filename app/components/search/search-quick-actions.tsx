"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { archiveSearch, deleteSearch } from "@/app/actions/search";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { EditSearchForm, type SearchRow } from "./edit-search-form";

// Dashboard card actions: edit inline with the same form as the results page,
// archive (hidden from the dashboard, kept in /archived) and hard delete with
// an inline confirmation.
export function SearchQuickActions({ search }: { search: SearchRow }) {
  const router = useRouter();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const [pendingKind, setPendingKind] = useState<"archive" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const manageRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const route = `${search.origin} → ${search.destination}`;

  useEffect(() => {
    if (confirmingDelete) cancelRef.current?.focus();
  }, [confirmingDelete]);

  const togglePanel = () => {
    setOpen((value) => !value);
    setEditing(false);
    setConfirmingDelete(false);
    setError(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    if (confirmingDelete) {
      event.stopPropagation();
      setConfirmingDelete(false);
      deleteRef.current?.focus();
    } else if (open && !editing) {
      event.stopPropagation();
      setOpen(false);
      manageRef.current?.focus();
    }
  };

  const onArchive = () => {
    setError(null);
    setConfirmingDelete(false);
    setPendingKind("archive");
    startTransition(async () => {
      try {
        await archiveSearch(search.id, true);
        show(`Búsqueda ${route} archivada`);
        setOpen(false);
        setEditing(false);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo archivar la búsqueda");
      } finally {
        setPendingKind(null);
      }
    });
  };

  const onDelete = () => {
    setError(null);
    setPendingKind("delete");
    startTransition(async () => {
      try {
        await deleteSearch(search.id);
        show(`Búsqueda ${route} eliminada`);
        setOpen(false);
        setEditing(false);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo eliminar la búsqueda");
      } finally {
        setPendingKind(null);
      }
    });
  };

  return (
    <div className="flex flex-col" onKeyDown={onKeyDown}>
      <div className="flex justify-end border-b border-border/60 bg-card px-4 py-1 sm:px-6">
        <button
          ref={manageRef}
          type="button"
          aria-label={`Gestionar búsqueda ${route}`}
          aria-expanded={open}
          aria-controls={open ? `quick-actions-${search.id}` : undefined}
          onClick={togglePanel}
          className="flex min-h-11 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-brand-dark focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:min-h-0"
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
              className="min-h-11 sm:min-h-0"
              aria-label={
                editing ? `Cerrar edición de búsqueda ${route}` : `Editar búsqueda ${route}`
              }
              aria-expanded={editing}
              aria-controls={editing ? `quick-edit-${search.id}` : undefined}
              onClick={() => {
                setEditing((value) => !value);
                setConfirmingDelete(false);
              }}
            >
              <Pencil className="size-3.5" aria-hidden />
              {editing ? "Cerrar edición" : "Editar"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="min-h-11 sm:min-h-0"
              aria-label={
                pendingKind === "archive"
                  ? `Archivando búsqueda ${route}`
                  : `Archivar búsqueda ${route}`
              }
              disabled={pending}
              onClick={onArchive}
            >
              <Archive className="size-3.5" aria-hidden />
              {pendingKind === "archive" ? "Archivando…" : "Archivar"}
            </Button>
            <Button
              ref={deleteRef}
              size="sm"
              variant="destructive"
              className="ml-auto min-h-11 sm:min-h-0"
              aria-label={`Eliminar búsqueda ${route}`}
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
              aria-label={`Confirmar eliminación de ${route}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm"
            >
              <p className="text-brand-dark">
                ¿Eliminar {route} y todo su historial?
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="destructive"
                  className="min-h-11 sm:min-h-0"
                  aria-label={
                    pendingKind === "delete"
                      ? `Eliminando búsqueda ${route}`
                      : `Sí, eliminar búsqueda ${route}`
                  }
                  disabled={pending}
                  onClick={onDelete}
                >
                  {pendingKind === "delete" ? "Eliminando…" : "Sí, eliminar"}
                </Button>
                <Button
                  ref={cancelRef}
                  size="sm"
                  variant="outline"
                  className="min-h-11 sm:min-h-0"
                  aria-label="Cancelar eliminación"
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
