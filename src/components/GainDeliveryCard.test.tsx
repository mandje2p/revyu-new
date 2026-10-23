import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { GainDeliveryCard } from "./GainDeliveryCard";

const { planState, saveMock, loadMock } = vi.hoisted(() => ({
  planState: { tier: "starter" as "starter" | "pro" },
  saveMock: vi.fn(),
  loadMock: vi.fn(),
}));

vi.mock("../hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "user-1", email: "a@b.co" } }) }));
vi.mock("../hooks/usePlanTier", () => ({ usePlanTier: () => ({ badge: { tier: planState.tier }, isLoading: false }) }));
vi.mock("../lib/dbClient", () => ({ isDbConfigured: true, db: {} }));
vi.mock("../lib/org", () => ({ ensureDefaultOrgForUser: async () => "org-1" }));
vi.mock("../lib/gainDelivery", async () => ({
  ...(await vi.importActual<typeof import("../lib/gainDelivery")>("../lib/gainDelivery")),
  loadGainDelivery: loadMock,
  saveGainDelivery: saveMock,
}));

const renderCard = () =>
  render(
    <MemoryRouter>
      <GainDeliveryCard />
    </MemoryRouter>,
  );

describe("GainDeliveryCard", () => {
  beforeEach(() => {
    planState.tier = "starter";
    loadMock.mockResolvedValue({ channel: "email", validityDays: 365, validityDaysCustom: false });
    saveMock.mockResolvedValue(true);
  });

  it("formule Starter (e-mail) : durée de validité affichée à 365 jours et modifiable", async () => {
    renderCard();
    const input = (await screen.findByLabelText("Nombre de jours pour utiliser le gain")) as HTMLInputElement;
    await waitFor(() => expect(loadMock).toHaveBeenCalled());
    expect(input.value).toBe("365");

    fireEvent.change(input, { target: { value: "90" } });
    fireEvent.blur(input);

    await waitFor(() => expect(saveMock).toHaveBeenCalledWith({}, "org-1", { channel: "email", validityDays: 90, validityDaysCustom: true }));
    expect(await screen.findByText(/à utiliser sous 90 jours\./)).toBeInTheDocument();
  });

  it("refuse une durée hors de 1 à 365 jours", async () => {
    renderCard();
    const input = (await screen.findByLabelText("Nombre de jours pour utiliser le gain")) as HTMLInputElement;
    await waitFor(() => expect(loadMock).toHaveBeenCalled());
    fireEvent.change(input, { target: { value: "500" } });
    fireEvent.blur(input);

    await waitFor(() => expect(input.value).toBe("365"));
    expect(saveMock).not.toHaveBeenCalled();
  });
});
