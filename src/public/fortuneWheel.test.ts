import { readFileSync } from "node:fs";
import path from "node:path";
// @ts-expect-error `jsdom` est disponible en devDependency pendant les tests Vitest.
import { JSDOM } from "jsdom";
import { afterEach, describe, expect, it } from "vitest";

/**
 * Roue publique (`public/fortune-wheel.html`) chargée dans JSDOM avec une API simulée :
 * 100 % gagnant, un seul gain par personne, coordonnées retenues au 2e essai, design plat.
 */
const html = readFileSync(path.resolve(process.cwd(), "public", "fortune-wheel.html"), "utf-8");

type ApiCall = { url: string; body: Record<string, unknown> | null };
type ApiReply = { status?: number; json: Record<string, unknown> };
type Wheel = { window: Window & Record<string, any>; document: Document; calls: ApiCall[]; run: <T = unknown>(code: string) => T };

let dom: JSDOM | null = null;

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function loadWheel(options: { lossPct?: number; logSpin?: ApiReply; sendGain?: ApiReply; actions?: Record<string, unknown>[] } = {}): Promise<Wheel> {
  const calls: ApiCall[] = [];
  const payload = {
    gameId: "game-1",
    wheel: { lossProbabilityPct: options.lossPct ?? 0 },
    prizes: [{ name: "Boisson" }, { name: "Dessert" }, { name: "-10%" }],
    actions: options.actions ?? [],
  };
  dom = new JSDOM(html, {
    url: "https://ninaapp.co/fortune-wheel.html?gameId=game-1&api=https://ninaapp.co",
    runScripts: "dangerously",
    pretendToBeVisual: true,
    beforeParse(window: Window & Record<string, any>) {
      window.fetch = async (input: string, init?: { body?: string }) => {
        const url = String(input);
        calls.push({ url, body: init?.body ? JSON.parse(init.body) : null });
        let reply: ApiReply = { json: {} };
        if (url.includes("/api/games/public/")) reply = { json: payload };
        else if (url.includes("/api/log-spin")) reply = options.logSpin ?? { json: { ok: true, winId: "win-1" } };
        else if (url.includes("/api/send-gain-email")) reply = options.sendGain ?? { json: { ok: true, channel: "email", winId: "win-1" } };
        const status = reply.status ?? 200;
        return { ok: status < 400, status, json: async () => reply.json } as unknown as Response;
      };
      window.open = ((url: string) => {
        calls.push({ url: `open:${url}`, body: null });
        return null;
      }) as unknown as Window["open"];
      window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} }) as unknown as MediaQueryList;
    },
  });
  const window = dom.window as unknown as Window & Record<string, any>;
  // Attendre le chargement du payload public (DOMContentLoaded → loadGamePayload → createWheelSVG).
  for (let i = 0; i < 20 && !window.document.querySelector("#wheel-svg path"); i += 1) await settle();
  return { window, document: window.document, calls, run: <T,>(code: string) => window.eval(code) as T };
}

/** Affiche le résultat d'un segment sans l'animation de la roue. */
async function revealSegment(wheel: Wheel, win: boolean) {
  wheel.run(`prizeIndex = CONFIG.segments.findIndex((s) => ${win ? "s.win" : "!s.win"});`);
  await wheel.run<Promise<void>>("showResultPopup()");
  await settle();
}

function fillForm(wheel: Wheel, prefix: "claim" | "loss", values: { name: string; phone: string; email: string }) {
  (wheel.document.getElementById(`${prefix}-name`) as HTMLInputElement).value = values.name;
  (wheel.document.getElementById(`${prefix}-phone`) as HTMLInputElement).value = values.phone;
  (wheel.document.getElementById(`${prefix}-email`) as HTMLInputElement).value = values.email;
}

async function submit(wheel: Wheel, prefix: "claim" | "loss") {
  const form = wheel.document.getElementById(`form-${prefix}`) as HTMLFormElement;
  form.dispatchEvent(new wheel.window.Event("submit", { cancelable: true }));
  for (let i = 0; i < 10; i += 1) await settle();
}

afterEach(() => {
  dom?.window.close();
  dom = null;
});

