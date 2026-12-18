import { describe, expect, it } from "vitest";

import { parseRunInterval } from "./interval";

describe("parseRunInterval", () => {
  it("defaults to 24h when the field is absent", () => {
    expect(parseRunInterval(null)).toBe(24);
    expect(parseRunInterval("")).toBe(24);
  });

  it("accepts the configured intervals", () => {
    expect(parseRunInterval("24")).toBe(24);
    expect(parseRunInterval("48")).toBe(48);
    expect(parseRunInterval("72")).toBe(72);
    expect(parseRunInterval("168")).toBe(168);
  });

  it("rejects values outside the selector", () => {
    expect(parseRunInterval("12")).toBeNull();
    expect(parseRunInterval("25")).toBeNull();
    expect(parseRunInterval("abc")).toBeNull();
  });
});
