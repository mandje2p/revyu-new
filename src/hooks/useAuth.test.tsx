import React from "react";
import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import type { Session } from "@supabase/supabase-js";
import { AuthProvider, useAuth } from "./useAuth";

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
    supabase: { auth },
    setAuthStorageMode,
    purgeSupabaseAuthTokens,
    __setConfigured: (value: boolean) => {
      configured = value;
    },
    __auth: auth,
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

  it("signup: crée un compte et met à jour session/user", async () => {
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
      await latest.signup("new@example.com", "pwd");
    });

    expect(supabaseClient.__auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "new@example.com",
        password: "pwd",
        options: expect.objectContaining({ emailRedirectTo: expect.stringMatching(/\/auth\/callback$/) }),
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
    await expect(latest.signup("new@example.com", "pwd")).rejects.toThrow("Supabase n'est pas configuré");

    supabaseClient.__setConfigured(true);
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
