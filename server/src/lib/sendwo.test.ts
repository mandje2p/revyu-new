import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InvalidPhoneError, isSendwoConfigured, normalizePhoneNumber, sendTemplateMessage, TEMPLATE_VARIABLE_PARAM_PREFIX } from "./sendwo.js";

const FAKE_KEY = "test-key-not-real";

function mockFetch(response: { ok?: boolean; status?: number; json?: unknown; jsonThrows?: boolean }) {
  const fn = vi.fn(async () => ({
    ok: response.ok ?? true,
    status: response.status ?? 200,
    json: async () => {
      if (response.jsonThrows) throw new Error("not json");
      return response.json;
    },
  }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => {
  vi.stubEnv("SENDWO_API_KEY", FAKE_KEY);
  vi.stubEnv("SENDWO_PHONE_NUMBER_ID", "123456789");
  vi.stubEnv("SENDWO_BASE_URL", "");
  vi.stubEnv("SENDWO_DEFAULT_COUNTRY_CODE", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("normalizePhoneNumber", () => {
  it.each([
    ["06 12 34 56 78", "33612345678"],
    ["0612345678", "33612345678"],
    ["06.12.34.56.78", "33612345678"],
    ["+33 6 12 34 56 78", "33612345678"],
    ["+33 (0)6 12 34 56 78", "33612345678"],
    ["0033612345678", "33612345678"],
    ["33612345678", "33612345678"],
    ["+971 50 123 4567", "971501234567"],
  ])("normalise %s → %s", (input, expected) => {
    expect(normalizePhoneNumber(input)).toBe(expected);
  });

  it("utilise l'indicatif pays par défaut configurable pour les numéros nationaux", () => {
    expect(normalizePhoneNumber("050 123 4567", "971")).toBe("971501234567");
    vi.stubEnv("SENDWO_DEFAULT_COUNTRY_CODE", "971");
    expect(normalizePhoneNumber("050 123 4567")).toBe("971501234567");
  });

  it.each(["", "   ", "abc", "06 12 AB 56 78", "123", "+0123456789", "1".repeat(16)])("rejette %j", (input) => {
    expect(() => normalizePhoneNumber(input)).toThrow(InvalidPhoneError);
  });
});

describe("sendTemplateMessage", () => {
  it("renvoie not_configured sans appeler Sendwo quand la clé manque", async () => {
    vi.stubEnv("SENDWO_API_KEY", "");
    const fetchMock = mockFetch({ json: {} });
    expect(isSendwoConfigured()).toBe(false);
    const result = await sendTemplateMessage({ to: "0612345678", templateId: 457922 });
    expect(result).toMatchObject({ ok: false, code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envoie le template (POST formulaire, clé dans le corps, numéro normalisé) et renvoie l'id du message", async () => {
    const fetchMock = mockFetch({ json: { status: "1", wa_message_id: "wamid.ABC", message: "Message sent successfully." } });
    const result = await sendTemplateMessage({
      to: "06 12 34 56 78",
      templateId: "457922",
      params: [
        { name: "gain", value: "Un café" },
        { name: "Commerce", value: "Chez Nina" },
        { name: "date_limite", value: "15/11/2026" },
      ],
      firstPosition: 2,
    });

    expect(result).toEqual({ ok: true, messageId: "wamid.ABC", status: "sent", message: "Message sent successfully." });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://bot.sendwo.com/api/v1/whatsapp/send/template");
    expect(init.method).toBe("POST");
    const body = init.body as URLSearchParams;
    expect(body.get("apiToken")).toBe(FAKE_KEY);
    expect(body.get("phone_number_id")).toBe("123456789");
    expect(body.get("template_id")).toBe("457922");
    expect(body.get("phone_number")).toBe("33612345678");
    // nom en minuscules + rang dans le template (la position 1 est le prénom, rempli par Sendwo)
    expect(body.get(`${TEMPLATE_VARIABLE_PARAM_PREFIX}gain-2`)).toBe("Un café");
    expect(body.get(`${TEMPLATE_VARIABLE_PARAM_PREFIX}commerce-3`)).toBe("Chez Nina");
    expect(body.get(`${TEMPLATE_VARIABLE_PARAM_PREFIX}date_limite-4`)).toBe("15/11/2026");
    // La clé ne doit jamais passer dans l'URL.
    expect(url).not.toContain(FAKE_KEY);
  });

  it("respecte SENDWO_BASE_URL (sans slash final)", async () => {
    vi.stubEnv("SENDWO_BASE_URL", "https://sandbox.example.test/");
    const fetchMock = mockFetch({ json: { status: "1", wa_message_id: "wamid.X" } });
    await sendTemplateMessage({ to: "0612345678", templateId: 1 });
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("https://sandbox.example.test/api/v1/whatsapp/send/template");
  });

  it("refuse un numéro invalide ou un template invalide sans appeler Sendwo", async () => {
    const fetchMock = mockFetch({ json: {} });
    expect(await sendTemplateMessage({ to: "abc", templateId: 1 })).toMatchObject({ ok: false, code: "invalid_phone" });
    expect(await sendTemplateMessage({ to: "0612345678", templateId: "bnvce_parrainage" })).toMatchObject({ ok: false, code: "invalid_template" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("transforme un refus Sendwo (status 0) en erreur exploitable", async () => {
    mockFetch({ json: { status: "0", message: "Subscriber limit has been exceeded. You cannot have more subscribers." } });
    const result = await sendTemplateMessage({ to: "0612345678", templateId: 1 });
    expect(result).toEqual({ ok: false, code: "rejected", error: "Subscriber limit has been exceeded. You cannot have more subscribers." });
  });

  it("gère une erreur HTTP, une réponse illisible, une panne réseau et un timeout", async () => {
    mockFetch({ ok: false, status: 500, json: { message: "Boom" } });
    expect(await sendTemplateMessage({ to: "0612345678", templateId: 1 })).toMatchObject({ ok: false, code: "http_error", httpStatus: 500, error: "Boom" });

    mockFetch({ jsonThrows: true });
    expect(await sendTemplateMessage({ to: "0612345678", templateId: 1 })).toMatchObject({ ok: false, code: "bad_response" });

    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    const network = await sendTemplateMessage({ to: "0612345678", templateId: 1 });
    expect(network).toMatchObject({ ok: false, code: "network_error" });
    expect(JSON.stringify(network)).not.toContain(FAKE_KEY);

    vi.stubGlobal("fetch", vi.fn(async () => { throw Object.assign(new Error("aborted"), { name: "AbortError" }); }));
    expect(await sendTemplateMessage({ to: "0612345678", templateId: 1 })).toMatchObject({ ok: false, code: "timeout" });
  });
});
