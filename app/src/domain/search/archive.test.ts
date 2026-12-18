import { describe, expect, it } from "vitest";

import { isSearchExpired } from "./archive";

describe("isSearchExpired", () => {
  const today = "2026-12-18";

  it("expires searches whose departure date already passed", () => {
    expect(isSearchExpired({ depart_date: "2026-12-17" }, today)).toBe(true);
  });

  it("keeps a search active on its departure day and in the future", () => {
    expect(isSearchExpired({ depart_date: "2026-12-18" }, today)).toBe(false);
    expect(isSearchExpired({ depart_date: "2026-12-19" }, today)).toBe(false);
  });

  it("never expires a search without a departure date", () => {
    expect(isSearchExpired({ depart_date: null }, today)).toBe(false);
  });
});
