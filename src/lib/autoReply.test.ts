import { describe, expect, it } from "vitest";
import { DEFAULT_AUTO_REPLY_SETTINGS, hoursSaved, normalizeAutoReplySettings } from "./autoReply";

describe("autoReply", () => {
  it("applique par défaut : 5★ et 4★ automatiques, 1★ à 3★ à valider", () => {
    expect(normalizeAutoReplySettings(null)).toEqual(DEFAULT_AUTO_REPLY_SETTINGS);
    expect(DEFAULT_AUTO_REPLY_SETTINGS.rules).toEqual({ 5: "auto", 4: "auto", 3: "approval", 2: "approval", 1: "approval" });
  });

  it("garde les champs valides et remplace les invalides par les valeurs par défaut", () => {
    expect(
      normalizeAutoReplySettings({ enabled: true, rules: { 3: "auto", 5: "nope" }, tone: "professional", useEmojis: false, length: "huge" }),
    ).toEqual({
      enabled: true,
      rules: { 5: "auto", 4: "auto", 3: "auto", 2: "approval", 1: "approval" },
      tone: "professional",
      useEmojis: false,
      length: "medium",
    });
  });

  it("calcule le temps gagné à 5 min par réponse, arrondi à la demi-heure inférieure", () => {
    expect(hoursSaved(0)).toBe(0);
    expect(hoursSaved(5)).toBe(0);
    expect(hoursSaved(6)).toBe(0.5);
    expect(hoursSaved(24)).toBe(2);
    expect(hoursSaved(-3)).toBe(0);
  });
});
