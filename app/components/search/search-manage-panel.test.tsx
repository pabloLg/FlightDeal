import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SearchManagePanel } from "./search-manage-panel";
import type { SearchRow } from "./edit-search-form";

const mocks = vi.hoisted(() => ({
  toggleSearch: vi.fn(async () => {}),
  deleteSearch: vi.fn(async () => {}),
  updateSearch: vi.fn(async () => ({})),
  refresh: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("@/app/actions/search", () => ({
  toggleSearch: mocks.toggleSearch,
  deleteSearch: mocks.deleteSearch,
  updateSearch: mocks.updateSearch,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh, replace: mocks.replace }),
}));

beforeEach(() => {
  mocks.toggleSearch.mockClear();
  mocks.deleteSearch.mockClear();
  mocks.refresh.mockClear();
  mocks.replace.mockClear();
});

afterEach(cleanup);

const search: SearchRow = {
  id: "search-1",
  origin: "MAD",
  destination: "BCN",
  depart_date: "2026-12-20",
  return_date: "2026-12-27",
  trip_type: "round_trip",
  cabin_class: "economy",
  stops: "any",
  adults: 1,
  enabled: true,
  alert_threshold_eur: 80,
  date_flex_days: 0,
  run_interval_hours: 24,
};

describe("SearchManagePanel", () => {
  it("opens and closes the edit form inline", async () => {
    render(<SearchManagePanel search={search} />);

    const edit = screen.getByRole("button", { name: "Editar" });
    expect(edit).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText("Origen")).toBeNull();

    await userEvent.click(edit);

    expect(edit).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Origen")).toHaveValue("MAD");
    expect(screen.getByLabelText("Cada cuánto buscar")).toHaveValue("24");
    expect(screen.getByRole("button", { name: "Cerrar edición" })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Cerrar edición" }));
    expect(screen.queryByLabelText("Origen")).toBeNull();
  });

  it("toggles the search and refreshes the page", async () => {
    render(<SearchManagePanel search={search} />);

    await userEvent.click(screen.getByRole("button", { name: "Desactivar" }));

    await waitFor(() =>
      expect(mocks.toggleSearch).toHaveBeenCalledWith("search-1", false),
    );
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("asks for confirmation before deleting and then returns to the dashboard", async () => {
    render(<SearchManagePanel search={search} />);

    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(screen.getByText(/¿Eliminar MAD → BCN/)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText(/¿Eliminar MAD → BCN/)).toBeNull();
    expect(mocks.deleteSearch).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Sí, eliminar" }),
    );

    await waitFor(() =>
      expect(mocks.deleteSearch).toHaveBeenCalledWith("search-1"),
    );
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard");
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("labels a paused search with the way back to active", () => {
    render(<SearchManagePanel search={{ ...search, enabled: false }} />);

    expect(screen.getByRole("button", { name: "Activar" })).toBeTruthy();
    expect(screen.getByText(/Búsqueda desactivada:/)).toBeTruthy();
  });
});
