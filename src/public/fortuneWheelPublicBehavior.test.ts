import { readFileSync } from "node:fs";
import path from "node:path";
// @ts-expect-error `jsdom` est disponible en devDependency pendant les tests Vitest.
import { JSDOM } from "jsdom";
import { afterEach, describe, expect, it, vi } from "vitest";

type StoredAction = {
  source: string;
  target: string;
};

type MockJsonResponse = {
  ok?: boolean;
  status?: number;
  payload?: Record<string, unknown> | null;
};

type RafHarness = {
  callbacks: Map<number, FrameRequestCallback>;
  request: ReturnType<typeof vi.fn>;
  cancel: ReturnType<typeof vi.fn>;
};

const filePath = path.resolve(process.cwd(), "public", "fortune-wheel.html");
const html = readFileSync(filePath, "utf-8");

const settle = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
};

const flushPromises = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

type PublicWheelWindow = Window & {
  showResult: (index: number) => void;
  submitForm: () => void;
  resetGame: (advanceAction: boolean) => void;
  trackWin: (payload?: Record<string, unknown> | null, options?: Record<string, unknown> | null) => Promise<unknown>;
};

const createCanvasContext = () => {
  const noop = () => undefined;
  return {
    setTransform: noop,
    clearRect: noop,
    beginPath: noop,
    moveTo: noop,
    arc: noop,
    closePath: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    translate: noop,
    rotate: noop,
    fillText: noop,
    restore: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
    imageSmoothingEnabled: true,
    fillStyle: "#000000",
    strokeStyle: "#000000",
    lineWidth: 1,
    font: "12px sans-serif",
    shadowColor: "transparent",
    shadowBlur: 0,
    textAlign: "center",
    textBaseline: "middle",
  };
};

