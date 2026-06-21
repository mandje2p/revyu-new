import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { VerifyPhone } from "./VerifyPhone";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../lib/phoneVerification", () => ({
  maskPhoneNumber: vi.fn((phone: string) => `masked:${phone}`),
  normalizePhoneNumber: vi.fn((value: string) => (value.trim() ? value.replace(/\s+/g, "") : null)),
  sendPhoneOtp: vi.fn(),
  verifyPhoneOtp: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

describe("VerifyPhone", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("préremplit le téléphone depuis le signup et déclenche automatiquement l'envoi OTP (cas nominal)", async () => {
    const refreshProfile = vi.fn().mockResolvedValue(null);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const phoneVerification = (await import("../lib/phoneVerification")) as any;
    phoneVerification.sendPhoneOtp.mockResolvedValue({
      ok: true,
      phone: "+33612345678",
      maskedPhone: "masked:+33612345678",
      expiresAt: "2026-06-21T14:00:00.000Z",
      cooldownSeconds: 60,
      requestId: "otp-auto-1",
    });
    useAuth.mockReturnValue({
      profile: { phone: null, phone_verified_at: null, onboarding_completed_at: null, role: "admin" },
      session: { access_token: "access-token" },
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
      refreshProfile,
    });

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/verify-phone",
            state: { autoSendOtp: true, prefilledPhone: "+33 6 12 34 56 78" },
          },
        ]}
      >
        <Routes>
          <Route path="/verify-phone" element={<VerifyPhone />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByLabelText("Téléphone à vérifier")).toHaveValue("+33612345678");
    await waitFor(() =>
      expect(phoneVerification.sendPhoneOtp).toHaveBeenCalledWith("access-token", { phone: "+33612345678" }),
    );
    expect(await screen.findByText("Code de confirmation envoyé par SMS au masked:+33612345678.")).toBeInTheDocument();
    expect(screen.getByText("Dernier envoi : masked:+33612345678")).toBeInTheDocument();
    expect(refreshProfile).toHaveBeenCalled();
  });

  it("envoie un OTP et affiche le téléphone masqué (cas nominal)", async () => {
    const user = userEvent.setup();
    const refreshProfile = vi.fn().mockResolvedValue(null);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const phoneVerification = (await import("../lib/phoneVerification")) as any;
    phoneVerification.sendPhoneOtp.mockResolvedValue({
      ok: true,
      phone: "+33612345678",
      maskedPhone: "masked:+33612345678",
      expiresAt: "2026-06-21T14:00:00.000Z",
      cooldownSeconds: 60,
      requestId: "otp-1",
    });
    useAuth.mockReturnValue({
      profile: { phone: null, phone_verified_at: null, role: "admin" },
      session: { access_token: "access-token" },
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
      refreshProfile,
    });

    render(
      <MemoryRouter initialEntries={["/verify-phone"]}>
        <Routes>
          <Route path="/verify-phone" element={<VerifyPhone />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Téléphone à vérifier"), "+33 6 12 34 56 78");
    await user.click(screen.getByRole("button", { name: "Recevoir le code par SMS" }));

    expect(phoneVerification.sendPhoneOtp).toHaveBeenCalledWith("access-token", { phone: "+33612345678" });
    expect(await screen.findByText("Code de confirmation envoyé par SMS au masked:+33612345678.")).toBeInTheDocument();
    expect(screen.getByText("Dernier envoi : masked:+33612345678")).toBeInTheDocument();
    expect(refreshProfile).toHaveBeenCalled();
  });

  it("redirige vers la page cible après vérification du code (cas nominal)", async () => {
    const user = userEvent.setup();
    const refreshProfile = vi.fn().mockResolvedValue({
      role: "admin",
      phone: "+33612345678",
      phone_verified_at: "2026-06-21T14:05:00.000Z",
    });
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const phoneVerification = (await import("../lib/phoneVerification")) as any;
    phoneVerification.verifyPhoneOtp.mockResolvedValue({
      ok: true,
      phone: "+33612345678",
      verifiedAt: "2026-06-21T14:05:00.000Z",
    });
    useAuth.mockReturnValue({
      profile: { phone: "+33612345678", phone_verified_at: null, role: "admin" },
      session: { access_token: "access-token" },
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
      refreshProfile,
    });

    render(
      <MemoryRouter initialEntries={[{ pathname: "/verify-phone", state: { from: { pathname: "/settings" } } }]}>
        <LocationDisplay />
        <Routes>
          <Route path="/verify-phone" element={<VerifyPhone />} />
          <Route path="/onboarding" element={<div>Onboarding</div>} />
          <Route path="/settings" element={<div>Settings</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Code reçu par SMS"), "123456");
    await user.click(screen.getByRole("button", { name: "Confirmer le code" }));

    expect(phoneVerification.verifyPhoneOtp).toHaveBeenCalledWith("access-token", {
      code: "123456",
      phone: "+33612345678",
    });
    expect(await screen.findByText("Onboarding")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/onboarding");
  });

  it("affiche une erreur si le code OTP est invalide côté client (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const refreshProfile = vi.fn().mockResolvedValue(null);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const phoneVerification = (await import("../lib/phoneVerification")) as any;
    useAuth.mockReturnValue({
      profile: { phone: "+33612345678", phone_verified_at: null, role: "admin" },
      session: { access_token: "access-token" },
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
      refreshProfile,
    });

    render(
      <MemoryRouter initialEntries={["/verify-phone"]}>
        <Routes>
          <Route path="/verify-phone" element={<VerifyPhone />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Code reçu par SMS"), "12");
    await user.click(screen.getByRole("button", { name: "Confirmer le code" }));

    expect(await screen.findByText("Le code de confirmation doit contenir 6 chiffres.")).toBeInTheDocument();
    expect(phoneVerification.verifyPhoneOtp).not.toHaveBeenCalled();
  });

  it("redirige vers la page cible si le profil indique un onboarding déjà terminé", async () => {
    const user = userEvent.setup();
    const refreshProfile = vi.fn().mockResolvedValue({
      role: "admin",
      phone: "+33612345678",
      phone_verified_at: "2026-06-21T14:05:00.000Z",
      onboarding_completed_at: "2026-06-21T14:10:00.000Z",
    });
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const phoneVerification = (await import("../lib/phoneVerification")) as any;
    phoneVerification.verifyPhoneOtp.mockResolvedValue({
      ok: true,
      phone: "+33612345678",
      verifiedAt: "2026-06-21T14:05:00.000Z",
    });
    useAuth.mockReturnValue({
      profile: { phone: "+33612345678", phone_verified_at: null, role: "admin" },
      session: { access_token: "access-token" },
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
      refreshProfile,
    });

    render(
      <MemoryRouter initialEntries={[{ pathname: "/verify-phone", state: { from: { pathname: "/settings" } } }]}>
        <LocationDisplay />
        <Routes>
          <Route path="/verify-phone" element={<VerifyPhone />} />
          <Route path="/settings" element={<div>Settings</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Code reçu par SMS"), "123456");
    await user.click(screen.getByRole("button", { name: "Confirmer le code" }));

    expect(await screen.findByText("Settings")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/settings");
  });

  it("affiche une erreur si l'envoi OTP automatique échoue (cas d'erreur)", async () => {
    const refreshProfile = vi.fn().mockResolvedValue(null);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const phoneVerification = (await import("../lib/phoneVerification")) as any;
    phoneVerification.sendPhoneOtp.mockRejectedValue(new Error("OTP auto failed"));
    useAuth.mockReturnValue({
      profile: { phone: null, phone_verified_at: null, onboarding_completed_at: null, role: "admin" },
      session: { access_token: "access-token" },
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
      refreshProfile,
    });

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/verify-phone",
            state: { autoSendOtp: true, prefilledPhone: "+33 6 12 34 56 78" },
          },
        ]}
      >
        <Routes>
          <Route path="/verify-phone" element={<VerifyPhone />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("OTP auto failed")).toBeInTheDocument();
    expect(phoneVerification.sendPhoneOtp).toHaveBeenCalledTimes(1);
  });
});
