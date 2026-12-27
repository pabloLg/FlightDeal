import { describe, expect, it } from "vitest";

import { airportCity, airportName, cityMapFor, searchAirports } from "./airports";

describe("airports", () => {
  it("resolves a known IATA code to its city", () => {
    expect(airportCity("MAD")).toBe("Madrid");
    expect(airportCity("BCN")).toBe("Barcelona");
  });

  it("is case-insensitive and trims", () => {
    expect(airportCity(" mad ")).toBe("Madrid");
  });

  it("returns null for unknown or empty codes", () => {
    expect(airportCity("ZZZ")).toBeNull();
    expect(airportCity("")).toBeNull();
    expect(airportCity(null)).toBeNull();
    expect(airportName("ZZZ")).toBeNull();
  });

  it("builds a code -> city map skipping unknown codes", () => {
    expect(cityMapFor(["MAD", "ZZZ", "bcn"])).toEqual({
      MAD: "Madrid",
      BCN: "Barcelona",
    });
  });

  it("searches by city name and returns IATA code", () => {
    const r = searchAirports("Barcelona");
    expect(r[0]).toMatchObject({ code: "BCN", city: "Barcelona" });
  });

  it("searches by IATA code", () => {
    const r = searchAirports("ber");
    expect(r[0]).toMatchObject({ code: "BER" });
  });

  it("searches by Spanish country name", () => {
    const codes = searchAirports("Alemania", 20).map((x) => x.code);
    expect(codes).toContain("BER");
    expect(searchAirports("Alemania", 20).every((x) => x.country === "DE")).toBe(true);
  });

  it("matches accents-insensitively", () => {
    expect(searchAirports("malaga")[0]).toMatchObject({ code: "AGP" });
  });

  it("returns empty for short/empty query", () => {
    expect(searchAirports("a")).toEqual([]);
    expect(searchAirports("  ")).toEqual([]);
  });

  it("returns multiple airports for the same city", () => {
    const codes = searchAirports("London", 20).map((x) => x.code);
    expect(codes).toContain("LHR");
    expect(codes).toContain("LGW");
  });
});
