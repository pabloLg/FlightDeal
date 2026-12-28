import { describe, expect, it } from "vitest";

import { isSearchArchived, isSearchExpired } from "./archive";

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

describe("isSearchArchived", () => {
  const today = "2026-12-18";

  it("archives active searches manually even with a future date", () => {
    expect(
      isSearchArchived(
        { depart_date: "2027-01-15", archived_at: "2026-12-18T10:00:00Z" },
        today,
      ),
    ).toBe(true);
  });

  it("keeps unarchived future or undated searches active", () => {
    expect(
      isSearchArchived({ depart_date: "2027-01-15", archived_at: null }, today),
    ).toBe(false);
    expect(isSearchArchived({ depart_date: null }, today)).toBe(false);
  });

  it("keeps an expired search archived after unarchiving", () => {
    expect(
      isSearchArchived({ depart_date: "2026-12-17", archived_at: null }, today),
    ).toBe(true);
  });
});
