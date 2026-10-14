import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LanguageProvider } from "../contexts/LanguageContext";
import { Users } from "./Users";

vi.mock("../hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
vi.mock("../lib/dbClient", () => ({ isDbConfigured: true, db: {} }));

const whatsapp = vi.hoisted(() => ({
  fetchWhatsAppConfig: vi.fn(),
  sendGainReminder: vi.fn(),
}));
vi.mock("../lib/whatsapp", () => whatsapp);

vi.mock("../lib/users", async () => {
  const actual = await vi.importActual<typeof import("../lib/users")>("../lib/users");
  return { ...actual, deletePlayerForCurrentOrg: vi.fn(), loadUsersWithGains: vi.fn() };
});

const joinedAt = new Date().toISOString();

const baseUser = {
  email: null,
  joinedAt,
  totalGains: 1,
  redeemedGains: 0,
  lastGainLabel: "Café offert",
  lastGainAt: joinedAt,
  lastGainRedeemed: false,
  lastGainRedeemedAt: null,
};

const users = [
  { ...baseUser, id: "p-ok", displayName: "Marie Dupont", phone: "0612345678", whatsappConsent: true },
  { ...baseUser, id: "p-noconsent", displayName: "Paul Martin", phone: "0612345679", whatsappConsent: false },
];

const mockMatchMedia = () => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation(() => ({
      matches: true,
      media: "(min-width: 1024px)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
};

const renderUsers = async () => {
  const usersLib = (await import("../lib/users")) as any;
  usersLib.loadUsersWithGains.mockResolvedValue(users);
  render(
    <LanguageProvider>
      <Users />
    </LanguageProvider>,
  );
  await screen.findByText("Marie Dupont");
};

describe("Users — rappel WhatsApp", () => {
  beforeEach(() => {
    mockMatchMedia();
    whatsapp.fetchWhatsAppConfig.mockReset().mockResolvedValue({ configured: true, templates: [{ key: "gain_reminder", label: "Rappel de gain" }] });
    whatsapp.sendGainReminder.mockReset().mockResolvedValue({ ok: true, messageId: "wamid.OK", status: "sent" });
  });

  it("masque le bouton quand le serveur n'est pas configuré", async () => {
    whatsapp.fetchWhatsAppConfig.mockResolvedValue({ configured: false, templates: [] });
    await renderUsers();
    await waitFor(() => expect(whatsapp.fetchWhatsAppConfig).toHaveBeenCalled());
    expect(screen.queryByLabelText(/Envoyer un rappel WhatsApp/)).toBeNull();
  });

  it("désactive le bouton sans consentement et l'active avec consentement", async () => {
    await renderUsers();
    const ok = await screen.findByLabelText("Envoyer un rappel WhatsApp à Marie Dupont");
    const blocked = await screen.findByLabelText("Envoyer un rappel WhatsApp à Paul Martin");
    expect(ok).toBeEnabled();
    expect(blocked).toBeDisabled();
    expect(blocked).toHaveAttribute("title", "Pas de consentement WhatsApp");
  });

  it("envoie le rappel après confirmation dans la fenêtre et affiche le résultat", async () => {
    const user = userEvent.setup();
    await renderUsers();
    await user.click(await screen.findByLabelText("Envoyer un rappel WhatsApp à Marie Dupont"));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(whatsapp.sendGainReminder).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Envoyer" }));

    await waitFor(() => expect(whatsapp.sendGainReminder).toHaveBeenCalledTimes(1));
    const [playerId, deadline] = whatsapp.sendGainReminder.mock.calls[0]!;
    expect(playerId).toBe("p-ok");
    expect(deadline).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(await screen.findByText("Rappel WhatsApp envoyé à Marie Dupont.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("garde la fenêtre ouverte et affiche l'erreur quand l'envoi échoue", async () => {
    whatsapp.sendGainReminder.mockRejectedValue(new Error("Ce contact n'a pas donné son consentement WhatsApp."));
    const user = userEvent.setup();
    await renderUsers();
    await user.click(await screen.findByLabelText("Envoyer un rappel WhatsApp à Marie Dupont"));
    await user.click(await screen.findByRole("button", { name: "Envoyer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Ce contact n'a pas donné son consentement WhatsApp.");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
