import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isAccessBlocked } from "./access.js";
import { buildMember, cardOf, isVip, memberCode, type ActivityEvent } from "./members.js";
import { findPass, loadCerts, stampLook } from "./wallet.js";
import { DEFAULT_DESIGN } from "./members.js";
import { STAMP_ICON_SVG } from "./stampIcons.js";
import { STAMP_SHAPE_SVG } from "./stampShapes.js";
import { effectShapes, PASS_EFFECT_KEYS } from "./passEffects.js";

const visit = (memberId: string, n: number): ActivityEvent[] => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, memberId, kind: "visit", at: "" }));

describe("Nina Fidélité : règles métier", () => {
  it("compte les tampons et une récompense consomme une carte pleine", () => {
    const m = buildMember({ firstName: "Julie", lastName: "Martin", email: "julie@example.com", programId: "p1" });
    expect(cardOf(m, visit(m.id, 3), 10)).toMatchObject({ stamps: 3, full: false });
    expect(cardOf(m, visit(m.id, 10), 10)).toMatchObject({ stamps: 10, full: true });
    const afterReward = [...visit(m.id, 12), { id: "r", memberId: m.id, kind: "reward" as const, at: "" }];
    expect(cardOf(m, afterReward, 10)).toMatchObject({ stamps: 2, full: false, rewards: 1 });
    // Les tampons offerts par le parrainage comptent sur la carte.
    expect(cardOf(m, [...visit(m.id, 1), { id: "b", memberId: m.id, kind: "bonus" as const, at: "" }], 10)).toMatchObject({ stamps: 2 });
  });

  it("donne au client un code carte stable et un jeton Wallet assez long pour Apple", () => {
    const m = buildMember({ firstName: "Julie", lastName: "Martin", email: "julie@example.com", programId: "p1" });
    expect(memberCode(m)).toMatch(/^JM-\d{4}$/);
    expect(memberCode(m)).toBe(memberCode({ ...m }));
    expect(m.walletToken).toMatch(/^[0-9a-f]{32}$/);
  });

  it("retrouve la carte d'un client avec son programme et son commerce", () => {
    const m = buildMember({ firstName: "A", lastName: "B", email: "", programId: "p1" });
    const data = {
      members: [m],
      programs: [{ id: "p1", name: "Carte", type: "Tampons" as const, status: "Actif" as const, passId: "X", description: "", hours: "", stampsGoal: 10, businessId: "b1" }],
      businesses: [{ id: "b1", name: "Café", category: "", address: "", city: "", country: "" }],
    };
    expect(findPass(data, m.id)?.business?.name).toBe("Café");
    expect(findPass(data, "inconnu")).toBeNull();
  });

  it("met dans la carte la dernière notification envoyée au client, pas celles des autres ni les programmées", () => {
    const m = buildMember({ firstName: "A", lastName: "B", email: "", programId: "p1" });
    const program = { id: "p1", name: "Carte", type: "Tampons" as const, status: "Actif" as const, passId: "X", description: "", hours: "", stampsGoal: 10, businessId: "b1" };
    const notif = (id: string, extra: Record<string, string>) => ({ id, title: `T${id}`, message: `M${id}`, programId: "p1", target: "all", status: "sent", ...extra });
    const data = (notifications: unknown[]) => ({ members: [m], programs: [program], notifications });
    // Les plus récentes sont en tête de liste.
    const list = [notif("5", { status: "scheduled" }), notif("4", { target: "autre" }), notif("3", { programId: "p2" }), notif("2", { target: m.id }), notif("1", {})];
    // rank : nombre de notifications reçues par ce client (ici « 2 » et « 1 »), sert à les différencier pour Wallet.
    expect(findPass(data(list), m.id)?.notification).toEqual({ id: "2", title: "T2", message: "M2", rank: 2 });
    expect(findPass(data([notif("1", {})]), m.id)?.notification?.id).toBe("1");
    expect(findPass(data([]), m.id)?.notification).toBeNull();
  });
});

describe("Nina Fidélité : clients VIP", () => {
  it("passe VIP après 2 cartes complètes, ou 20 visites pour les programmes sans tampons", () => {
    const m = buildMember({ firstName: "Julie", lastName: "Martin", email: "", programId: "p1" });
    const tampons = { type: "Tampons" as const, stampsGoal: 10 };
    expect(isVip(m, visit(m.id, 19), tampons)).toBe(false);
    expect(isVip(m, visit(m.id, 20), tampons)).toBe(true);
    // Les récompenses utilisées ne retirent pas le statut, et les visites d'autres clients ne comptent pas.
    expect(isVip(m, [...visit(m.id, 20), { id: "r", memberId: m.id, kind: "reward" as const, at: "" }], tampons)).toBe(true);
    expect(isVip(m, visit("autre", 30), tampons)).toBe(false);
    expect(isVip(m, visit(m.id, 20), { type: "Points" as const, stampsGoal: 250 })).toBe(true);
  });
});

