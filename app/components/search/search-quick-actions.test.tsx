import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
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

const renderCard = () =>
  render(
    <ToastProvider>
      <SearchQuickActions search={search} />
    </ToastProvider>,
  );

describe("SearchQuickActions", () => {
  it("archives the search, names the action with its route and announces it", async () => {
    renderCard();

    await userEvent.click(
      screen.getByRole("button", { name: "Gestionar búsqueda MAD → BCN" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Archivar búsqueda MAD → BCN" }),
    );

    await waitFor(() =>
      expect(mocks.archiveSearch).toHaveBeenCalledWith("search-1", true),
    );
    expect(mocks.refresh).toHaveBeenCalled();
    expect(screen.getByText("Búsqueda MAD → BCN archivada")).toBeTruthy();
  });

  it("confirms delete, focuses cancel, closes with Escape and announces the delete", async () => {
    renderCard();

    await userEvent.click(
      screen.getByRole("button", { name: "Gestionar búsqueda MAD → BCN" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Eliminar búsqueda MAD → BCN" }),
    );
    expect(screen.getByText(/¿Eliminar MAD → BCN/)).toBeTruthy();

    const cancel = screen.getByRole("button", { name: "Cancelar eliminación" });
    expect(document.activeElement).toBe(cancel);

    await userEvent.click(cancel);
    expect(screen.queryByText(/¿Eliminar MAD → BCN/)).toBeNull();
    expect(mocks.deleteSearch).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole("button", { name: "Eliminar búsqueda MAD → BCN" }),
    );
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Cancelar eliminación" }),
    );
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText(/¿Eliminar MAD → BCN/)).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Eliminar búsqueda MAD → BCN" }),
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Eliminar búsqueda MAD → BCN" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Sí, eliminar búsqueda MAD → BCN" }),
    );

    await waitFor(() =>
      expect(mocks.deleteSearch).toHaveBeenCalledWith("search-1"),
    );
    expect(mocks.refresh).toHaveBeenCalled();
    expect(screen.getByText("Búsqueda MAD → BCN eliminada")).toBeTruthy();
  });

  it("opens the edit form inline, focuses Origen and closes the panel with Escape", async () => {
    renderCard();

    await userEvent.click(
      screen.getByRole("button", { name: "Gestionar búsqueda MAD → BCN" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Editar búsqueda MAD → BCN" }),
    );

    expect(screen.getByLabelText("Origen")).toHaveValue("MAD");
    expect(document.activeElement).toBe(screen.getByLabelText("Origen"));
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeTruthy();

    await userEvent.click(
      screen.getByRole("button", { name: "Cerrar edición de búsqueda MAD → BCN" }),
    );
    await userEvent.keyboard("{Escape}");
    expect(
      screen.queryByRole("button", { name: "Editar búsqueda MAD → BCN" }),
    ).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Gestionar búsqueda MAD → BCN" }),
    );
  });
});
