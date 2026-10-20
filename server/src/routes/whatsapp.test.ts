import express from "express";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { queryMock, queryOneMock, sendMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
  queryOneMock: vi.fn(),
  sendMock: vi.fn(),
}));

vi.mock("../lib/db.js", () => ({ query: queryMock, queryOne: queryOneMock }));
vi.mock("../lib/sendwo.js", () => ({
  isSendwoConfigured: () => true,
  sendTemplateMessage: sendMock,
}));

vi.mock("../lib/mailer.js", () => ({ resolveFrontendOrigin: () => "https://app.nina.test" }));

import { generateToken } from "../middleware/auth.js";
import whatsappRoutes from "./whatsapp.js";

let server: Server;
let baseUrl = "";
const token = generateToken("user-1", "owner@example.com");

type Param = { name: string; value: string };
const valueOf = (params: Param[], name: string) => params.find((p) => p.name === name)?.value;


type DbState = {
  player: Record<string, unknown> | null;
  role: string | null;
  gain: { win_id: string; label: string | null; metadata?: unknown } | null;
  orgConfigs: Record<string, unknown> | null;
  recent: { id: string } | null;
  voucher: { token: string } | null;
};

let db: DbState;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/api", whatsappRoutes);
  await new Promise<void>((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

beforeEach(() => {
  vi.stubEnv("SENDWO_TEMPLATE_ID_GAIN", "457922");
  db = {
    player: { id: "p1", org_id: "org-1", phone: "06 12 34 56 78", tel: null, prenom: null, full_name: "Marie Dupont", display_name: null, whatsapp_consent_at: "2026-10-01T10:00:00.000Z" },
    role: "owner",
    gain: { win_id: "w1", label: "Café offert" },
    orgConfigs: null,
    recent: null,
    voucher: { token: "tok-existing" },
  };
  queryMock.mockReset().mockResolvedValue([]);
  sendMock.mockReset().mockResolvedValue({ ok: true, messageId: "wamid.OK", status: "sent", message: "ok" });
  queryOneMock.mockReset().mockImplementation(async (sql: string) => {
    if (sql.includes("FROM players")) return db.player;
    if (sql.includes("FROM memberships")) return db.role ? { role: db.role } : null;
    if (sql.includes("FROM wins")) return db.gain;
    if (sql.includes("FROM configs")) return db.orgConfigs ? { data: db.orgConfigs } : null;
    if (sql.includes("FROM orgs")) return { name: "Chez Nina" };
    if (sql.includes("FROM whatsapp_messages")) return db.recent;
    if (sql.includes("FROM win_redemptions")) return db.voucher;
    return null;
  });
});

async function send(body: unknown, headers: Record<string, string> = { Authorization: `Bearer ${token}` }) {
  const response = await fetch(`${baseUrl}/api/whatsapp/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { status: response.status, json: (await response.json()) as Record<string, unknown> };
}

const validBody = () => ({ playerId: "p1", template: "gain_reminder" });

describe("POST /api/whatsapp/send", () => {
  it("refuse sans session (401) et ne contacte jamais Sendwo", async () => {
    const result = await send(validBody(), {});
    expect(result.status).toBe(401);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("renvoie le gain avec prénom, gain et commerce, puis journalise l'envoi", async () => {
    const result = await send(validBody());
    expect(result).toEqual({ status: 200, json: { ok: true, messageId: "wamid.OK", status: "sent" } });
    expect(sendMock).toHaveBeenCalledTimes(1);
    const arg = sendMock.mock.calls[0]![0] as { to: string; templateId: string; params: Param[]; firstPosition: number };
    expect(arg.to).toBe("06 12 34 56 78");
    expect(arg.templateId).toBe("457922");
    // ordre = ordre des variables dans le texte du template
    expect(arg.params.map((v) => v.name)).toEqual(["prenom", "gain", "commerce", "lien"]);
    expect(arg.firstPosition).toBe(1);
    expect(valueOf(arg.params, "prenom")).toBe("Marie");
    expect(valueOf(arg.params, "gain")).toBe("Café offert");
    expect(valueOf(arg.params, "commerce")).toBe("Chez Nina");
    const insert = queryMock.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO whatsapp_messages"));
    expect(insert?.[1]).toEqual(expect.arrayContaining(["org-1", "p1", "user-1", "gain_reminder", "wamid.OK", "sent"]));
  });

  it("prend le nom du commerce saisi dans la page Entreprise, et le lot enregistré avec le tirage", async () => {
    db.orgConfigs = { name: "Chez Paul" };
    db.gain = { win_id: "w1", label: null, metadata: JSON.stringify({ prize_label: "Boisson" }) };
    await send(validBody());
    const arg = sendMock.mock.calls[0]![0] as { params: Param[] };
    expect(valueOf(arg.params, "commerce")).toBe("Chez Paul");
    expect(valueOf(arg.params, "gain")).toBe("Boisson");
  });

  it("envoie le lien d'affichage du QR code en réutilisant le bon actif du gain", async () => {
    await send(validBody());
    const arg = sendMock.mock.calls[0]![0] as { params: Param[] };
    expect(valueOf(arg.params, "lien")).toBe("https://app.nina.test/redeem?token=tok-existing&view=1");
    expect(queryMock.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO win_redemptions"))).toBe(false);
  });

  it("n'utilise jamais un email ou un numéro comme prénom", async () => {
    db.player = { ...db.player!, prenom: null, full_name: null, display_name: "marie@example.com" };
    await send(validBody());
    const arg = sendMock.mock.calls[0]![0] as { params: Param[] };
    expect(valueOf(arg.params, "prenom")).toBe("cher client");
  });

  it("émet un bon de remise quand le gain n'en a pas encore", async () => {
    db.voucher = null;
    const result = await send(validBody());
    expect(result.status).toBe(200);
    const insert = queryMock.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO win_redemptions"));
    expect(insert?.[1]).toEqual(expect.arrayContaining(["org-1", "w1", "06 12 34 56 78"]));
    const token = (insert![1] as string[])[3]!;
    const arg = sendMock.mock.calls[0]![0] as { params: Param[] };
    expect(valueOf(arg.params, "lien")).toBe(`https://app.nina.test/redeem?token=${token}&view=1`);
  });

  it("refuse un contact sans consentement WhatsApp (403 no_consent)", async () => {
    db.player = { ...db.player!, whatsapp_consent_at: null };
    const result = await send(validBody());
    expect(result.status).toBe(403);
    expect(result.json.code).toBe("no_consent");
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("répond 404 pour un contact d'une autre organisation ou inexistant", async () => {
    db.role = null;
    expect((await send(validBody())).status).toBe(404);
    db.player = null;
    expect((await send(validBody())).status).toBe(404);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("refuse un simple membre (403 forbidden)", async () => {
    db.role = "member";
    const result = await send(validBody());
    expect(result.status).toBe(403);
    expect(result.json.code).toBe("forbidden");
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("refuse sans numéro (422), sans gain en attente (422) et un template inconnu (400)", async () => {
    db.player = { ...db.player!, phone: null, tel: null };
    expect((await send(validBody())).json.code).toBe("no_phone");
    db.player = { id: "p1", org_id: "org-1", phone: "0612345678", tel: null, prenom: null, full_name: null, display_name: null, whatsapp_consent_at: "2026-10-01T10:00:00.000Z" };
    db.gain = null;
    expect((await send(validBody())).json.code).toBe("no_gain");
    db.gain = { win_id: "w1", label: "Café offert" };
    const unknown = await send({ ...validBody(), template: "hello_world" });
    expect(unknown.status).toBe(400);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("bloque un double envoi rapproché (429)", async () => {
    db.recent = { id: "m1" };
    const result = await send(validBody());
    expect(result.status).toBe(429);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("renvoie 502 et journalise l'échec quand Sendwo refuse", async () => {
    sendMock.mockResolvedValue({ ok: false, code: "rejected", error: "Subscriber limit has been exceeded." });
    const result = await send(validBody());
    expect(result.status).toBe(502);
    expect(result.json).toEqual({ error: "Subscriber limit has been exceeded.", code: "rejected" });
    const insert = queryMock.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO whatsapp_messages"));
    expect(insert?.[1]).toEqual(expect.arrayContaining(["failed"]));
  });
});

describe("GET /api/whatsapp/config", () => {
  it("indique les templates disponibles seulement quand l'identifiant est configuré", async () => {
    const headers = { Authorization: `Bearer ${token}` };
    const ok = await fetch(`${baseUrl}/api/whatsapp/config`, { headers });
    expect(await ok.json()).toEqual({ configured: true, templates: [{ key: "gain_reminder", label: "Renvoyer le gain" }] });

    vi.stubEnv("SENDWO_TEMPLATE_ID_GAIN", "");
    const missing = await fetch(`${baseUrl}/api/whatsapp/config`, { headers });
    expect(await missing.json()).toEqual({ configured: false, templates: [] });

    const anonymous = await fetch(`${baseUrl}/api/whatsapp/config`);
    expect(anonymous.status).toBe(401);
  });
});
