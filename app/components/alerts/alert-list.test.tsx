import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AlertList, type AlertItem } from "./alert-list";

afterEach(cleanup);

const alert = (overrides: Partial<AlertItem> = {}): AlertItem => ({
  id: "a1",
  route: "MAD → BCN",
  thresholdEur: 80,
  price: 60,
  status: "dispatched",
  dispatchedAt: new Date().toISOString(),
  ...overrides,
});

describe("AlertList", () => {
  it("shows the route, the price and the threshold in EUR", () => {
    render(<AlertList alerts={[alert()]} />);
    expect(screen.getByText("MAD → BCN")).toBeTruthy();
    expect(screen.getByText(/60\.00 EUR/)).toBeTruthy();
    expect(screen.getByText(/umbral 80 EUR/)).toBeTruthy();
  });

  it("never claims a send that has not happened", () => {
    render(<AlertList alerts={[alert()]} />);
    // Nothing is actually delivered until a channel exists (F6).
    expect(screen.getByText("Detectada")).toBeTruthy();
    expect(screen.queryByText("Enviada")).toBeNull();
  });

  it("shows the failed state as failed", () => {
    render(<AlertList alerts={[alert({ status: "failed" })]} />);
    expect(screen.getByText("Fallida")).toBeTruthy();
  });
});
