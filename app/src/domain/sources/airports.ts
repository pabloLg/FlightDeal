import raw from "./airports.json";

// Static IATA -> { city, name, country } table vendored from OurAirports (public
// domain). It lives in the server bundle only: pages resolve the codes they need
// and hand the card a small code -> city map, so the 600 KB dataset never ships
// to the client. Unknown codes fall back to the code itself in the UI.
export type AirportInfo = { city: string; name: string; country: string };
export type AirportMatch = AirportInfo & { code: string; countryName: string };

const AIRPORTS = raw as Record<string, AirportInfo>;
const regionNames = new Intl.DisplayNames(["es"], { type: "region" });

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function countryName(code: string): string {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

export function searchAirports(query: string, limit = 20): AirportMatch[] {
  const q = norm(query.trim());
  if (q.length < 2) return [];
  const out: AirportMatch[] = [];
  for (const [code, info] of Object.entries(AIRPORTS)) {
    const cName = countryName(info.country);
    const hay = `${norm(code)} ${norm(info.city)} ${norm(info.name)} ${norm(cName)}`;
    if (!hay.includes(q)) continue;
    out.push({ code, ...info, countryName: cName });
  }
  // Prioriza coincidencia por código/ciudad al inicio para que "BCN" o "Bar" den lo obvio primero.
  out.sort((a, b) => score(b, q) - score(a, q) || a.city.localeCompare(b.city) || a.code.localeCompare(b.code));
  return out.slice(0, limit);
}

function score(m: AirportMatch, q: string): number {
  const code = norm(m.code);
  const city = norm(m.city);
  let s = 0;
  if (code === q) s += 100;
  else if (code.startsWith(q)) s += 60;
  if (city === q) s += 50;
  else if (city.startsWith(q)) s += 30;
  else if (city.includes(q)) s += 10;
  if (norm(m.countryName).startsWith(q)) s += 20;
  else if (norm(m.countryName).includes(q)) s += 5;
  return s;
}

export function airportInfo(code: string | null | undefined): AirportInfo | null {
  if (!code) return null;
  return AIRPORTS[code.trim().toUpperCase()] ?? null;
}

export function airportCity(code: string | null | undefined): string | null {
  return airportInfo(code)?.city ?? null;
}

export function airportName(code: string | null | undefined): string | null {
  return airportInfo(code)?.name ?? null;
}

// code -> city for exactly the codes a page is about to render. Resolved on the
// server so the cards stay free of the dataset.
export function cityMapFor(codes: Iterable<string>): Record<string, string> {
  const map: Record<string, string> = {};
  for (const code of codes) {
    const city = airportCity(code);
    if (city) map[code.toUpperCase()] = city;
  }
  return map;
}
