import { describe, expect, it } from "vitest";
import { isAccessBlocked } from "./access.js";
import { buildMember, cardOf, memberCode, type ActivityEvent } from "./members.js";
import { findPass, loadCerts } from "./wallet.js";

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
