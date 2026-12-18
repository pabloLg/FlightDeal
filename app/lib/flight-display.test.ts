import { describe, expect, it } from "vitest";

import { fmtClock } from "./flight-display";

describe("fmtClock", () => {
  it("prints scraper wall times without shifting them by the runtime timezone", () => {
    expect(fmtClock("2026-11-10T15:50:00")).toBe("15:50");
    expect(fmtClock("2026-11-10T09:05:00")).toBe("09:05");
  });

  it("keeps explicit UTC timestamps as stored", () => {
    expect(fmtClock("2026-11-10T15:50:00Z")).toBe("15:50");
    expect(fmtClock("2026-11-10T15:50:00.000+00:00")).toBe("15:50");
  });

  it("returns a dash for invalid input", () => {
    expect(fmtClock("not-a-date")).toBe("—");
  });
});
