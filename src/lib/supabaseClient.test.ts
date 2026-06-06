import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({ auth: {} })),
}));

type MutableStorage = Storage & {
  __data: Map<string, string>;
};

const createMemoryStorage = (): MutableStorage => {
  const data = new Map<string, string>();
  return {
    __data: data,
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  } satisfies Storage as MutableStorage;
};

const createThrowingStorage = (
  base: MutableStorage,
  methods: Array<"getItem" | "setItem" | "removeItem">,
): MutableStorage => {
  const thrower = () => {
    throw new DOMException("Storage blocked");
  };
  return {
    ...base,
    getItem: methods.includes("getItem") ? (thrower as any) : base.getItem.bind(base),
    setItem: methods.includes("setItem") ? (thrower as any) : base.setItem.bind(base),
    removeItem: methods.includes("removeItem") ? (thrower as any) : base.removeItem.bind(base),
  };
};

const AUTH_STORAGE_MODE_KEY = "revyu_auth_storage_mode";

const getPkceCookieName = (key: string): string => `revyu_pkce_${key.replace(/[^A-Za-z0-9_-]/g, "_")}`;

const clearAllCookies = () => {
  const cookie = document.cookie;
  if (!cookie) return;
  for (const part of cookie.split(";")) {
    const name = part.trim().split("=")[0];
    if (!name) continue;
    document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
};

describe("supabaseClient (storage dynamique)", () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const originalSessionStorage = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");

  beforeEach(() => {
    vi.resetModules();
    process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
    process.env.VITE_SUPABASE_ANON_KEY = "anon";
    clearAllCookies();
  });

  afterEach(() => {
    clearAllCookies();
    // Important: le setup global appelle window.localStorage.clear() après chaque test.
    // On restaure donc localStorage/sessionStorage avant les hooks globaux.
    if (originalLocalStorage) Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
    if (originalSessionStorage) Object.defineProperty(globalThis, "sessionStorage", originalSessionStorage);
  });

  const loadDynamicStorage = async () => {
    const supabaseJs = await import("@supabase/supabase-js");
    const createClient = supabaseJs.createClient as unknown as ReturnType<typeof vi.fn>;
    createClient.mockClear();

    await import("./supabaseClient");

    expect(createClient).toHaveBeenCalled();
    const options = createClient.mock.calls[0]?.[2];
    expect(options?.auth?.storage).toBeDefined();
    return options.auth.storage as {
      getItem: (key: string) => string | null;
      setItem: (key: string, value: string) => void;
      removeItem: (key: string) => void;
    };
  };

  const loadSupabaseModule = async () => {
    const supabaseJs = await import("@supabase/supabase-js");
    const createClient = supabaseJs.createClient as unknown as ReturnType<typeof vi.fn>;
    createClient.mockClear();
    const mod = await import("./supabaseClient");
    expect(createClient).toHaveBeenCalled();
    return mod;
  };

  it("getItem: cas nominal (mode=session) lit depuis sessionStorage", async () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    session.setItem("sb-key", "from-session");
    local.setItem(AUTH_STORAGE_MODE_KEY, "session");
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    expect(storage.getItem("sb-key")).toBe("from-session");
  });

  it("getItem: cas d'erreur (mode=session) fallback sur localStorage si sessionStorage.getItem throw", async () => {
    const local = createMemoryStorage();
    const session = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    local.setItem(AUTH_STORAGE_MODE_KEY, "session");
    local.setItem("sb-key", "from-local");
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    expect(storage.getItem("sb-key")).toBe("from-local");
  });

  it("setItem: cas nominal (mode=session) écrit dans sessionStorage", async () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    local.setItem(AUTH_STORAGE_MODE_KEY, "session");
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    storage.setItem("sb-key", "value");
    expect(session.getItem("sb-key")).toBe("value");
    expect(local.getItem("sb-key")).toBe(null);
  });

  it("setItem: cas d'erreur (mode=session) fallback sur localStorage si sessionStorage.setItem throw", async () => {
    const local = createMemoryStorage();
    const session = createThrowingStorage(createMemoryStorage(), ["setItem"]);
    local.setItem(AUTH_STORAGE_MODE_KEY, "session");
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    storage.setItem("sb-key", "value");
    expect(local.getItem("sb-key")).toBe("value");
  });

  it("removeItem: cas nominal (mode=session) supprime dans sessionStorage", async () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    local.setItem(AUTH_STORAGE_MODE_KEY, "session");
    session.setItem("sb-key", "value");
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    storage.removeItem("sb-key");
    expect(session.getItem("sb-key")).toBe(null);
  });

  it("removeItem: cas d'erreur (mode=session) fallback sur localStorage si sessionStorage.removeItem throw", async () => {
    const local = createMemoryStorage();
    const session = createThrowingStorage(createMemoryStorage(), ["removeItem"]);
    local.setItem(AUTH_STORAGE_MODE_KEY, "session");
    local.setItem("sb-key", "value");
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    storage.removeItem("sb-key");
    expect(local.getItem("sb-key")).toBe(null);
  });

  it("setItem: cas d'erreur (mode=local, accès localStorage bloqué) utilise sessionStorage via fallback getActiveWebStorage", async () => {
    const session = createMemoryStorage();
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("localStorage blocked");
      },
    });

    const storage = await loadDynamicStorage();
    storage.setItem("sb-key", "value");
    expect(session.getItem("sb-key")).toBe("value");
  });

  it("getItem (PKCE): cas nominal retourne la valeur du storage même si un cookie existe", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    local.setItem(pkceKey, "from-local");

    document.cookie = `${getPkceCookieName(pkceKey)}=${encodeURIComponent("from-cookie")}; Path=/`;

    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    expect(storage.getItem(pkceKey)).toBe("from-local");
  });

  it("getItem (PKCE): lit depuis sessionStorage si localStorage est vide", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    session.setItem(pkceKey, "from-session");
    document.cookie = `${getPkceCookieName(pkceKey)}=${encodeURIComponent("from-cookie")}; Path=/`;

    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    expect(storage.getItem(pkceKey)).toBe("from-session");
  });

  it("getItem (PKCE): parsing cookie robuste (séparateur ';' sans espace + trim)", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    const session = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();

    const pkceCookieName = getPkceCookieName(pkceKey);
    const originalCookieDescriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(document), "cookie");
    Object.defineProperty(document, "cookie", {
      configurable: true,
      get: () => ` other=1;${pkceCookieName}=${encodeURIComponent("from-cookie")}; another=2 `,
      set: (originalCookieDescriptor?.set as any) ?? (() => {}),
    });

    try {
      expect(storage.getItem(pkceKey)).toBe("from-cookie");
    } finally {
      if (originalCookieDescriptor) Object.defineProperty(document, "cookie", originalCookieDescriptor);
    }
  });

  it("getItem (PKCE): cas d'erreur fallback sur cookie si les storages sont inaccessibles/vides", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    const session = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    document.cookie = `${getPkceCookieName(pkceKey)}=${encodeURIComponent("from-cookie")}; Path=/`;

    const storage = await loadDynamicStorage();
    expect(storage.getItem(pkceKey)).toBe("from-cookie");
  });

  it("getItem (PKCE): la détection est stricte et n'active pas le fallback cookie pour une clé non supportée", async () => {
    const nonPkceKey = "sb-example-auth-token-code_verifier";
    const local = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    const session = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });
    document.cookie = `${getPkceCookieName(nonPkceKey)}=${encodeURIComponent("from-cookie")}; Path=/`;

    const storage = await loadDynamicStorage();
    expect(storage.getItem(nonPkceKey)).toBe(null);
  });

  it("getItem (PKCE): supporte la clé oauth_state", async () => {
    const pkceKey = "sb-example-auth-token-oauth_state";
    const local = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    const session = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });
    document.cookie = `${getPkceCookieName(pkceKey)}=${encodeURIComponent("from-cookie")}; Path=/`;

    const storage = await loadDynamicStorage();
    expect(storage.getItem(pkceKey)).toBe("from-cookie");
  });

  it("getItem (PKCE): supporte la clé oauth-state (rétrocompatibilité)", async () => {
    const pkceKey = "sb-example-auth-token-oauth-state";
    const local = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    const session = createThrowingStorage(createMemoryStorage(), ["getItem"]);
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });
    document.cookie = `${getPkceCookieName(pkceKey)}=${encodeURIComponent("from-cookie")}; Path=/`;

    const storage = await loadDynamicStorage();
    expect(storage.getItem(pkceKey)).toBe("from-cookie");
  });

  it("setItem (PKCE): best-effort écrit dans localStorage, sessionStorage et cookie", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    storage.setItem(pkceKey, "value");

    expect(local.getItem(pkceKey)).toBe("value");
    expect(session.getItem(pkceKey)).toBe("value");
    expect(document.cookie).toContain(`${getPkceCookieName(pkceKey)}=${encodeURIComponent("value")}`);
  });

  it("setItem (PKCE): ajoute un Max-Age court au cookie PKCE", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createThrowingStorage(createMemoryStorage(), ["setItem"]);
    const session = createThrowingStorage(createMemoryStorage(), ["setItem"]);
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();

    const cookieSetSpy = vi.spyOn(document, "cookie", "set");
    try {
      storage.setItem(pkceKey, "from-cookie");
      const cookieWrites = cookieSetSpy.mock.calls.map(([value]) => String(value));
      expect(cookieWrites.some((value) => value.includes(`Max-Age=600`))).toBe(true);
    } finally {
      cookieSetSpy.mockRestore();
    }
  });

  it("setItem (PKCE): cas d'erreur écrit dans un cookie si l'écriture storage échoue", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createThrowingStorage(createMemoryStorage(), ["setItem"]);
    const session = createThrowingStorage(createMemoryStorage(), ["setItem"]);
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    storage.setItem(pkceKey, "from-cookie");

    expect(document.cookie).toContain(`${getPkceCookieName(pkceKey)}=${encodeURIComponent("from-cookie")}`);
  });

  it("removeItem (PKCE): supprime localStorage, sessionStorage et le cookie (best-effort)", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    local.setItem(pkceKey, "value");
    session.setItem(pkceKey, "value");
    document.cookie = `${getPkceCookieName(pkceKey)}=${encodeURIComponent("value")}; Path=/`;
    expect(document.cookie).toContain(`${getPkceCookieName(pkceKey)}=`);

    const storage = await loadDynamicStorage();
    storage.removeItem(pkceKey);

    expect(local.getItem(pkceKey)).toBe(null);
    expect(session.getItem(pkceKey)).toBe(null);
    expect(document.cookie).not.toContain(`${getPkceCookieName(pkceKey)}=`);
  });

  it("removeItem (PKCE): cas d'erreur supprime le cookie même si removeItem throw", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createThrowingStorage(createMemoryStorage(), ["removeItem"]);
    const session = createThrowingStorage(createMemoryStorage(), ["removeItem"]);
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    document.cookie = `${getPkceCookieName(pkceKey)}=${encodeURIComponent("value")}; Path=/`;
    expect(document.cookie).toContain(`${getPkceCookieName(pkceKey)}=`);

    const storage = await loadDynamicStorage();
    storage.removeItem(pkceKey);

    expect(document.cookie).not.toContain(`${getPkceCookieName(pkceKey)}=`);
  });

  it("removeItem (PKCE): écrit un cookie de suppression (Max-Age=0) avec les bons attributs", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();

    const cookieSetSpy = vi.spyOn(document, "cookie", "set");
    try {
      storage.removeItem(pkceKey);
      const cookieWrites = cookieSetSpy.mock.calls.map(([value]) => String(value));
      const deletionWrite = cookieWrites.find((value) => value.includes(`${getPkceCookieName(pkceKey)}=`));
      expect(deletionWrite).toBeDefined();
      expect(deletionWrite).toContain("Max-Age=0");
      expect(deletionWrite).toContain("Path=/");
      expect(deletionWrite).toContain("SameSite=Lax");
    } finally {
      cookieSetSpy.mockRestore();
    }
  });

  it("setAuthStorageMode: cas nominal persiste le mode=session dans localStorage", async () => {
    const local = createMemoryStorage();
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });

    const mod = await loadSupabaseModule();
    mod.setAuthStorageMode("session");

    expect(local.getItem(AUTH_STORAGE_MODE_KEY)).toBe("session");
  });

  it("setAuthStorageMode: cas nominal supprime la clé en mode=local", async () => {
    const local = createMemoryStorage();
    local.setItem(AUTH_STORAGE_MODE_KEY, "session");
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });

    const mod = await loadSupabaseModule();
    mod.setAuthStorageMode("local");

    expect(local.getItem(AUTH_STORAGE_MODE_KEY)).toBe(null);
  });

  it("setAuthStorageMode: cas d'erreur n'échoue pas si localStorage est inaccessible", async () => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("localStorage blocked");
      },
    });

    const mod = await loadSupabaseModule();
    expect(() => mod.setAuthStorageMode("session")).not.toThrow();
    expect(() => mod.setAuthStorageMode("local")).not.toThrow();
  });

  it("purgeSupabaseAuthTokens: cas nominal supprime uniquement les *-auth-token de localStorage et sessionStorage", async () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    local.setItem("sb-foo-auth-token", "token");
    local.setItem("sb-example-auth-token-code-verifier", "pkce");
    local.setItem("sb-example-auth-token-oauth_state", "state");
    local.setItem("sb-example-auth-token-oauth-state", "state2");
    local.setItem("keep", "value");
    session.setItem("sb-bar-auth-token", "token");
    session.setItem("sb-example-auth-token-code-verifier", "pkce");
    session.setItem("sb-example-auth-token-oauth_state", "state");
    session.setItem("sb-example-auth-token-oauth-state", "state2");
    session.setItem("keep2", "value2");
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const mod = await loadSupabaseModule();
    mod.purgeSupabaseAuthTokens();

    expect(local.getItem("sb-foo-auth-token")).toBe(null);
    expect(session.getItem("sb-bar-auth-token")).toBe(null);
    expect(local.getItem("sb-example-auth-token-code-verifier")).toBe("pkce");
    expect(local.getItem("sb-example-auth-token-oauth_state")).toBe("state");
    expect(local.getItem("sb-example-auth-token-oauth-state")).toBe("state2");
    expect(session.getItem("sb-example-auth-token-code-verifier")).toBe("pkce");
    expect(session.getItem("sb-example-auth-token-oauth_state")).toBe("state");
    expect(session.getItem("sb-example-auth-token-oauth-state")).toBe("state2");
    expect(local.getItem("keep")).toBe("value");
    expect(session.getItem("keep2")).toBe("value2");
  });

  it("purgeSupabaseAuthTokens: cas d'erreur ignore un storage dont la propriété length est inaccessible", async () => {
    const goodSession = createMemoryStorage();
    goodSession.setItem("sb-bar-auth-token", "token");

    const badLocal: Storage = {
      clear: () => {},
      getItem: () => null,
      key: () => null,
      removeItem: () => {},
      setItem: () => {},
      get length() {
        throw new DOMException("Storage blocked");
      },
    };

    Object.defineProperty(globalThis, "localStorage", { value: badLocal, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: goodSession, configurable: true });

    const mod = await loadSupabaseModule();
    expect(() => mod.purgeSupabaseAuthTokens()).not.toThrow();
    expect(goodSession.getItem("sb-bar-auth-token")).toBe(null);
  });
});
