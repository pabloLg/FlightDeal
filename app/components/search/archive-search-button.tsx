"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArchiveRestore } from "lucide-react";

import { archiveSearch } from "@/app/actions/search";
import { Button } from "@/components/ui/button";

export function ArchiveSearchButton({ searchId }: { searchId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onUnarchive = () => {
    setError(null);
    startTransition(async () => {
      try {
        await archiveSearch(searchId, false);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo desarchivar la búsqueda");
      }
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" variant="outline" disabled={pending} onClick={onUnarchive}>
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
