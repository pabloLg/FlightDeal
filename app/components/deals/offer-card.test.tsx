import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import type { SearchRow } from "@/components/search/edit-search-form";
import { OfferCard, type OfferCardData } from "./offer-card";

const mocks = vi.hoisted(() => ({
  run: vi.fn(async () => {}),
  state: { runningId: null as string | null, error: null as string | null },
}));

vi.mock("@/lib/search-run", () => ({
  useSearchRun: () => ({
    run: mocks.run,
    runningId: mocks.state.runningId,
    error: mocks.state.error,
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/app/actions/search", () => ({
  refreshDealForDate: vi.fn(),
  archiveSearch: vi.fn(),
  deleteSearch: vi.fn(),
  updateSearch: vi.fn(),
}));
vi.mock("@/app/actions/favorites", () => ({
  toggleFavorite: vi.fn(),
}));

afterEach(() => {
  cleanup();
  mocks.run.mockClear();
  mocks.state.runningId = null;
});

const data: OfferCardData = {
  optionId: "opt-1",
  searchId: "search-1",
  origin: "MAD",
  destination: "BCN",
  cities: { MAD: "Madrid", BCN: "Barcelona" },
  departDate: "2026-12-20",
  returnDate: null,
  tripType: "one_way",
  cabinClass: "economy",
  adults: 1,
  searchEnabled: true,
  price: 60,
  currency: "EUR",
  baseline: 100,
  airline: "Iberia",
  airlines: ["Iberia"],
  outboundLegs: [
    {
      airline: "IB",
      airlineName: "Iberia",
      flightNumber: "IB1234",
      departAirport: "MAD",
      arriveAirport: "BCN",
      departAt: "2026-12-20T10:00:00",
      arriveAt: "2026-12-20T11:10:00",
      durationMin: 70,
    },
  ],
  inboundLegs: [],
  bookingUrl: "https://example.com/booking",
  executedAt: new Date().toISOString(),
  availableDates: ["2026-12-20"],
  executionStatus: "completed",
  isFavorite: false,
  featured: false,
};

const search: SearchRow = {
  id: "search-1",
  origin: "MAD",
  destination: "BCN",
  depart_date: "2026-12-20",
  return_date: null,
  trip_type: "one_way",
  cabin_class: "economy",
  stops: "any",
  adults: 1,
  enabled: true,
  alert_threshold_eur: null,
  date_flex_days: 0,
  run_interval_hours: 24,
};

function renderCard(overrides: Partial<OfferCardData> = {}) {
  return render(
    <ToastProvider>
      <OfferCard data={{ ...data, ...overrides }} search={search} />
    </ToastProvider>,
  );
}

describe("OfferCard", () => {
  it("runs the full search for the card's search from the visible execute button", async () => {
    renderCard();

    const button = screen.getByRole("button", {
      name: "Ejecutar búsqueda MAD a BCN",
    });
    expect(button).toBeEnabled();

    await userEvent.click(button);

    expect(mocks.run).toHaveBeenCalledWith("search-1", "MAD → BCN");
  });

  it("explains the media and last check once, without the old side column", () => {
    renderCard();

    expect(screen.getByText(/Media observada:/)).toBeTruthy();
    expect(screen.getByText(/−40% vs\. media/)).toBeTruthy();
    expect(screen.queryByText("Precio habitual")).toBeNull();
    expect(screen.getAllByText(/Última comprobación:/)).toHaveLength(1);
  });

  it("shows the running state and blocks execution while another search runs", () => {
    mocks.state.runningId = "search-1";
    const { unmount } = renderCard();
    const running = screen.getByRole("button", {
      name: "Ejecutando búsqueda MAD a BCN",
    });
    expect(running).toBeDisabled();
    expect(running).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Ejecutando…")).toBeTruthy();
    unmount();

    mocks.state.runningId = "search-2";
    renderCard();
    const blocked = screen.getByRole("button", {
      name: "Ejecutar búsqueda MAD a BCN",
    });
    expect(blocked).toBeDisabled();
    expect(blocked).toHaveAttribute(
      "title",
      "Ya hay una búsqueda en curso.",
    );
  });

  it("keeps the execute button disabled for a paused search and says where to enable it", async () => {
    renderCard({ searchEnabled: false });

    const button = screen.getByRole("button", {
      name: "Ejecutar búsqueda MAD a BCN",
    });
    expect(button).toBeDisabled();
    expect(button.className).toContain("bg-brand");
    expect(screen.getByText(/Búsqueda desactivada:/)).toBeTruthy();

    await userEvent.click(button);
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it("hides the execute button when the update banner is shown for a stale price", () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    renderCard({ executedAt: twoDaysAgo });

    expect(
      screen.queryByRole("button", { name: "Ejecutar búsqueda MAD a BCN" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: /Actualizar este día/ }),
    ).toBeTruthy();
  });
});
