import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, friendlyAuthError, useAuth } from "./useAuth";

const api = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  validateToken: vi.fn(),
  forgotPassword: vi.fn(),
  storeToken: vi.fn(),
  clearToken: vi.fn(),
  getStoredToken: vi.fn<() => string | null>(() => null),
}));

vi.mock("../lib/apiClient", () => ({
  authAPI: {
    login: api.login,
    register: api.register,
    logout: api.logout,
    validateToken: api.validateToken,
    forgotPassword: api.forgotPassword,
    verifyEmail: vi.fn(),
    resendVerification: vi.fn(),
    resetPassword: vi.fn(),
  },
  buildGoogleAuthUrl: (origin: string) => `https://api.test/api/auth/google/start?origin=${encodeURIComponent(origin)}`,
  storeToken: api.storeToken,
  clearToken: api.clearToken,
  getStoredToken: api.getStoredToken,
  decodeToken: () => ({ id: "u1" }),
  isTokenExpired: () => false,
}));

vi.mock("../lib/dbClient", () => {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "limit"]) chain[method] = () => chain;
  chain.maybeSingle = async () => ({ data: { role: "user", phone: null, phone_verified_at: null, onboarding_completed_at: "2026-01-01" }, error: null });
  return { db: { from: () => chain }, isDbConfigured: true };
});

vi.mock("../lib/org", () => ({ ensureDefaultOrgForUser: vi.fn().mockResolvedValue(null) }));
vi.mock("../lib/gamesBootstrap", () => ({
  clearGamesStorage: vi.fn(),
  ensureDefaultGameForOrg: vi.fn().mockResolvedValue(null),
  seedGamesStorage: vi.fn(),
}));
vi.mock("../lib/onboarding", () => ({
  resolveLegacyOnboardingCompletion: vi.fn().mockResolvedValue({ isConfigured: false, completedAt: null }),
}));
vi.mock("../lib/verificationEmail", () => ({ sendVerificationEmailOnce: vi.fn().mockResolvedValue(undefined) }));

const USER = { id: "u1", email: "alice@example.com", name: "Alice", emailVerified: true };

type AuthValue = ReturnType<typeof useAuth>;

async function renderAuth(): Promise<{ current: () => AuthValue }> {
  let latest: AuthValue | null = null;
  const Probe = () => {
    latest = useAuth();
    return null;
  };
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
  await waitFor(() => expect(latest?.isLoading).toBe(false));
  return { current: () => latest! };
}

beforeEach(() => {
  vi.clearAllMocks();
  api.getStoredToken.mockReturnValue(null);
});