async function loadPublicWheel(options?: {
  url?: string;
  actions?: StoredAction[];
  publicPayload?: Record<string, unknown> | null;
  logSpinPayload?: Record<string, unknown> | null;
  logSpinResponses?: MockJsonResponse[];
  gainEmailPayload?: Record<string, unknown> | null;
  gainEmailResponse?: MockJsonResponse | null;
  runtimeConfig?: { sbUrl?: string; sbAnonKey?: string };
  apiRuntimeResponse?: { url?: string; anonKey?: string } | null;
}) {
  const rafCallbacks = new Map<number, FrameRequestCallback>();
  let nextRafId = 0;
  const requestAnimationFrameMock = vi.fn((cb: FrameRequestCallback) => {
    nextRafId += 1;
    rafCallbacks.set(nextRafId, cb);
    return nextRafId;
  });
  const cancelAnimationFrameMock = vi.fn((id: number) => {
    rafCallbacks.delete(id);
  });

  const logSpinResponses = Array.isArray(options?.logSpinResponses) ? [...options.logSpinResponses] : [];
  const actionWindowRef = {
    closed: false,
    opener: null as null | Window,
  };
  const resolvedPublicPayload =
    options?.publicPayload ??
    (options?.runtimeConfig?.sbUrl && Array.isArray(options?.actions) && options.actions.length > 0
      ? { actions: options.actions }
      : null);
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    void init;
    const url = String(input);
    if (url.includes("/api/public-runtime")) {
      return {
        ok: true,
        json: async () => options?.apiRuntimeResponse ?? null,
      };
    }

    if (url.includes("/rpc/get_public_game_payload")) {
      return {
        ok: true,
        json: async () => resolvedPublicPayload,
      };
    }

    if (url.includes("/api/log-spin") || url.includes("/functions/v1/log-spin")) {
      const nextLogSpinResponse = logSpinResponses.shift();
      return {
        ok: nextLogSpinResponse?.ok ?? true,
        status: nextLogSpinResponse?.status ?? (nextLogSpinResponse?.ok === false ? 409 : 200),
        json: async () => nextLogSpinResponse?.payload ?? options?.logSpinPayload ?? null,
      };
    }

    if (url.includes("/api/send-gain-email")) {
      return {
        ok: options?.gainEmailResponse?.ok ?? true,
        status: options?.gainEmailResponse?.status ?? (options?.gainEmailResponse?.ok === false ? 500 : 200),
        json: async () => options?.gainEmailResponse?.payload ?? options?.gainEmailPayload ?? null,
      };
    }

    return {
      ok: true,
      json: async () => null,
    };
  });

  const dom = new JSDOM(html, {
    url: options?.url ?? "https://example.com/fortune-wheel.html?gameId=game-1",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    beforeParse(window: Window) {
      const domWindow = window as Window & typeof globalThis;
      const openMock = vi.fn(() => actionWindowRef);
      Object.defineProperty(domWindow, "fetch", { value: fetchMock, writable: true });
      Object.defineProperty(domWindow, "alert", { value: vi.fn(), writable: true });
      Object.defineProperty(domWindow, "open", { value: openMock, writable: true });
      Object.defineProperty(domWindow, "requestAnimationFrame", { value: requestAnimationFrameMock, writable: true });
      Object.defineProperty(domWindow, "cancelAnimationFrame", { value: cancelAnimationFrameMock, writable: true });
      Object.defineProperty(domWindow, "devicePixelRatio", { value: 1, configurable: true });
      Object.defineProperty(domWindow.performance, "now", { value: () => 0, configurable: true });
      Object.defineProperty(domWindow, "__revyuRafHarness", {
        value: {
          callbacks: rafCallbacks,
          request: requestAnimationFrameMock,
          cancel: cancelAnimationFrameMock,
        } satisfies RafHarness,
      });
      Object.defineProperty(domWindow.HTMLElement.prototype, "offsetWidth", {
        configurable: true,
        get() {
          return this.id === "ww" ? 320 : 0;
        },
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (domWindow.HTMLCanvasElement.prototype as any).getContext = () => createCanvasContext();

      if (options?.actions) {
        domWindow.localStorage.setItem("revyu.wheelActions.v1", JSON.stringify(options.actions));
      }
      if (options?.runtimeConfig?.sbUrl) {
        domWindow.localStorage.setItem("revyu.public.supabase.url", options.runtimeConfig.sbUrl);
      }
      if (options?.runtimeConfig?.sbAnonKey) {
        domWindow.localStorage.setItem("revyu.public.supabase.anonKey", options.runtimeConfig.sbAnonKey);
      }
    },
  });

  await settle();
  return {
    dom,
    fetchMock,
    actionWindowRef,
    rafHarness: (dom.window as unknown as { __revyuRafHarness: RafHarness }).__revyuRafHarness,
  };
}

async function primeWinningState(exposed: PublicWheelWindow, segmentIndex = 1) {
  await exposed.trackWin(
    {
      spin: {
        serverSelect: true,
      },
    },
    { throwOnError: true },
  );
  await settle();
  exposed.showResult(segmentIndex);
  await settle();
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("fortune-wheel public behavior", () => {
  it("n'affiche plus le footer entreprise sur la roue publique", async () => {
    const { dom, fetchMock } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-footer",
      publicPayload: {
        orgConfigs: {
          name: "Boulangerie Revyu",
          address: "10 rue des Tests, Lille",
        },
      },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const { document } = dom.window;

    expect(fetchMock).toHaveBeenCalled();
    expect(document.getElementById("business-footer")).toBeNull();
    expect(document.getElementById("business-name")).toBeNull();
    expect(document.getElementById("business-address")).toBeNull();

    dom.window.close();
  });

  it("complète une action publique sans target grâce au mapping payload.targets", async () => {
    const { dom } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-targets",
      publicPayload: {
        actions: [{ source: "google", target: "" }],
        targets: { google: "https://google.example/review" },
      },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const { document } = dom.window;
    const playButton = document.getElementById("btn-jouer") as HTMLButtonElement;
    const actionButton = document.getElementById("btn-ig") as HTMLButtonElement;
    const openMock = dom.window.open as unknown as ReturnType<typeof vi.fn>;

    playButton.click();
    actionButton.click();

    expect(openMock).toHaveBeenCalledWith("https://google.example/review", "_blank", "noopener,noreferrer");

    dom.window.close();
  });

  it("charge aussi la runtime publique Supabase via /api/public-runtime quand le lien public est court", async () => {
    const { fetchMock } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-runtime",
      apiRuntimeResponse: { url: "https://demo.supabase.co", anonKey: "anon-key" },
      publicPayload: {
        prizes: [{ name: "Boisson offerte", probability: 90, isActive: true }],
        wheel: { lossProbabilityPct: 10 },
      },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/public-runtime",
      expect.objectContaining({
        method: "GET",
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://demo.supabase.co/rest/v1/rpc/get_public_game_payload",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          apikey: "anon-key",
          Authorization: "Bearer anon-key",
        }),
      }),
    );
  });

  it("ignore une target d'action publique non http(s) pour éviter une redirection dangereuse", async () => {
    const { dom } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-targets-invalid",
      actions: [{ source: "google", target: "javascript:alert(1)" }],
    });

    const { document } = dom.window;
    const playButton = document.getElementById("btn-jouer") as HTMLButtonElement;
    const actionButton = document.getElementById("btn-ig") as HTMLButtonElement;
    const openMock = dom.window.open as unknown as ReturnType<typeof vi.fn>;
    const stopButton = document.getElementById("btn-stop") as HTMLButtonElement;

    playButton.click();
    actionButton.click();

    expect(openMock).not.toHaveBeenCalled();
    expect(stopButton.style.display).toBe("none");

    dom.window.close();
  });

  it("applique la langue publique définie dans la fiche entreprise", async () => {
    const { dom } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-language",
      publicPayload: {
        orgConfigs: {
          defaultLanguage: "en",
        },
      },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const { document } = dom.window;
    expect(document.getElementById("main-title")?.textContent).toBe("SPIN & WIN!");
    expect(document.getElementById("btn-jouer")?.textContent).toBe("PLAY");
    expect((document.getElementById("f-name") as HTMLInputElement).placeholder).toBe("Your first name");
    expect(document.getElementById("stop-confirm-btn")?.textContent).toBe("Yes, start the wheel");

    dom.window.close();
  });

  it("en mode rapide: un seul spin enchaîne vers la décélération finale puis affiche le résultat", async () => {
    const { dom, rafHarness } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-fast-stop",
      actions: [{ source: "instagram", target: "https://instagram.com/revyu" }],
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
      logSpinPayload: { spinResult: { win: false } },
    });

    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);

    const { document } = dom.window;
    const playButton = document.getElementById("btn-jouer") as HTMLButtonElement;
    const actionButton = document.getElementById("btn-ig") as HTMLButtonElement;
    const confirmButton = document.getElementById("stop-confirm-btn") as HTMLButtonElement;

    playButton.click();
    actionButton.click();
    dom.window.dispatchEvent(new dom.window.Event("blur"));
    dom.window.dispatchEvent(new dom.window.Event("focus"));
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();

    confirmButton.click();
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();

    const decelEntry = rafHarness.callbacks.entries().next().value as [number, FrameRequestCallback] | undefined;
    expect(decelEntry).toBeTruthy();
    const [decelId, decelCb] = decelEntry!;
    decelCb(5000);
    rafHarness.callbacks.delete(decelId);

    await vi.advanceTimersByTimeAsync(450);
    await flushPromises();

    expect(document.getElementById("ov-loss")?.classList.contains("show")).toBe(true);

    dom.window.close();
    vi.useRealTimers();
  });

  it("en cas d'échec log-spin: la roue enchaîne sur une décélération perdante et affiche le résultat", async () => {
    const { dom, rafHarness } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-logspin-fail",
      actions: [{ source: "instagram", target: "https://instagram.com/revyu" }],
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
      logSpinResponses: [{ ok: false, status: 500, payload: { message: "boom" } }],
    });

    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);

    const { document } = dom.window;
    const playButton = document.getElementById("btn-jouer") as HTMLButtonElement;
    const actionButton = document.getElementById("btn-ig") as HTMLButtonElement;
    const confirmButton = document.getElementById("stop-confirm-btn") as HTMLButtonElement;

    playButton.click();
    actionButton.click();
    dom.window.dispatchEvent(new dom.window.Event("blur"));
    dom.window.dispatchEvent(new dom.window.Event("focus"));
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();

    confirmButton.click();
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();

    const decelEntry = rafHarness.callbacks.entries().next().value as [number, FrameRequestCallback] | undefined;
    expect(decelEntry).toBeTruthy();
    const [decelId, decelCb] = decelEntry!;
    decelCb(5000);
    rafHarness.callbacks.delete(decelId);

    await vi.advanceTimersByTimeAsync(450);
    await flushPromises();

    expect(document.getElementById("ov-loss")?.classList.contains("show")).toBe(true);

    dom.window.close();
    vi.useRealTimers();
  });

  it("révèle que submitForm saute l'enrichissement joueur quand un winId existe déjà", async () => {
    const debugEvents: Array<{ type: string; detail: Record<string, unknown> | null }> = [];
    const { dom, fetchMock } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-3",
      logSpinPayload: { winId: "win-123" },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    dom.window.addEventListener("revyu:wheel-debug", ((event: Event) => {
      const customEvent = event as CustomEvent<{ type: string; detail: Record<string, unknown> | null }>;
      debugEvents.push(customEvent.detail);
    }) as EventListener);

    const exposed = dom.window as PublicWheelWindow;

    const nameInput = dom.window.document.getElementById("f-name") as HTMLInputElement;
    const phoneInput = dom.window.document.getElementById("f-phone") as HTMLInputElement;
    const emailInput = dom.window.document.getElementById("f-email") as HTMLInputElement;

    await primeWinningState(exposed);

    nameInput.value = "Mandje";
    phoneInput.value = "0612345678";
    emailInput.value = "mandje@example.com";

    exposed.submitForm();
    await settle();
    await settle();

    const branchEvent = debugEvents.find((entry) => entry.type === "submit-form-branch");
    const logSpinCalls = fetchMock.mock.calls.filter(([input]) => String(input).includes("/api/log-spin"));
    const enrichmentBody = JSON.parse(String(logSpinCalls[1]?.[1]?.body ?? "{}"));
    expect(fetchMock).toHaveBeenCalled();
    expect(branchEvent).toMatchObject({
      type: "submit-form-branch",
      detail: expect.objectContaining({
        hasLastWinId: true,
        shouldEnrichPlayer: true,
        name: "Mandje",
        phone: "0612345678",
        email: "mandje@example.com",
      }),
    });
    expect(logSpinCalls).toHaveLength(2);
    expect(enrichmentBody).toMatchObject({
      gameId: "game-3",
      externalId: expect.any(String),
      email: "mandje@example.com",
      fullName: "Mandje",
      phone: "0612345678",
    });
    expect(enrichmentBody.spin).toBeUndefined();

    dom.window.close();
  });

  it("affiche un message clair si log-spin refuse un email déjà utilisé et bloque send-gain-email", async () => {
    const { dom, fetchMock } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-duplicate-used",
      logSpinResponses: [
        { ok: true, status: 200, payload: { winId: "win-used" } },
        { ok: false, status: 409, payload: { error: "Email already exists" } },
      ],
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const exposed = dom.window as PublicWheelWindow;
    const nameInput = dom.window.document.getElementById("f-name") as HTMLInputElement;
    const phoneInput = dom.window.document.getElementById("f-phone") as HTMLInputElement;
    const emailInput = dom.window.document.getElementById("f-email") as HTMLInputElement;
    const errorBox = dom.window.document.getElementById("f-error") as HTMLDivElement;

    await primeWinningState(exposed);

    nameInput.value = "Mandje";
    phoneInput.value = "0612345678";
    emailInput.value = "mandje@example.com";

    exposed.submitForm();
    await settle();
    await settle();

    const gainEmailCalls = fetchMock.mock.calls.filter(([input]) => String(input).includes("/api/send-gain-email"));

    expect(errorBox.textContent).toBe("Cet email a déjà été utilisé.");
    expect(errorBox.style.display).toBe("block");
    expect(gainEmailCalls).toHaveLength(0);

    dom.window.close();
  });

  it("affiche un message clair si log-spin refuse un email déjà gagnant et bloque send-gain-email", async () => {
    const { dom, fetchMock } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-duplicate-won",
      logSpinResponses: [
        { ok: true, status: 200, payload: { winId: "win-won" } },
        { ok: false, status: 409, payload: { error: "Déjà joué et gagné avec cet email." } },
      ],
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const exposed = dom.window as PublicWheelWindow;
    const nameInput = dom.window.document.getElementById("f-name") as HTMLInputElement;
    const phoneInput = dom.window.document.getElementById("f-phone") as HTMLInputElement;
    const emailInput = dom.window.document.getElementById("f-email") as HTMLInputElement;
    const errorBox = dom.window.document.getElementById("f-error") as HTMLDivElement;

    await primeWinningState(exposed);

    nameInput.value = "Mandje";
    phoneInput.value = "0612345678";
    emailInput.value = "mandje@example.com";

    exposed.submitForm();
    await settle();
    await settle();

    const gainEmailCalls = fetchMock.mock.calls.filter(([input]) => String(input).includes("/api/send-gain-email"));

    expect(errorBox.textContent).toBe("Cet email a déjà gagné.");
    expect(errorBox.style.display).toBe("block");
    expect(gainEmailCalls).toHaveLength(0);

    dom.window.close();
  });

  it("masque l'erreur interne de send-gain-email derrière un message public lisible", async () => {
    const { dom } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-email-secret",
      logSpinResponses: [{ ok: true, status: 200, payload: { winId: "win-email" } }],
      gainEmailResponse: { ok: false, status: 401, payload: { error: "Missing or invalid internal secret" } },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const exposed = dom.window as PublicWheelWindow;
    const nameInput = dom.window.document.getElementById("f-name") as HTMLInputElement;
    const phoneInput = dom.window.document.getElementById("f-phone") as HTMLInputElement;
    const emailInput = dom.window.document.getElementById("f-email") as HTMLInputElement;
    const errorBox = dom.window.document.getElementById("f-error") as HTMLDivElement;

    await primeWinningState(exposed);

    nameInput.value = "Mandje";
    phoneInput.value = "0612345678";
    emailInput.value = "mandje@example.com";

    exposed.submitForm();
    await settle();
    await settle();

    expect(errorBox.textContent).toBe("Impossible d'envoyer ton gain pour le moment. Merci de réessayer dans quelques instants.");
    expect(errorBox.style.display).toBe("block");

    dom.window.close();
  });

  it("fige la roue sous le popup puis déclenche un seul départ rapide après confirmation", async () => {
    const { dom, rafHarness } = await loadPublicWheel({
      actions: [{ source: "google", target: "https://google.example/review" }],
    });

    const { document } = dom.window;
    const playButton = document.getElementById("btn-jouer") as HTMLButtonElement;
    const actionButton = document.getElementById("btn-ig") as HTMLButtonElement;
    const stopButton = document.getElementById("btn-stop") as HTMLButtonElement;
    const stopOverlay = document.getElementById("ov-stop") as HTMLDivElement;
    const cancelButton = document.getElementById("stop-cancel-btn") as HTMLButtonElement;
    const confirmButton = document.getElementById("stop-confirm-btn") as HTMLButtonElement;

    playButton.click();
    actionButton.click();
    await settle();

    expect(stopOverlay.classList.contains("show")).toBe(false);
    expect(stopButton.style.display).toBe("none");

    dom.window.dispatchEvent(new dom.window.Event("blur"));
    dom.window.dispatchEvent(new dom.window.Event("focus"));
    await settle();

    expect(stopOverlay.classList.contains("show")).toBe(true);
    expect(rafHarness.callbacks.size).toBe(0);

    cancelButton.click();
    await settle();

    expect(stopOverlay.classList.contains("show")).toBe(false);
    expect(stopButton.style.display).toBe("none");
    expect(rafHarness.callbacks.size).toBeGreaterThan(0);

    dom.window.dispatchEvent(new dom.window.Event("focus"));
    await settle();

    expect(stopOverlay.classList.contains("show")).toBe(true);
    expect(rafHarness.callbacks.size).toBe(0);

    confirmButton.click();
    await settle();

    expect(stopOverlay.classList.contains("show")).toBe(false);
    expect(stopButton.style.display).toBe("none");
    expect(rafHarness.callbacks.size).toBeGreaterThan(0);

    dom.window.close();
  });

  it("affiche aussi la popup quand la fenêtre sociale est simplement fermée", async () => {
    const { dom, actionWindowRef } = await loadPublicWheel({
      actions: [{ source: "google", target: "https://google.example/review" }],
    });

    const { document } = dom.window;
    const playButton = document.getElementById("btn-jouer") as HTMLButtonElement;
    const actionButton = document.getElementById("btn-ig") as HTMLButtonElement;
    const stopOverlay = document.getElementById("ov-stop") as HTMLDivElement;
    const confirmButton = document.getElementById("stop-confirm-btn") as HTMLButtonElement;

    playButton.click();
    actionButton.click();
    await settle();

    expect(stopOverlay.classList.contains("show")).toBe(false);

    actionWindowRef.closed = true;
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(stopOverlay.classList.contains("show")).toBe(true);

    confirmButton.click();
    await settle();

    dom.window.close();
  });

  it("réinitialise proprement la popup de confirmation pour éviter un blocage au spin suivant", async () => {
    const { dom } = await loadPublicWheel({
      actions: [{ source: "google", target: "https://google.example/review" }],
    });

    const exposed = dom.window as PublicWheelWindow;
    const { document } = dom.window;
    const playButton = document.getElementById("btn-jouer") as HTMLButtonElement;
    const actionButton = document.getElementById("btn-ig") as HTMLButtonElement;
    const stopOverlay = document.getElementById("ov-stop") as HTMLDivElement;

    playButton.click();
    actionButton.click();
    await settle();
    dom.window.dispatchEvent(new dom.window.Event("blur"));
    dom.window.dispatchEvent(new dom.window.Event("focus"));
    await settle();

    expect(stopOverlay.classList.contains("show")).toBe(true);

    exposed.resetGame(false);
    await settle();

    expect(stopOverlay.classList.contains("show")).toBe(false);
    expect(stopOverlay.getAttribute("aria-hidden")).toBe("true");

    playButton.click();
    actionButton.click();
    await settle();
    dom.window.dispatchEvent(new dom.window.Event("blur"));
    dom.window.dispatchEvent(new dom.window.Event("focus"));
    await settle();

    expect(stopOverlay.classList.contains("show")).toBe(true);

    dom.window.close();
  });

  it("fait avancer la 2e action après une perte et met à jour l'icône plateforme", async () => {
    const { dom } = await loadPublicWheel({
      actions: [
        { source: "google", target: "https://google.example/review" },
        { source: "facebook", target: "https://facebook.example/revyu" },
      ],
    });

    const { document, localStorage, resetGame } = dom.window as Window & { resetGame: (advanceAction: boolean) => void };
    const actionLabel = document.getElementById("ig-main");
    const actionIcon = document.getElementById("ig-icon-img");

    expect(actionLabel).toHaveTextContent("LAISSEZ UN AVIS GOOGLE");
    expect(actionIcon).toHaveAttribute("data-platform", "google");

    resetGame(true);

    expect(localStorage.getItem("revyu.wheelActionIndex.v1.game-1")).toBeNull();
    expect(actionLabel).toHaveTextContent("SUIVEZ-NOUS SUR FACEBOOK");
    expect(actionIcon).toHaveAttribute("data-platform", "facebook");

    dom.window.close();
  });

  it("privilégie la première action renvoyée par le payload public plutôt qu'un ancien cache local", async () => {
    const { dom } = await loadPublicWheel({
      actions: [{ source: "instagram", target: "https://instagram.example/revyu" }],
      publicPayload: {
        actions: [{ source: "google", target: "https://google.example/review" }],
      },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const { document } = dom.window;
    const actionLabel = document.getElementById("ig-main");
    const actionIcon = document.getElementById("ig-icon-img");

    expect(actionLabel).toHaveTextContent("LAISSEZ UN AVIS GOOGLE");
    expect(actionIcon).toHaveAttribute("data-platform", "google");

    dom.window.close();
  });

  it("demande un résultat durci au serveur automatiquement après validation du popup", async () => {
    const { dom, fetchMock } = await loadPublicWheel({
      actions: [{ source: "google", target: "https://google.example/review" }],
      logSpinPayload: {
        winId: "win-server-selected",
        spinResult: { win: true, prizeLabel: "BOISSON" },
      },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const { document } = dom.window;
    const playButton = document.getElementById("btn-jouer") as HTMLButtonElement;
    const actionButton = document.getElementById("btn-ig") as HTMLButtonElement;
    const stopButton = document.getElementById("btn-stop") as HTMLButtonElement;
    const confirmButton = document.getElementById("stop-confirm-btn") as HTMLButtonElement;

    playButton.click();
    actionButton.click();
    await settle();

    dom.window.dispatchEvent(new dom.window.Event("blur"));
    dom.window.dispatchEvent(new dom.window.Event("focus"));
    await settle();

    confirmButton.click();
    await settle();
    expect(stopButton.style.display).toBe("none");

    await new Promise((resolve) => setTimeout(resolve, 1500));
    await settle();

    const logSpinCalls = fetchMock.mock.calls.filter(([input]) => String(input).includes("/api/log-spin"));
    const firstBody = JSON.parse(String(logSpinCalls[0]?.[1]?.body ?? "{}"));

    expect(logSpinCalls).toHaveLength(1);
    expect(firstBody.spin).toEqual({ serverSelect: true });

    dom.window.close();
  });

  it("applique le libellé de perte configuré sans régression sur l'action publique", async () => {
    const { dom, fetchMock } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-2",
      publicPayload: {
        display: { lossSubmitText: "REFAIRE UNE ACTION" },
        actions: [{ source: "tripadvisor", target: "https://tripadvisor.example/review" }],
      },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const { document } = dom.window;
    const lossButton = document.getElementById("loss-btn");
    const actionIcon = document.getElementById("ig-icon-img");

    expect(fetchMock).toHaveBeenCalled();
    expect(lossButton).toHaveTextContent("REFAIRE UNE ACTION");
    expect(actionIcon).toHaveAttribute("data-platform", "tripadvisor");

    dom.window.close();
  });

  it("génère un nouvel externalId après reset pour éviter d'écraser le joueur précédent", async () => {
    const { dom, fetchMock } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-4",
      logSpinPayload: { ok: true },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const exposed = dom.window as PublicWheelWindow;

    await exposed.trackWin(
      {
        spin: {
          serverSelect: true,
        },
      },
      { throwOnError: true },
    );
    await settle();
    exposed.showResult(0);
    await settle();
    exposed.resetGame(false);
    await exposed.trackWin(
      {
        spin: {
          serverSelect: true,
        },
      },
      { throwOnError: true },
    );
    await settle();
    exposed.showResult(1);
    await settle();

    const logSpinCalls = fetchMock.mock.calls.filter(([input]) => String(input).includes("/api/log-spin"));
    const firstBody = JSON.parse(String(logSpinCalls[0]?.[1]?.body ?? "{}"));
    const secondBody = JSON.parse(String(logSpinCalls[1]?.[1]?.body ?? "{}"));

    expect(firstBody.externalId).toBeTruthy();
    expect(secondBody.externalId).toBeTruthy();
    expect(firstBody.externalId).not.toBe(secondBody.externalId);

    dom.window.close();
  });

  it("redirige vers l'URL de l'action courante après succès email sans casser le redeem existant", async () => {
    const { dom } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-redirect",
      actions: [{ source: "tripadvisor", target: "https://tripadvisor.example/review" }],
      logSpinPayload: { winId: "win-redirect" },
      gainEmailPayload: {
        ok: true,
        winId: "win-redirect",
        token: "tok_redirect",
        redeemUrl: "https://app.revyu.fr/redeem?token=tok_redirect",
      },
      runtimeConfig: { sbUrl: "https://demo.supabase.co", sbAnonKey: "anon" },
    });

    const exposed = dom.window as PublicWheelWindow;
    const nameInput = dom.window.document.getElementById("f-name") as HTMLInputElement;
    const phoneInput = dom.window.document.getElementById("f-phone") as HTMLInputElement;
    const emailInput = dom.window.document.getElementById("f-email") as HTMLInputElement;
    const alertMock = dom.window.alert as unknown as ReturnType<typeof vi.fn>;
    const openMock = dom.window.open as unknown as ReturnType<typeof vi.fn>;

    await primeWinningState(exposed);

    nameInput.value = "Mandje";
    phoneInput.value = "0612345678";
    emailInput.value = "mandje@example.com";

    exposed.submitForm();
    await settle();
    await settle();

    expect(alertMock).toHaveBeenCalledWith("Ton QR code vient de t'être envoyé par email.");
    expect(openMock).toHaveBeenCalledWith("https://tripadvisor.example/review", "_top");
    expect(openMock).not.toHaveBeenCalledWith("https://app.revyu.fr/redeem?token=tok_redirect", "_top");

    dom.window.close();
  });

  it("ignore un sbUrl public invalide et n'appelle ni RPC ni log-spin", async () => {
    const { dom, fetchMock } = await loadPublicWheel({
      url: "https://example.com/fortune-wheel.html?gameId=game-invalid-sb&sbUrl=javascript:alert(1)",
      runtimeConfig: { sbAnonKey: "anon" },
    });

    const exposed = dom.window as PublicWheelWindow;

    exposed.showResult(1);
    await settle();

    const supabaseCalls = fetchMock.mock.calls.filter(([input]) => {
      const url = String(input);
      return url.includes("/rpc/get_public_game_payload") || url.includes("/api/log-spin") || url.includes("/functions/v1/log-spin");
    });

    expect(supabaseCalls).toHaveLength(0);

    dom.window.close();
  });
});
