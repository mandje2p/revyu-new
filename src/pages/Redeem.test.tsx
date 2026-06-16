import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { Redeem } from "./Redeem";

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    functions: {
      invoke: vi.fn(),
    },
  },
}));

describe("Redeem", () => {
  it("valide un token et affiche le lot (cas nominal)", async () => {
    const { supabase } = (await import("../lib/supabaseClient")) as any;
    supabase.functions.invoke.mockResolvedValue({
      data: { ok: true, redeemedAt: "2026-06-16T10:00:00.000Z", prizeLabel: "Café offert" },
      error: null,
    });

    render(
      <MemoryRouter initialEntries={["/redeem?token=tok_123"]}>
        <Routes>
          <Route path="/redeem" element={<Redeem />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Validation en cours…")).toBeInTheDocument();

    await waitFor(() => expect(screen.getByText("Gain remis")).toBeInTheDocument());
    expect(screen.getByText(/Lot : Café offert/)).toBeInTheDocument();
    expect(supabase.functions.invoke).toHaveBeenCalledWith("redeem", { body: { token: "tok_123" } });
  });

  it("affiche une erreur si le token est manquant (cas d'erreur)", async () => {
    render(
      <MemoryRouter initialEntries={["/redeem"]}>
        <Routes>
          <Route path="/redeem" element={<Redeem />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Remise impossible")).toBeInTheDocument();
    expect(screen.getByText(/token manquant/i)).toBeInTheDocument();
  });
});