describe("Nina Fidélité : accès et Apple Wallet", () => {
  it("bloque comme le reste de Nina : essai expiré, abonnement arrêté ou impayé", () => {
    const now = Date.parse("2026-11-02T12:00:00Z");
    expect(isAccessBlocked({ subscription_status: "trialing", current_period_end: "2026-11-01T00:00:00Z" }, now)).toBe(true);
    expect(isAccessBlocked({ subscription_status: "trialing", current_period_end: "2026-11-20T00:00:00Z" }, now)).toBe(false);
    expect(isAccessBlocked({ subscription_status: "active", current_period_end: null }, now)).toBe(false);
    expect(isAccessBlocked({ subscription_status: "canceled", current_period_end: null }, now)).toBe(true);
    expect(isAccessBlocked(null, now)).toBe(false);
  });

  it("lit le certificat Apple en PEM brut ou en base64, et rien tant qu'il manque une variable", () => {
    const fake = "-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n";
    const env = { APPLE_PASS_TYPE_ID: "pass.test", APPLE_TEAM_ID: "TEAM", APPLE_PASS_CERT: Buffer.from(fake).toString("base64"), APPLE_PASS_KEY: fake.replace(/\n/g, "\\n"), APPLE_WWDR_CERT: fake };
    const certs = loadCerts(env);
    expect(certs?.passTypeIdentifier).toBe("pass.test");
    expect(certs?.signerCert.toString()).toContain("BEGIN CERTIFICATE");
    expect(certs?.signerKey.toString()).toContain("\nAAAA\n");
    expect(loadCerts({ ...env, APPLE_WWDR_CERT: "" })).toBeNull();
  });
});

describe("Nina Fidélité : tampons personnalisés sur la carte Wallet", () => {
  const png = "data:image/png;base64,iVBORw0KGgo=";
  it("garde les couleurs par défaut, applique les couleurs choisies et retire celles mises à null", () => {
    expect(stampLook(DEFAULT_DESIGN)).toMatchObject({ shape: "#fbf4eb", stamp: "#201e1d", reward: "#201e1d", stampImage: undefined });
    expect(stampLook({ ...DEFAULT_DESIGN, shapeColor: null, stampColor: "#7B1F1F", rewardColor: null })).toMatchObject({ shape: null, stamp: "#7B1F1F", reward: null });
  });

  it("refuse les valeurs qui pourraient casser le dessin de la carte", () => {
    const look = stampLook({ ...DEFAULT_DESIGN, stampColor: 'red" onload="x', stampMode: "image", stampImage: 'data:image/svg+xml;base64,PHN2Zz4="' });
    expect(look.stamp).toBe("#201e1d");
    expect(look.stampImage).toBeUndefined();
  });

  it("utilise les images en mode image, la récompense reprenant le tampon si elle manque", () => {
    expect(stampLook({ ...DEFAULT_DESIGN, stampMode: "image", stampImage: png })).toMatchObject({ stampImage: png, rewardImage: png });
    expect(stampLook({ ...DEFAULT_DESIGN, stampMode: "icon", stampImage: png }).stampImage).toBeUndefined();
  });
});

describe("Nina Fidélité : icônes des tampons sur la carte Wallet", () => {
  it("a le dessin des 19 icônes proposées dans l'assistant (src/fidelite/lib/stamp-icons.ts)", () => {
    expect(Object.keys(STAMP_ICON_SVG)).toEqual(["check", "coffee", "star", "heart", "gift", "pizza", "cupcake", "cookie", "cake", "shopping", "promo", "burger", "icecream", "croissant", "tea", "drink", "scissors", "flower", "crown"]);
    for (const svg of Object.values(STAMP_ICON_SVG)) expect(svg).toMatch(/^<(path|circle|rect|line|polyline|polygon|ellipse)/);
  });
});

describe("Nina Fidélité : formes des tampons sur la carte Wallet", () => {
  it("dessine exactement les formes proposées dans l'assistant (src/fidelite/lib/stamp-shapes.ts)", async () => {
    // Chemin construit à l'exécution : le fichier du navigateur reste hors de la compilation du serveur.
    const root = process.cwd().endsWith("server") ? resolve(process.cwd(), "..") : process.cwd();
    const clientFile = resolve(root, "src/fidelite/lib/stamp-shapes.ts");
    const { STAMP_SHAPES } = (await import(clientFile)) as { STAMP_SHAPES: Record<string, { svg: string }> };
    expect(Object.keys(STAMP_SHAPE_SVG)).toEqual(Object.keys(STAMP_SHAPES));
    for (const [key, { svg }] of Object.entries(STAMP_SHAPES)) expect(STAMP_SHAPE_SVG[key]).toBe(svg);
    expect(Object.keys(STAMP_SHAPE_SVG).slice(0, 3)).toEqual(["circle", "rounded", "square"]);
  });
});

describe("Nina Fidélité : effets de fond du bandeau sur la carte Wallet", () => {
  it("dessine exactement les effets proposés dans l'assistant (src/fidelite/lib/pass-effects.ts)", async () => {
    // Chemin construit à l'exécution : le fichier du navigateur reste hors de la compilation du serveur.
    const root = process.cwd().endsWith("server") ? resolve(process.cwd(), "..") : process.cwd();
    const clientFile = resolve(root, "src/fidelite/lib/pass-effects.ts");
    const client = (await import(clientFile)) as {
      PASS_EFFECTS: { value: string }[];
      effectShapes: (effect: string, w: number, h: number, tone: string) => string;
    };
    expect(PASS_EFFECT_KEYS).toEqual(client.PASS_EFFECTS.map((e) => e.value));
    for (const key of PASS_EFFECT_KEYS) {
      for (const tone of ["#201e1d", "#ffffff"]) expect(effectShapes(key, 750, 288, tone), key).toBe(client.effectShapes(key, 750, 288, tone));
    }
    // Un effet inconnu (ancienne donnée, faute de frappe) ne dessine rien plutôt que de casser la carte.
    expect(effectShapes("inconnu", 750, 288, "#fff")).toBe("");
  });
});
