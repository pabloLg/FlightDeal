import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SearchQuickActions } from "./search-quick-actions";
import type { SearchRow } from "./edit-search-form";

const mocks = vi.hoisted(() => ({
  archiveSearch: vi.fn(async () => {}),
  deleteSearch: vi.fn(async () => {}),
  updateSearch: vi.fn(async () => ({})),
  refresh: vi.fn(),
}));

vi.mock("@/app/actions/search", () => ({
  archiveSearch: mocks.archiveSearch,
  deleteSearch: mocks.deleteSearch,
  updateSearch: mocks.updateSearch,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));

beforeEach(() => {
  mocks.archiveSearch.mockClear();
  mocks.deleteSearch.mockClear();
  mocks.refresh.mockClear();
});

afterEach(cleanup);

const search: SearchRow = {
  id: "search-1",
  origin: "MAD",
  destination: "BCN",
  depart_date: "2027-01-15",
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

describe("SearchQuickActions", () => {
  it("archives the search from the dashboard card", async () => {
    render(<SearchQuickActions search={search} />);

    await userEvent.click(screen.getByRole("button", { name: "Gestionar" }));
    await userEvent.click(screen.getByRole("button", { name: "Archivar" }));

    await waitFor(() =>
      expect(mocks.archiveSearch).toHaveBeenCalledWith("search-1", true),
    );
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("asks for confirmation before deleting", async () => {
    render(<SearchQuickActions search={search} />);

    await userEvent.click(screen.getByRole("button", { name: "Gestionar" }));
    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(screen.getByText(/¿Eliminar MAD → BCN/)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(mocks.deleteSearch).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    await userEvent.click(screen.getByRole("button", { name: "Sí, eliminar" }));

    await waitFor(() =>
      expect(mocks.deleteSearch).toHaveBeenCalledWith("search-1"),
    );
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("opens the edit form inline", async () => {
    render(<SearchQuickActions search={search} />);

    await userEvent.click(screen.getByRole("button", { name: "Gestionar" }));
    await userEvent.click(screen.getByRole("button", { name: "Editar" }));

    expect(screen.getByLabelText("Origen")).toHaveValue("MAD");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeTruthy();
  });
});