describe("roue publique", () => {
  it("jeu 100 % gagnant : aucune case Perdu et jamais de tirage perdant", async () => {
    const wheel = await loadWheel({ lossPct: 0 });
    expect(wheel.run<string[]>("CONFIG.segments.map((s) => s.label)")).toEqual(["BOISSON", "DESSERT", "-10%"]);
    const losses = wheel.run<number>("(() => { let n = 0; for (let i = 0; i < 2000; i++) if (!CONFIG.segments[selectRandomPrize()].win) n++; return n; })()");
    expect(losses).toBe(0);
  });

  it("applique la probabilité « Perdu » configurée", async () => {
    const wheel = await loadWheel({ lossPct: 100 });
    expect(wheel.run<string[]>("CONFIG.segments.map((s) => s.label)")).toContain("PERDU");
    expect(wheel.run<boolean>("CONFIG.segments[selectRandomPrize()].win")).toBe(false);
  });

  it("design plat : pas d'effet dessiné, curseur noir", async () => {
    const wheel = await loadWheel();
    expect(wheel.document.querySelector("#wheel-svg feTurbulence")).toBeNull();
    expect(wheel.document.querySelector(".wheel-pointer path")?.getAttribute("fill")).toBe("#201E1D");
  });

  it("après un gain : pas de « Retenter », la partie se termine", async () => {
    const wheel = await loadWheel();
    expect(wheel.document.getElementById("btn-retry")).toBeNull();
    wheel.run("finishAfterWin()");
    expect(wheel.run<string>("state")).toBe("done");
    expect((wheel.document.getElementById("btn-main") as HTMLButtonElement).disabled).toBe(true);
  });

  it("un seul gain par personne : refus du serveur affiché, aucun gain envoyé", async () => {
    const wheel = await loadWheel({
      logSpin: { status: 409, json: { error: "Tu as déjà gagné avec cet e-mail : un seul gain par personne.", code: "already_won" } },
    });
    await revealSegment(wheel, true);
    fillForm(wheel, "claim", { name: "Marie", phone: "0612345678", email: "marie@example.com" });
    await submit(wheel, "claim");
    expect(wheel.document.getElementById("claim-title")?.textContent).toBe("Déjà gagné 🎁");
    expect(wheel.document.getElementById("claim-prize")?.textContent).toContain("un seul gain par personne");
    expect(wheel.calls.some((call) => call.url.includes("/api/send-gain-email"))).toBe(false);
  });

  it("gain accepté : enregistre les coordonnées puis envoie le gain", async () => {
    const wheel = await loadWheel();
    await revealSegment(wheel, true);
    fillForm(wheel, "claim", { name: "Marie", phone: "0612345678", email: "marie@example.com" });
    await submit(wheel, "claim");
    const logSpin = wheel.calls.filter((call) => call.url.includes("/api/log-spin")).slice(-1)[0];
    expect(logSpin?.body).toMatchObject({ email: "marie@example.com", fullName: "Marie", phone: "0612345678" });
    const sendGain = wheel.calls.find((call) => call.url.includes("/api/send-gain-email"));
    expect(sendGain?.body).toMatchObject({ email: "marie@example.com", externalId: logSpin?.body?.externalId });
  });

  it("2e essai après une perte : coordonnées déjà connues, même joueur", async () => {
    const wheel = await loadWheel({ lossPct: 100 });
    await revealSegment(wheel, false);
    fillForm(wheel, "loss", { name: "Marie", phone: "0612345678", email: "marie@example.com" });
    await submit(wheel, "loss");
    const firstExternalId = wheel.calls.filter((call) => call.url.includes("/api/log-spin")).slice(-1)[0]?.body?.externalId;

    wheel.run("resetToIdle()");
    await revealSegment(wheel, false);
    const summary = wheel.document.getElementById("loss-known");
    expect(summary?.textContent).toContain("On a déjà tes infos, Marie !");
    expect((wheel.document.getElementById("loss-email") as HTMLElement).style.display).toBe("none");
    expect(wheel.run<string>("getSessionExternalId()")).toBe(firstExternalId);
  });

  it("avant d'ouvrir l'avis Google : consigne de fermer l'onglet pour revenir sur la roue", async () => {
    const wheel = await loadWheel({ actions: [{ source: "google", target: "https://g.page/r/test/review" }] });
    const main = wheel.document.getElementById("btn-main") as HTMLButtonElement;
    main.click();
    main.click();
    await settle();
    const info = wheel.document.getElementById("overlay-action-info");
    expect(info?.classList.contains("active")).toBe(true);
    expect(info?.textContent).toContain("Ferme l'onglet pour revenir ici");
    expect(wheel.calls.some((call) => call.url.startsWith("open:"))).toBe(false);

    (wheel.document.getElementById("btn-action-info-go") as HTMLButtonElement).click();
    expect(info?.classList.contains("active")).toBe(false);
    expect(wheel.calls.some((call) => call.url === "open:https://g.page/r/test/review")).toBe(true);
    expect(wheel.run<string>("state")).toBe("verifying");
  });
});
