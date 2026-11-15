import { describe, expect, it } from "vitest";

import { favoriteTrendsByOption } from "./favorite-trend";

const obs = (id: string, price: number, at: string) => ({
  flight_option_id: id,
  price_eur: price,
  observed_at: at,
});

describe("favoriteTrendsByOption", () => {
  it("computes the daily minimum and the change over the window", () => {
    const trends = favoriteTrendsByOption(
      [
        obs("a", 100, "2026-10-26T10:00:00Z"),
        obs("a", 90, "2026-10-27T09:00:00Z"),
        obs("a", 95, "2026-10-27T18:00:00Z"),
        obs("a", 80, "2026-10-28T08:00:00Z"),
      ],
      "2026-10-28",
    );
    expect(trends.get("a")).toEqual({
      min: 80,
      last: 80,
      change: ((80 - 100) / 100) * 100,
    });
  });

  it("drops days outside the window and future days", () => {
    const trends = favoriteTrendsByOption(
      [
        obs("a", 10, "2026-10-19T08:00:00Z"),
        obs("a", 50, "2026-10-27T08:00:00Z"),
        obs("a", 45, "2026-10-29T08:00:00Z"),
      ],
      "2026-10-28",
    );
    expect(trends.get("a")).toEqual({ min: 50, last: 50, change: null });
  });

  it("keeps options independent", () => {
    const trends = favoriteTrendsByOption(
      [
        obs("a", 70, "2026-10-27T08:00:00Z"),
        obs("b", 120, "2026-10-27T08:00:00Z"),
      ],
      "2026-10-28",
    );
    expect(trends.get("a")?.min).toBe(70);
    expect(trends.get("b")?.min).toBe(120);
  });
});
