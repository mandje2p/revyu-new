import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { Redeem } from "./Redeem";

const { invokeMock, supabaseState } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  supabaseState: {
    isConfigured: true,
  },
}));

vi.mock("../lib/supabaseClient", () => ({
  get isSupabaseConfigured() {
    return supabaseState.isConfigured;
  },
  get supabase() {
    if (!supabaseState.isConfigured) return null;

    return {
      functions: {
        invoke: invokeMock,
      },
    };
  },
}));

describe("Redeem", () => {
  beforeEach(() => {
    supabaseState.isConfigured = true;
    invokeMock.mockReset();
  });

  it("valide un token et affiche le lot (cas nominal)", async () => {
    invokeMock.mockResolvedValue({
      data: {
        ok: true,
        redeemedAt: "2026-06-16T10:00:00.000Z",
        prizeLabel: "Café offert",
        businessName: "Maison Revyu",
        logoDataUrl: "data:image/png;base64,AAAA",
        client: {
          fullName: "Alice Doe",
          email: "alice@revyu.fr",
          phone: "0600000000",
        },
      },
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
    expect(screen.getByText("Café offert")).toBeInTheDocument();
    expect(screen.getByText("Maison Revyu")).toBeInTheDocument();
    expect(screen.getByText("Alice Doe")).toBeInTheDocument();
    expect(screen.getByText("alice@revyu.fr")).toBeInTheDocument();
    expect(screen.getByText("0600000000")).toBeInTheDocument();
    expect(screen.getByText("Powered by Revyu © 2026")).toBeInTheDocument();
    expect(screen.getByTestId("redeem-shell")).toHaveStyle({
      paddingTop: "calc(env(safe-area-inset-top) + 1rem)",
      paddingBottom: "calc(env(safe-area-inset-bottom) + 1rem)",
    });
    expect(screen.getByAltText("Logo Maison Revyu")).toBeInTheDocument();
    expect(screen.getByText(/Confirmé le/i)).toBeInTheDocument();
    expect(screen.queryByText("Canal")).not.toBeInTheDocument();
    expect(screen.queryByText("Sécurité")).not.toBeInTheDocument();
    expect(screen.queryByText("Support")).not.toBeInTheDocument();
    expect(invokeMock).toHaveBeenCalledWith("redeem", { body: { token: "tok_123" } });
  });

  it("affiche une erreur si le token est manquant (cas d'erreur)", async () => {
    render(
      <MemoryRouter initialEntries={["/redeem"]}>
        <Routes>
          <Route path="/redeem" element={<Redeem />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/token manquant/i)).toBeInTheDocument();
    expect(screen.getAllByText("Remise impossible")).not.toHaveLength(0);
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("affiche une erreur si Supabase n'est pas configuré (cas d'erreur)", async () => {
    supabaseState.isConfigured = false;

    render(
      <MemoryRouter initialEntries={["/redeem?token=tok_123"]}>
        <Routes>
          <Route path="/redeem" element={<Redeem />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/application non configurée/i)).toBeInTheDocument();
    expect(screen.getAllByText("Remise impossible")).not.toHaveLength(0);
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("affiche le message renvoyé par la fonction de redeem si la validation échoue (cas d'erreur)", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: { message: "Already redeemed" },
    });

    render(
      <MemoryRouter initialEntries={["/redeem?token=tok_123"]}>
        <Routes>
          <Route path="/redeem" element={<Redeem />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Already redeemed")).toBeInTheDocument();
    expect(screen.getAllByText("Remise impossible")).not.toHaveLength(0);
  });

  it("affiche une erreur si la réponse de validation est invalide (cas d'erreur)", async () => {
    invokeMock.mockResolvedValue({
      data: { ok: true },
      error: null,
    });

    render(
      <MemoryRouter initialEntries={["/redeem?token=tok_123"]}>
        <Routes>
          <Route path="/redeem" element={<Redeem />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Réponse invalide.")).toBeInTheDocument();
    expect(screen.getAllByText("Remise impossible")).not.toHaveLength(0);
  });

  it("affiche une erreur générique si l'appel Supabase rejette (cas d'erreur)", async () => {
    invokeMock.mockRejectedValue(new Error("Network down"));

    render(
      <MemoryRouter initialEntries={["/redeem?token=tok_123"]}>
        <Routes>
          <Route path="/redeem" element={<Redeem />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Impossible de valider ce QR code.")).toBeInTheDocument();
    expect(screen.getAllByText("Remise impossible")).not.toHaveLength(0);
  });
});
