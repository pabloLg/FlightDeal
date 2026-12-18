import { describe, expect, it } from "vitest";

import { groupDeals, parseGroupBy } from "./group";

const deal = (overrides: Partial<Parameters<typeof groupDeals>[0][number]> = {}) => ({
  searchId: "s1",
  origin: "MAD",
  destination: "LHR",
  ...overrides,
});

describe("groupDeals", () => {
  it("groups by destination across origins, preserving order", () => {
    const deals = [
      deal({ searchId: "s1", origin: "MAD", destination: "LHR" }),
      deal({ searchId: "s2", origin: "MAD", destination: "BCN" }),
      deal({ searchId: "s3", origin: "BCN", destination: "LHR" }),
    ];
    const groups = groupDeals(deals, "destino");
    expect(groups.map((g) => g.key)).toEqual(["LHR", "BCN"]);
    expect(groups[0].deals.map((d) => d.searchId)).toEqual(["s1", "s3"]);
  });

  it("groups by route and splits origins to the same destination", () => {
    const deals = [
      deal({ searchId: "s1", origin: "MAD", destination: "LHR" }),
      deal({ searchId: "s3", origin: "BCN", destination: "LHR" }),
    ];
    const groups = groupDeals(deals, "ruta");
    expect(groups.map((g) => g.key)).toEqual(["MAD>LHR", "BCN>LHR"]);
  });

  it("groups by search so two searches of the same route stay apart", () => {
    const deals = [
      deal({ searchId: "s1" }),
      deal({ searchId: "s2" }),
      deal({ searchId: "s1" }),
    ];
    const groups = groupDeals(deals, "busqueda");
    expect(groups.map((g) => g.key)).toEqual(["s1", "s2"]);
    expect(groups[0].deals).toHaveLength(2);
  });

  it("parses a valid group from the URL, legacy values, and falls back to destino", () => {
    expect(parseGroupBy("ruta")).toBe("ruta");
    expect(parseGroupBy(["busqueda"])).toBe("busqueda");
    expect(parseGroupBy("route")).toBe("ruta");
    expect(parseGroupBy("search")).toBe("busqueda");
    expect(parseGroupBy("nope")).toBe("destino");
    expect(parseGroupBy(undefined)).toBe("destino");
  });
});
