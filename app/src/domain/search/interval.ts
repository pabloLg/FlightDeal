export const DEFAULT_RUN_INTERVAL_HOURS = 24;

export const RUN_INTERVAL_OPTIONS = [
  { hours: 24, label: "Cada día" },
  { hours: 48, label: "Cada 2 días" },
  { hours: 72, label: "Cada 3 días" },
  { hours: 168, label: "Cada semana" },
] as const;

export function parseRunInterval(value: string | null | undefined): number | null {
  if (value == null || value.trim() === "") return DEFAULT_RUN_INTERVAL_HOURS;
  const hours = Number(value);
  return RUN_INTERVAL_OPTIONS.some((option) => option.hours === hours)
    ? hours
    : null;
}