describe("useAuth / AuthProvider", () => {
  it("lève une erreur si useAuth est utilisé hors AuthProvider", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const BrokenConsumer = () => {
      useAuth();
      return null;
    };
    expect(() => render(<BrokenConsumer />)).toThrowError("useAuth must be used within an AuthProvider");
    consoleErrorSpy.mockRestore();
  });

  describe("friendlyAuthError", () => {
    it("détecte le pattern SMTP 'mailbox unavailable' / 'invalid DNS MX'", () => {
      const message = friendlyAuthError(
        new Error('gomail: 550 "Requested action not taken: mailbox unavailable\ninvalid DNS MX or A/AAAA resource record"'),
      );
      expect(message).toContain("n'existe pas ou ne peut pas recevoir de messages");
    });

    it("détecte '550' / '554' comme bounce SMTP", () => {
      expect(friendlyAuthError(new Error("smtp 550 user unknown"))).toMatch(/n'existe pas/);
      expect(friendlyAuthError(new Error("554 delivery failed"))).toMatch(/n'existe pas/);
    });

    it("détecte 'user already registered'", () => {
      expect(friendlyAuthError(new Error("User already registered"))).toMatch(/déjà utilisée/);
    });

    it("détecte 'rate limit' / 'too many requests'", () => {
      expect(friendlyAuthError(new Error("Email rate limit exceeded"))).toMatch(/Trop de tentatives/);
      expect(friendlyAuthError(new Error("Too many requests"))).toMatch(/Trop de tentatives/);
    });

    it("détecte 'invalid credentials'", () => {
      expect(friendlyAuthError(new Error("Invalid login credentials"))).toMatch(/Identifiants incorrects/);
    });

    it("retombe sur le message original pour une erreur non reconnue", () => {
      expect(friendlyAuthError(new Error("Quelque chose d'inattendu"))).toBe("Quelque chose d'inattendu");
    });

    it("retourne un fallback pour une valeur vide", () => {
      expect(friendlyAuthError(null)).toMatch(/inattendue/);
      expect(friendlyAuthError("")).toMatch(/inattendue/);
    });
  });

  it("sans jeton stocké : non authentifié", async () => {
    const auth = await renderAuth();
    expect(auth.current().isAuthenticated).toBe(false);
    expect(api.validateToken).not.toHaveBeenCalled();
  });

  it("avec un jeton stocké valide : charge l'utilisateur", async () => {
    api.getStoredToken.mockReturnValue("jwt");
    api.validateToken.mockResolvedValue(USER);
    const auth = await renderAuth();
    await waitFor(() => expect(auth.current().user?.email).toBe("alice@example.com"));
    expect(auth.current().isAuthenticated).toBe(true);
  });

  it("jeton refusé par l'API : purge le jeton et reste déconnecté", async () => {
    api.getStoredToken.mockReturnValue("jwt");
    api.validateToken.mockRejectedValue(new Error("Invalid token"));
    const auth = await renderAuth();
    expect(api.clearToken).toHaveBeenCalled();
    expect(auth.current().isAuthenticated).toBe(false);
  });

  it("login : connecte l'utilisateur", async () => {
    api.login.mockResolvedValue({ token: "jwt", user: USER });
    const auth = await renderAuth();
    await act(() => auth.current().login("alice@example.com", "Passw0rd!", true));
    expect(api.login).toHaveBeenCalledWith("alice@example.com", "Passw0rd!");
    expect(auth.current().user?.id).toBe("u1");
  });

  it("login : propage l'erreur de l'API", async () => {
    api.login.mockRejectedValue(new Error("Invalid credentials"));
    const auth = await renderAuth();
    await expect(auth.current().login("alice@example.com", "bad")).rejects.toThrow("Invalid credentials");
    expect(auth.current().isAuthenticated).toBe(false);
  });

  it("signup : crée le compte avec nom et téléphone", async () => {
    api.register.mockResolvedValue({ token: "jwt", user: USER });
    const auth = await renderAuth();
    let result: { hasActiveSession: boolean } | undefined;
    await act(async () => {
      result = await auth.current().signup("alice@example.com", "Passw0rd!", "+33612345678", "  Alice Martin ");
    });
    expect(api.register).toHaveBeenCalledWith("alice@example.com", "Passw0rd!", "Alice Martin", "+33612345678");
    expect(result).toEqual({ hasActiveSession: true });
    expect(auth.current().user?.id).toBe("u1");
  });

  it("signInWithGoogle : redirige vers l'API avec l'origine courante", async () => {
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: { ...original, origin: "https://ninaapp.co", assign } });
    try {
      const auth = await renderAuth();
      void auth.current().signInWithGoogle();
      expect(assign).toHaveBeenCalledWith("https://api.test/api/auth/google/start?origin=https%3A%2F%2Fninaapp.co");
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: original });
    }
  });

  it("exchangeCodeForSession : stocke le jeton du fragment et charge l'utilisateur", async () => {
    api.validateToken.mockResolvedValue(USER);
    const auth = await renderAuth();
    let result: { isNew: boolean } | undefined;
    await act(async () => {
      result = await auth.current().exchangeCodeForSession("https://ninaapp.co/auth/callback#token=jwt-google&new=1");
    });
    expect(api.storeToken).toHaveBeenCalledWith("jwt-google");
    expect(result).toEqual({ isNew: true });
    expect(auth.current().user?.id).toBe("u1");
  });

  it("exchangeCodeForSession : erreur Google ou lien sans jeton", async () => {
    const auth = await renderAuth();
    await expect(auth.current().exchangeCodeForSession("https://ninaapp.co/auth/callback#error=google_failed")).rejects.toThrow();
    await expect(auth.current().exchangeCodeForSession("https://ninaapp.co/auth/callback")).rejects.toThrow("Lien de connexion invalide");
    expect(api.storeToken).not.toHaveBeenCalled();
  });

  it("logout : déconnecte et réinitialise l'utilisateur", async () => {
    api.login.mockResolvedValue({ token: "jwt", user: USER });
    api.logout.mockResolvedValue(undefined);
    const auth = await renderAuth();
    await act(() => auth.current().login("alice@example.com", "Passw0rd!"));
    await act(() => auth.current().logout());
    expect(api.logout).toHaveBeenCalled();
    expect(auth.current().user).toBeNull();
  });

  it("forgotPassword : envoie la demande de réinitialisation", async () => {
    api.forgotPassword.mockResolvedValue(undefined);
    const auth = await renderAuth();
    await act(() => auth.current().forgotPassword("alice@example.com"));
    expect(api.forgotPassword).toHaveBeenCalledWith("alice@example.com");
  });
});
