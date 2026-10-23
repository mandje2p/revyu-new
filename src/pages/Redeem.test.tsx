import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { Redeem } from "./Redeem";

const { invokeMock, dbState } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  dbState: { isConfigured: true },
}));

vi.mock("../lib/dbClient", () => ({
  get isDbConfigured() {
    return dbState.isConfigured;
  },
  get db() {
    return dbState.isConfigured ? { functions: { invoke: invokeMock } } : null;
  },
}));

const renderRedeem = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/redeem" element={<Redeem />} />
      </Routes>
    </MemoryRouter>,
  );

const VALIDATED = {
  redeemedAt: "2026-06-16T10:00:00.000Z",
  prizeLabel: "Café offert",
  businessName: "Chez Nina",
  logoDataUrl: "data:image/png;base64,AAAA",
  client: { fullName: "Alice Doe", email: "alice@example.com", phone: "0600000000" },
};

describe("Redeem", () => {
  beforeEach(() => {
    dbState.isConfigured = true;
    invokeMock.mockReset();
  });

  it("scan en caisse : valide le gain et affiche le lot et le client (cas nominal)", async () => {
    invokeMock.mockResolvedValue({ data: VALIDATED, error: null });
    renderRedeem("/redeem?token=tok_123");

    expect(screen.getByText("Validation en cours…")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Gain validé")).toBeInTheDocument());
    expect(screen.getByText("Café offert")).toBeInTheDocument();
    expect(screen.getByText("Chez Nina")).toBeInTheDocument();
    expect(screen.getByText("Alice Doe")).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
    expect(screen.getByText("0600000000")).toBeInTheDocument();
    expect(screen.getByText(/Remis le/)).toBeInTheDocument();
    expect(screen.getByText("Propulsé par Nina")).toBeInTheDocument();
    expect(invokeMock).toHaveBeenCalledWith("redeem", expect.objectContaining({ body: { token: "tok_123", action: "validate" } }));
  });

  it("lien du client (view=1) : affiche le QR code sans valider le gain", async () => {
    invokeMock.mockResolvedValue({ data: { status: "pending", prizeLabel: "Café offert", businessName: "Chez Nina", client: VALIDATED.client }, error: null });
    renderRedeem("/redeem?token=tok_123&view=1");

    await waitFor(() => expect(screen.getByText("Votre gain")).toBeInTheDocument());
    expect(screen.getByText("Présentez ce QR code en caisse.")).toBeInTheDocument();
    expect(screen.queryByText("Alice Doe")).not.toBeInTheDocument();
    expect(invokeMock).toHaveBeenCalledWith("redeem", expect.objectContaining({ body: { token: "tok_123", action: "read" } }));
  });

  it("gain déjà remis : l'indique clairement", async () => {
    invokeMock.mockResolvedValue({ data: { ...VALIDATED, already_redeemed: true }, error: null });
    renderRedeem("/redeem?token=tok_123");

    await waitFor(() => expect(screen.getByText("Déjà utilisé")).toBeInTheDocument());
    expect(screen.getByText(/Ce gain a été remis le/)).toBeInTheDocument();
  });

  it("token manquant (cas d'erreur)", async () => {
    renderRedeem("/redeem");

    await waitFor(() => expect(screen.getByText("QR code invalide")).toBeInTheDocument());
    expect(screen.getByText("QR code invalide : token manquant.")).toBeInTheDocument();
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("application non configurée (cas d'erreur)", async () => {
    dbState.isConfigured = false;
    renderRedeem("/redeem?token=tok_123");

    await waitFor(() => expect(screen.getByText("Application non configurée.")).toBeInTheDocument());
  });

  it("erreur du serveur : message affiché et bouton Réessayer (cas d'erreur)", async () => {
    invokeMock.mockResolvedValue({ data: null, error: { message: "Token inconnu" } });
    renderRedeem("/redeem?token=tok_123");

    await waitFor(() => expect(screen.getByText("Token inconnu")).toBeInTheDocument());
    expect(screen.getByTestId("redeem-validate-button")).toHaveTextContent("Réessayer");
  });

  it("réponse de validation invalide (cas d'erreur)", async () => {
    invokeMock.mockResolvedValue({ data: { ok: true }, error: null });
    renderRedeem("/redeem?token=tok_123");

    await waitFor(() => expect(screen.getByText("Réponse invalide (validate).")).toBeInTheDocument());
  });
});
