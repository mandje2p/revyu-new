import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryMock, queryOneMock, sendMock, configured } = vi.hoisted(() => ({
  queryMock: vi.fn(),
  queryOneMock: vi.fn(),
  sendMock: vi.fn(),
  configured: { value: true },
}));

vi.mock("./db.js", () => ({ query: queryMock, queryOne: queryOneMock }));
vi.mock("./sendwo.js", () => ({ isSendwoConfigured: () => configured.value, sendTemplateMessage: sendMock }));

import { gainDeadline, resolveGainDelivery, sendGainWhatsApp } from "./gainDelivery.js";

type Param = { name: string; value: string };

let state: { config: unknown; billing: unknown; player: Record<string, unknown> | null };

beforeEach(() => {
  vi.stubEnv("SENDWO_TEMPLATE_ID_GAIN", "458353");
  configured.value = true;
  state = {
    config: { data: JSON.stringify({ channel: "whatsapp", validityDays: 15, validityDaysCustom: true }) },
    billing: { plan_name: "Pro", subscription_status: "active" },
    player: { phone: "06 12 34 56 78", tel: null, prenom: null, full_name: "Marie Dupont", display_name: null, whatsapp_consent_at: "2026-10-01" },
  };
  queryMock.mockReset().mockResolvedValue([]);
  sendMock.mockReset().mockResolvedValue({ ok: true, messageId: "wamid.OK", status: "sent", message: "ok" });
  queryOneMock.mockReset().mockImplementation(async (sql: string) => {
    if (sql.includes("FROM configs")) return state.config;
    if (sql.includes("FROM org_billing_subscriptions")) return state.billing;
    if (sql.includes("FROM players")) return state.player;
    return null;
  });
});

describe("resolveGainDelivery", () => {
  it("WhatsApp pour un Pro actif qui l'a choisi", async () => {
    expect(await resolveGainDelivery("org-1")).toEqual({ channel: "whatsapp", validityDays: 15 });
  });

  it("e-mail pour Starter, même si WhatsApp a été choisi", async () => {
    state.billing = { plan_name: "Starter", subscription_status: "active" };
    expect((await resolveGainDelivery("org-1")).channel).toBe("email");
  });

  it("e-mail si Sendwo ou le template n'est pas configuré", async () => {
    configured.value = false;
    expect((await resolveGainDelivery("org-1")).channel).toBe("email");
    configured.value = true;
    vi.stubEnv("SENDWO_TEMPLATE_ID_GAIN", "");
    expect((await resolveGainDelivery("org-1")).channel).toBe("email");
  });

  it("e-mail et 365 jours par défaut sans réglage", async () => {
    state.config = null;
    expect(await resolveGainDelivery("org-1")).toEqual({ channel: "email", validityDays: 365 });
  });

  it("anciens réglages à 30 jours enregistrés sans choix explicite : 365 jours", async () => {
    state.config = { data: JSON.stringify({ channel: "whatsapp", validityDays: 30 }) };
    expect(await resolveGainDelivery("org-1")).toEqual({ channel: "whatsapp", validityDays: 365 });
  });
});

describe("sendGainWhatsApp", () => {
  const input = () => ({
    orgId: "org-1",
    playerId: "p1",
    fullName: "Marie",
    prizeLabel: "Café offert",
    businessName: "Chez Nina",
    voucherUrl: "https://ninaapp.co/redeem?token=tok&view=1",
    validityDays: 15,
  });

  it("envoie le template avec les 4 variables dans l'ordre et journalise l'envoi", async () => {
    expect(await sendGainWhatsApp(input())).toEqual({ ok: true, messageId: "wamid.OK" });
    const arg = sendMock.mock.calls[0]![0] as { to: string; templateId: string; params: Param[]; firstPosition: number };
    expect(arg.to).toBe("06 12 34 56 78");
    expect(arg.templateId).toBe("458353");
    expect(arg.firstPosition).toBe(1);
    expect(arg.params).toEqual([
      { name: "prenom", value: "Marie" },
      { name: "commerce", value: "Chez Nina" },
      { name: "gain", value: "Café offert" },
      { name: "lien", value: "https://ninaapp.co/redeem?token=tok&view=1" },
    ]);
    const insert = queryMock.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO whatsapp_messages"));
    expect(insert?.[1]).toEqual(expect.arrayContaining(["org-1", "p1", null, "gain_auto", "wamid.OK", "sent"]));
  });

  it("n'envoie rien sans consentement WhatsApp", async () => {
    state.player = { ...state.player!, whatsapp_consent_at: null };
    expect(await sendGainWhatsApp(input())).toEqual({ ok: false, reason: "no_consent" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("n'envoie rien sans numéro", async () => {
    state.player = { ...state.player!, phone: null, tel: " " };
    expect(await sendGainWhatsApp(input())).toEqual({ ok: false, reason: "no_phone" });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("signale l'échec Sendwo (repli e-mail) et le journalise", async () => {
    sendMock.mockResolvedValue({ ok: false, code: "rejected", error: "refusé" });
    expect(await sendGainWhatsApp(input())).toEqual({ ok: false, reason: "rejected" });
    const insert = queryMock.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO whatsapp_messages"));
    expect(insert?.[1]).toEqual(expect.arrayContaining(["failed", "rejected: refusé"]));
  });
});

describe("gainDeadline", () => {
  it("formate aujourd'hui + N jours en JJ/MM/AAAA", () => {
    expect(gainDeadline(30, new Date("2026-10-14T10:00:00Z"))).toBe("13/11/2026");
  });
});
