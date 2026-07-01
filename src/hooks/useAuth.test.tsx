import React from "react";
import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import type { Session } from "@supabase/supabase-js";
import { AuthProvider, friendlyAuthError, useAuth } from "./useAuth";

vi.mock("../lib/org", () => ({
  ensureDefaultOrgForUser: vi.fn().mockResolvedValue(null),
}));

vi.mock("../lib/gamesBootstrap", () => ({
  clearGamesStorage: vi.fn((storage: Storage) => {
    storage.removeItem("revyu.games.selectedId");
    storage.removeItem("revyu.games.v1");
    storage.removeItem("revyu.currentOrgId");
  }),
  ensureDefaultGameForOrg: vi.fn().mockResolvedValue(null),
  seedGamesStorage: vi.fn(),
}));

vi.mock("../lib/onboarding", () => ({
  resolveLegacyOnboardingCompletion: vi.fn().mockResolvedValue({ isConfigured: false, completedAt: null }),
}));

const createDeferred = <T,>() => {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

vi.mock("../lib/supabaseClient", () => {
  let configured = true;

  const setAuthStorageMode = vi.fn();
  const purgeSupabaseAuthTokens = vi.fn();

  const unsubscribe = vi.fn();
  const onAuthStateChange = vi.fn(() => ({ data: { subscription: { unsubscribe } } }));

  const getSession = vi.fn(async () => ({ data: { session: null }, error: null }));
  const signInWithPassword = vi.fn();
  const signUp = vi.fn();
  const signInWithOAuth = vi.fn();
  const exchangeCodeForSession = vi.fn();
  const signOut = vi.fn();
  const resetPasswordForEmail = vi.fn();
  const maybeSingle = vi.fn(async () => ({ data: null, error: null }));
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));

  const auth = {
    getSession,
    onAuthStateChange,
    signInWithPassword,
    signUp,
    signInWithOAuth,
    exchangeCodeForSession,
    signOut,
    resetPasswordForEmail,
  };

  return {
    get isSupabaseConfigured() {
      return configured;
    },
    supabase: { auth, from },
    setAuthStorageMode,
    purgeSupabaseAuthTokens,
    __setConfigured: (value: boolean) => {
      configured = value;
    },
    __auth: auth,
    __from: from,
    __profiles: { select, eq, maybeSingle },
  };
});

const CaptureAuth = ({ onChange }: { onChange: (value: ReturnType<typeof useAuth>) => void }) => {
  const value = useAuth();
  React.useEffect(() => {
    onChange(value);
  }, [value, onChange]);
  return null;
};

