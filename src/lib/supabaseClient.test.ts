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
  // JSDOM ne fournit pas d'API pour "clear cookies" : on les expire une à une.
  const cookie = document.cookie;
  if (!cookie) return;
  for (const part of cookie.split("; ")) {
    const name = part.split("=")[0];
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

    // Cookie présent, mais ne doit pas être utilisé si le storage a déjà une valeur.
    document.cookie = `${getPkceCookieName(pkceKey)}=${encodeURIComponent("from-cookie")}; Path=/`;

    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    expect(storage.getItem(pkceKey)).toBe("from-local");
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

  it("setItem (PKCE): cas nominal n'écrit pas de cookie si le storage accepte l'écriture", async () => {
    const pkceKey = "sb-example-auth-token-code-verifier";
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true });
    Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

    const storage = await loadDynamicStorage();
    storage.setItem(pkceKey, "value");

    expect(local.getItem(pkceKey)).toBe("value");
    expect(document.cookie).not.toContain(`${getPkceCookieName(pkceKey)}=`);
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
});
