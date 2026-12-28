import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SearchForm } from "./search-form";

vi.mock("@/app/actions/search", () => ({ createSearch: async () => ({}) }));

describe("SearchForm", () => {
  it("starts as one-way and only enables the return date on round trip", async () => {
    const { container } = render(<SearchForm />);

    const returnDate = screen.getByLabelText("Regreso") as HTMLInputElement;
    const tripType = () =>
      (
        container.querySelector(
          'input[name="trip_type"][type="hidden"]',
        ) as HTMLInputElement
      ).value;
    const checkbox = screen.getByRole("checkbox", {
      name: "Ida y vuelta",
    }) as HTMLInputElement;

    expect(checkbox).not.toBeChecked();
    expect(returnDate).toBeDisabled();
    expect(tripType()).toBe("one_way");

    await userEvent.click(checkbox);

    expect(returnDate).toBeEnabled();
    expect(tripType()).toBe("round_trip");
  });

  it("warns that flexible dates restrict the search to Google Flights", async () => {
    render(<SearchForm />);
    const flex = screen.getByLabelText("Flexibilidad (± días)");

    expect(screen.queryByText(/solo se consulta Google Flights/)).toBeNull();

    await userEvent.type(flex, "3");

    expect(screen.getByText(/solo se consulta Google Flights/)).toBeTruthy();
  });

  it("sugiere aeropuertos y al elegir rellena el código IATA", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        airports: [
          { code: "BCN", city: "Barcelona", name: "Josep Tarradellas Barcelona-El Prat", country: "ES", countryName: "España" },
          { code: "BLA", city: "Barcelona", name: "General José Antonio Anzoátegui", country: "VE", countryName: "Venezuela" },
        ],
      }),
    } as Response);

    render(<SearchForm />);
    const origin = screen.getByLabelText("Origen") as HTMLInputElement;
    await userEvent.type(origin, "Barc");

    const option = await screen.findByRole("option", { name: /Barcelona, España/i });
    // La lista vive en un portal de <body>: las tarjetas con overflow-hidden no la recortan.
    expect(screen.getByRole("listbox").parentElement).toBe(document.body);
    await userEvent.click(option);

    expect(origin.value).toBe("BCN");
    expect(fetchMock).toHaveBeenCalled();
    fetchMock.mockRestore();
  });

  it("permite escribir un código IATA manualmente", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ airports: [] }),
    } as Response);
    render(<SearchForm />);
    const dest = screen.getByLabelText("Destino") as HTMLInputElement;
    await userEvent.type(dest, "mad");
    expect(dest.value).toBe("MAD");
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    fetchMock.mockRestore();
  });
});
