import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { GoogleBusinessConnectCard } from "./GoogleBusinessConnectCard";
import { ReviewApprovalCard } from "./ReviewApprovalCard";
import { DEFAULT_AUTO_REPLY_SETTINGS } from "../lib/autoReply";

const gbp = vi.hoisted(() => ({
  connect: vi.fn(async () => undefined),
  locations: vi.fn(),
  select: vi.fn(),
  publish: vi.fn(async () => ({ ok: true })),
  save: vi.fn(async () => undefined),
}));

vi.mock("../lib/googleBusiness", async () => ({
  ...(await vi.importActual<typeof import("../lib/googleBusiness")>("../lib/googleBusiness")),
  connectGoogleBusiness: gbp.connect,
  fetchGoogleBusinessLocations: gbp.locations,
  selectGoogleBusinessLocation: gbp.select,
  publishGoogleReviewReply: gbp.publish,
}));
vi.mock("../lib/reviewReplies", async () => ({
  ...(await vi.importActual<typeof import("../lib/reviewReplies")>("../lib/reviewReplies")),
  saveReviewReply: gbp.save,
}));

describe("GoogleBusinessConnectCard", () => {
  beforeEach(() => {
    gbp.locations.mockResolvedValue([
      { accountName: "accounts/1", locationName: "locations/9", title: "Nomad 2", address: "75 Rue de Wazemmes, 59000 Lille", placeId: "ChIJ" },
    ]);
    gbp.select.mockResolvedValue({ ok: true, location: { name: "locations/9", title: "Nomad 2" } });
  });

  it("accès Google pas encore ouvert : annonce la fonctionnalité, sans bouton de connexion", () => {
    render(<GoogleBusinessConnectCard status={{ enabled: false, connected: false }} onStatusChange={vi.fn()} />);
    expect(screen.getByText("Bientôt")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Connecter ma fiche Google/ })).not.toBeInTheDocument();
  });

  it("non connectée : le bouton ouvre l'écran d'autorisation Google", async () => {
    render(<GoogleBusinessConnectCard status={{ enabled: true, connected: false }} onStatusChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Connecter ma fiche Google/ }));
    await waitFor(() => expect(gbp.connect).toHaveBeenCalled());
  });

  it("connectée sans établissement : choix puis liaison de l'établissement", async () => {
    const onStatusChange = vi.fn();
    render(<GoogleBusinessConnectCard status={{ enabled: true, connected: true, location: null }} onStatusChange={onStatusChange} />);
    expect(await screen.findByRole("option", { name: /Nomad 2/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Relier cet établissement" }));
    await waitFor(() => expect(gbp.select).toHaveBeenCalledWith("locations/9"));
    expect(onStatusChange).toHaveBeenCalledWith(expect.objectContaining({ location: { name: "locations/9", title: "Nomad 2" } }));
  });
});

describe("ReviewApprovalCard : publication sur Google", () => {
  const review = { id: "rev-1", author: "Marie", rating: 3 as const, comment: "Bien mais long", createdAt: null };

  it("fiche reliée : la réponse validée est publiée sur Google", async () => {
    const onValidated = vi.fn();
    render(
      <ReviewApprovalCard reviews={[review]} settings={DEFAULT_AUTO_REPLY_SETTINGS} businessName="Nomad" reviewUrl={null} onValidated={onValidated} publishToGoogle />,
    );
    fireEvent.change(screen.getByLabelText("Réponse à Marie"), { target: { value: "Merci Marie !" } });
    fireEvent.click(screen.getByRole("button", { name: /Publier sur Google/ }));
    await waitFor(() => expect(gbp.publish).toHaveBeenCalledWith({ reviewId: "rev-1", comment: "Merci Marie !", source: "manual" }));
    expect(gbp.save).not.toHaveBeenCalled();
    expect(onValidated).toHaveBeenCalledWith("rev-1");
  });

  it("sans fiche reliée : la réponse est seulement enregistrée dans Nina", async () => {
    render(<ReviewApprovalCard reviews={[review]} settings={DEFAULT_AUTO_REPLY_SETTINGS} businessName="Nomad" reviewUrl={null} onValidated={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Réponse à Marie"), { target: { value: "Merci Marie !" } });
    fireEvent.click(screen.getByRole("button", { name: /Valider la réponse/ }));
    await waitFor(() => expect(gbp.save).toHaveBeenCalled());
    expect(gbp.publish).not.toHaveBeenCalled();
  });
});
