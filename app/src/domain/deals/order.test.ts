import { describe, expect, it } from "vitest";

import { orderDeals, parseOrderBy } from "./order";

const deal = (
  id: string,
  createdAt: string,
  price: number,
  currency = "EUR",
) => ({ id, createdAt, price, currency });

describe("parseOrderBy", () => {
  it("defaults to fecha", () => {
    expect(parseOrderBy(undefined)).toBe("fecha");
    expect(parseOrderBy("nope")).toBe("fecha");
  });

  it("accepts precio and arrays", () => {
    expect(parseOrderBy("precio")).toBe("precio");
    expect(parseOrderBy(["precio"])).toBe("precio");
    expect(parseOrderBy(["fecha"])).toBe("fecha");
  });
});

describe("orderDeals", () => {
  const list = [
    deal("vieja", "2026-01-01T10:00:00Z", 100),
    deal("nueva", "2026-03-01T10:00:00Z", 300),
    deal("media", "2026-02-01T10:00:00Z", 200),
  ];

  it("orders by search creation date, newest first", () => {
    expect(orderDeals(list, "fecha", "EUR").map((d) => d.id)).toEqual([
      "nueva",
      "media",
      "vieja",
    ]);
  });

  it("orders by price with the profile currency first", () => {
    const mixed = [
      deal("usd", "2026-01-01T10:00:00Z", 50, "USD"),
      deal("eur", "2026-02-01T10:00:00Z", 120, "EUR"),
      deal("eur2", "2026-03-01T10:00:00Z", 90, "EUR"),
    ];
    expect(orderDeals(mixed, "precio", "EUR").map((d) => d.id)).toEqual([
      "eur2",
      "eur",
      "usd",
    ]);
  });
});