describe("useAuth / AuthProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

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

  it("AuthProvider: si getSession rejette (catch), reste non authentifié et repasse isLoading à false", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__auth.getSession.mockRejectedValueOnce(new Error("Network error"));

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );

    await waitFor(() => expect(latest?.isLoading).toBe(false));
    expect(latest.isAuthenticated).toBe(false);
    expect(latest.session).toBe(null);
    expect(latest.user).toBe(null);
  });

  it("charge le profil téléphone et expose isPhoneVerified quand le profil est vérifié", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const mockSession = { user: { id: "u-profile", user_metadata: { phone: "+33601020304" } } } as unknown as Session;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: mockSession }, error: null });
    supabaseClient.__profiles.maybeSingle.mockResolvedValueOnce({
      data: {
        role: "admin",
        phone: "+33601020304",
        phone_verified_at: "2026-06-21T10:00:00.000Z",
        onboarding_completed_at: "2026-06-21T10:05:00.000Z",
      },
      error: null,
    });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );

    await waitFor(() => expect(latest?.isLoading).toBe(false));
    await waitFor(() => expect(latest?.isProfileLoading).toBe(false));

    expect(latest.profile).toEqual({
      role: "admin",
      phone: "+33601020304",
      phone_verified_at: "2026-06-21T10:00:00.000Z",
      onboarding_completed_at: "2026-06-21T10:05:00.000Z",
    });
    expect(latest.isPhoneVerified).toBe(true);
    expect(latest.isOnboardingComplete).toBe(true);
  });

  it("backfill l'onboarding pour un compte legacy déjà configuré mais sans timestamp de complétion", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const onboardingModule = (await import("../lib/onboarding")) as any;
    const mockSession = { user: { id: "u-legacy", user_metadata: { phone: "+33601020304" } } } as unknown as Session;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: mockSession }, error: null });
    supabaseClient.__profiles.maybeSingle.mockResolvedValueOnce({
      data: {
        role: "admin",
        phone: "+33601020304",
        phone_verified_at: "2026-06-21T10:00:00.000Z",
        onboarding_completed_at: null,
      },
      error: null,
    });
    onboardingModule.resolveLegacyOnboardingCompletion.mockResolvedValueOnce({
      isConfigured: true,
      completedAt: "2026-06-21T10:05:00.000Z",
    });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );

    await waitFor(() => expect(latest?.isLoading).toBe(false));
    await waitFor(() => expect(latest?.isProfileLoading).toBe(false));

    expect(onboardingModule.resolveLegacyOnboardingCompletion).toHaveBeenCalledTimes(1);
    expect(latest.profile).toEqual({
      role: "admin",
      phone: "+33601020304",
      phone_verified_at: "2026-06-21T10:00:00.000Z",
      onboarding_completed_at: "2026-06-21T10:05:00.000Z",
    });
    expect(latest.isOnboardingComplete).toBe(true);
  });

  it("login: connecte l'utilisateur (rememberMe=false -> stockage session) et met à jour session/user", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const mockSession = { user: { id: "u1" } } as unknown as Session;

    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.signInWithPassword.mockResolvedValueOnce({ data: { session: mockSession }, error: null });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );

    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await act(async () => {
      await latest.login("test@example.com", "pwd", false);
    });

    expect(supabaseClient.setAuthStorageMode).toHaveBeenCalledWith("session");
    expect(supabaseClient.purgeSupabaseAuthTokens).toHaveBeenCalled();
    expect(supabaseClient.__auth.signInWithPassword).toHaveBeenCalledWith({ email: "test@example.com", password: "pwd" });
    expect(latest.isAuthenticated).toBe(true);
    expect(latest.user?.id).toBe("u1");
  });

  it("login: propage une erreur Supabase et repasse isLoading à false", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.signInWithPassword.mockResolvedValueOnce({ data: { session: null }, error: new Error("Bad credentials") });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await expect(
      act(async () => {
        await latest.login("test@example.com", "wrong", true);
      }),
    ).rejects.toThrow("Bad credentials");

    expect(latest.isLoading).toBe(false);
  });

  it("signup: crée un compte avec téléphone et nom complet puis met à jour session/user", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const mockSession = { user: { id: "u2" } } as unknown as Session;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.signUp.mockResolvedValueOnce({ data: { session: mockSession }, error: null });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await act(async () => {
      await latest.signup("new@example.com", "pwd", "+33612345678", "Alice Martin");
    });

    expect(supabaseClient.__auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "new@example.com",
        password: "pwd",
        options: expect.objectContaining({
          emailRedirectTo: expect.stringMatching(/\/auth\/callback$/),
          data: { phone: "+33612345678", full_name: "Alice Martin", name: "Alice Martin" },
        }),
      }),
    );
    expect(latest.user?.id).toBe("u2");
  });

  it("signup: échoue si Supabase n'est pas configuré", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__setConfigured(false);

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );

    await waitFor(() => expect(latest?.isLoading).toBe(false));
    await expect(latest.signup("new@example.com", "pwd", "+33612345678", "Alice Martin")).rejects.toThrow(
      "Supabase n'est pas configuré",
    );

    supabaseClient.__setConfigured(true);
  });

  it("signup: traduit une erreur SMTP 'mailbox unavailable' en message FR actionnable", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.signUp.mockResolvedValueOnce({
      data: { session: null },
      error: new Error(
        'gomail: could not send email 1: 550 "Requested action not taken: mailbox unavailable\ninvalid DNS MX or A/AAAA resource record"',
      ),
    });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await expect(latest.signup("paul@revyu2.co", "pwd", "+33612345678", "Paul")).rejects.toThrow(
      "Cette adresse e-mail n'existe pas ou ne peut pas recevoir de messages.",
    );
  });

  it("signup: traduit une erreur 'user already registered' en FR", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.signUp.mockResolvedValueOnce({
      data: { session: null },
      error: new Error("User already registered"),
    });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await expect(latest.signup("dup@revyu.co", "pwd", "+33612345678", "Dup")).rejects.toThrow(
      "Cette adresse e-mail est déjà utilisée.",
    );
  });

  it("signInWithGoogle: lance l'OAuth (sans purger les tokens pour préserver le PKCE)", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.signInWithOAuth.mockResolvedValueOnce({ error: null });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await act(async () => {
      await latest.signInWithGoogle(false);
    });

    expect(supabaseClient.setAuthStorageMode).toHaveBeenCalledWith("session");
    expect(supabaseClient.purgeSupabaseAuthTokens).not.toHaveBeenCalled();
    expect(supabaseClient.__auth.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "google", options: expect.objectContaining({ redirectTo: expect.any(String) }) }),
    );
  });

  it("signInWithGoogle: propage une erreur Supabase", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.signInWithOAuth.mockResolvedValueOnce({ error: new Error("OAuth failed") });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await expect(latest.signInWithGoogle(true)).rejects.toThrow("OAuth failed");
  });

  it("exchangeCodeForSession: échange le code et met à jour session/user", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const mockSession = { user: { id: "u3" } } as unknown as Session;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.exchangeCodeForSession.mockResolvedValueOnce({ data: { session: mockSession }, error: null });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await act(async () => {
      await latest.exchangeCodeForSession("https://example.com/auth/callback?code=123");
    });

    expect(supabaseClient.__auth.exchangeCodeForSession).toHaveBeenCalledWith("https://example.com/auth/callback?code=123");
    expect(latest.user?.id).toBe("u3");
  });

  it("exchangeCodeForSession: n'effectue pas de double exchange si une session existe déjà (no-op)", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const mockSession = { user: { id: "u3b" } } as unknown as Session;

    supabaseClient.__auth.getSession
      .mockResolvedValueOnce({ data: { session: mockSession }, error: null })
      .mockResolvedValueOnce({ data: { session: mockSession }, error: null });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));
    await waitFor(() => expect(latest?.isAuthenticated).toBe(true));

    await act(async () => {
      await latest.exchangeCodeForSession("https://example.com/auth/callback?code=already");
    });

    expect(supabaseClient.__auth.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(latest.user?.id).toBe("u3b");
  });

  it("exchangeCodeForSession: considère l'auth réussie si l'échange échoue mais qu'une session est déjà persistée", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const mockSession = { user: { id: "u3c" } } as unknown as Session;

    supabaseClient.__auth.getSession
      .mockResolvedValueOnce({ data: { session: null }, error: null })
      .mockResolvedValueOnce({ data: { session: null }, error: null })
      .mockResolvedValueOnce({ data: { session: mockSession }, error: null });
    supabaseClient.__auth.exchangeCodeForSession.mockResolvedValueOnce({
      data: { session: null },
      error: new Error("PKCE code verifier not found in storage"),
    });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await act(async () => {
      await latest.exchangeCodeForSession("https://example.com/auth/callback?code=pkce");
    });

    expect(latest.isAuthenticated).toBe(true);
    expect(latest.user?.id).toBe("u3c");
  });

  it("exchangeCodeForSession: remonte un message explicite si le PKCE verifier est introuvable dans le storage", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.exchangeCodeForSession.mockResolvedValueOnce({
      data: { session: null },
      error: new Error("PKCE code verifier not found in storage"),
    });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await expect(
      act(async () => {
        await latest.exchangeCodeForSession("https://example.com/auth/callback?code=bad");
      }),
    ).rejects.toThrow(/PKCE code verifier introuvable dans le storage/i);

    expect(latest.isLoading).toBe(false);
  });

  it("exchangeCodeForSession: n'effectue qu'un seul échange si appelée deux fois en parallèle (anti double exchange)", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const deferred = createDeferred<{ data: { session: Session | null }; error: Error | null }>();
    const mockSession = { user: { id: "u-parallel" } } as unknown as Session;

    supabaseClient.__auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    supabaseClient.__auth.exchangeCodeForSession.mockImplementation(() => deferred.promise);

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    let p1!: Promise<void>;
    let p2!: Promise<void>;
    await act(async () => {
      p1 = latest.exchangeCodeForSession("https://example.com/auth/callback?code=first");
      p2 = latest.exchangeCodeForSession("https://example.com/auth/callback?code=second");
    });

    // L'appel parallèle doit être dé-dupliqué côté hook.
    expect(supabaseClient.__auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(supabaseClient.__auth.exchangeCodeForSession).toHaveBeenCalledWith("https://example.com/auth/callback?code=first");

    deferred.resolve({ data: { session: mockSession }, error: null });
    await act(async () => {
      await Promise.all([p1, p2]);
    });

    expect(latest.isAuthenticated).toBe(true);
    expect(latest.user?.id).toBe("u-parallel");
  });

  it("exchangeCodeForSession: échoue si Supabase n'est pas configuré", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__setConfigured(false);

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await expect(latest.exchangeCodeForSession("url")).rejects.toThrow("Supabase n'est pas configuré");
    supabaseClient.__setConfigured(true);
  });

  it("logout: déconnecte (signOut + purge + reset storage) et réinitialise user/session", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const mockSession = { user: { id: "u4" } } as unknown as Session;

    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: mockSession }, error: null });
    supabaseClient.__auth.signOut.mockResolvedValueOnce({});
    window.localStorage.setItem("revyu.games.selectedId", "game-1");
    window.localStorage.setItem("revyu.games.v1", JSON.stringify([{ id: "game-1" }]));
    window.localStorage.setItem("revyu.currentOrgId", "org-1");

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));
    await waitFor(() => expect(latest?.isAuthenticated).toBe(true));

    await act(async () => {
      await latest.logout();
    });

    expect(supabaseClient.__auth.signOut).toHaveBeenCalled();
    expect(supabaseClient.purgeSupabaseAuthTokens).toHaveBeenCalled();
    expect(supabaseClient.setAuthStorageMode).toHaveBeenCalledWith("local");
    expect(window.localStorage.getItem("revyu.games.selectedId")).toBe(null);
    expect(window.localStorage.getItem("revyu.games.v1")).toBe(null);
    expect(window.localStorage.getItem("revyu.currentOrgId")).toBe(null);
    expect(latest.isAuthenticated).toBe(false);
    expect(latest.user).toBe(null);
  });

  it("forgotPassword: envoie l'email de reset", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.resetPasswordForEmail.mockResolvedValueOnce({ error: null });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await act(async () => {
      await latest.forgotPassword("a@b.com");
    });

    expect(supabaseClient.__auth.resetPasswordForEmail).toHaveBeenCalledWith(
      "a@b.com",
      expect.objectContaining({ redirectTo: expect.stringMatching(/\/auth\/callback$/) }),
    );
  });

  it("forgotPassword: propage une erreur Supabase", async () => {
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    supabaseClient.__auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    supabaseClient.__auth.resetPasswordForEmail.mockResolvedValueOnce({ error: new Error("Email failed") });

    let latest: any;
    render(
      <AuthProvider>
        <CaptureAuth onChange={(v) => (latest = v)} />
      </AuthProvider>,
    );
    await waitFor(() => expect(latest?.isLoading).toBe(false));

    await expect(latest.forgotPassword("a@b.com")).rejects.toThrow("Email failed");
  });
});
