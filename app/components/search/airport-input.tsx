"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Match = { code: string; city: string; name: string; country: string; countryName: string };

type ListPosition = {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
};

type Props = {
  id: string;
  name: string;
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
  className?: string;
};

export function AirportInput({ id, name, placeholder, defaultValue = "", required, className }: Props) {
  const [value, setValue] = useState(defaultValue);
  const [matches, setMatches] = useState<Match[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [position, setPosition] = useState<ListPosition | null>(null);
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      const target = e.target as Node;
      if (!wrapRef.current?.contains(target) && !listRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  // La lista se portaliza en <body>: los articles con overflow-hidden recortaban
  // el desplegable dentro de las tarjetas de edición.
  useEffect(() => {
    if (!open) return;
    const update = () => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom;
      const upward = below < 260 && rect.top > below;
      setPosition(
        upward
          ? { left: rect.left, width: rect.width, bottom: window.innerHeight - rect.top + 4 }
          : { left: rect.left, width: rect.width, top: rect.bottom + 4 },
      );
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  function fetchMatches(q: string) {
    if (timer.current) clearTimeout(timer.current);
    const query = q.trim();
    if (query.length < 2) {
      setMatches([]);
      setOpen(false);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/airports?q=${encodeURIComponent(query)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { airports?: Match[] };
        const list = data.airports ?? [];
        setMatches(list);
        setOpen(list.length > 0);
        setActive(-1);
      } catch {
        // sin sugerencias si falla la red; el campo sigue aceptando un IATA manual
      }
    }, 200);
  }

  function onChange(next: string) {
    // Guarda en mayúsculas cuando parece código; deja texto libre para buscar por ciudad/país.
    const upper = next.toUpperCase();
    const isCode = /^[A-Z]{0,3}$/.test(upper);
    setValue(isCode ? upper : next);
    fetchMatches(next);
  }

  function select(m: Match) {
    setValue(m.code);
    setOpen(false);
    setMatches([]);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || matches.length === 0) {
      if (e.key === "Escape") setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      select(matches[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <Input
        id={id}
        name={name}
        value={value}
        placeholder={placeholder}
        required={required}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          if (matches.length > 0) setOpen(true);
          else fetchMatches(value);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className={className}
      />
      {open &&
        matches.length > 0 &&
        position &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            style={{
              left: position.left,
              width: position.width,
              ...(position.top != null ? { top: position.top } : { bottom: position.bottom }),
            }}
            className="fixed z-50 max-h-64 overflow-auto rounded-lg border border-border bg-popover p-1 text-sm shadow-md"
          >
            {matches.map((m, i) => (
              <li
                id={`${listId}-${i}`}
                key={m.code}
                role="option"
                aria-selected={i === active}
                className={cn(
                  "cursor-pointer rounded-md px-2 py-1.5",
                  i === active ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
                )}
                onMouseDown={(e) => {
                  // Evita perder el foco antes de aplicar la selección.
                  e.preventDefault();
                  select(m);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {m.city}, {m.countryName}
                    <span className="text-muted-foreground"> · {m.name}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{m.code}</span>
                </div>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}
