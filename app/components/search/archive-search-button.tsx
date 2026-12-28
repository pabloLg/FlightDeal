"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArchiveRestore } from "lucide-react";

import { archiveSearch } from "@/app/actions/search";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function ArchiveSearchButton({
  searchId,
  route,
}: {
  searchId: string;
  route: string;
}) {
  const router = useRouter();
  const { show } = useToast();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onUnarchive = () => {
    setError(null);
    startTransition(async () => {
      try {
        await archiveSearch(searchId, false);
        show(`Búsqueda ${route} desarchivada`);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo desarchivar la búsqueda");
      }
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="outline"
        className="min-h-11 sm:min-h-0"
        aria-label={
          pending
            ? `Desarchivando búsqueda ${route}`
            : `Desarchivar búsqueda ${route}`
        }
        disabled={pending}
        onClick={onUnarchive}
      >
        <ArchiveRestore className="size-3.5" aria-hidden />
        {pending ? "Desarchivando…" : "Desarchivar"}
      </Button>
      {error && (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
