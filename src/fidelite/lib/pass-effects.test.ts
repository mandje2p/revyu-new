import { describe, expect, it } from "vitest";
import { effectBackground, effectShapes, effectTone, PASS_EFFECTS } from "./pass-effects";

describe("Nina Fidélité : effets de fond du bandeau", () => {
  it("chaque effet proposé dessine quelque chose, « Aucun » ne dessine rien", () => {
    expect(PASS_EFFECTS[0].value).toBe("none");
    expect(effectShapes("none", 375, 144, "#201e1d")).toBe("");
    expect(effectBackground("none", "#201e1d")).toBeUndefined();
    for (const { value } of PASS_EFFECTS.slice(1)) {
      expect(effectShapes(value, 375, 144, "#201e1d"), value).toMatch(/<(rect|circle|path|line|g|defs)/);
      expect(effectBackground(value, "#201e1d"), value).toMatch(/^url\("data:image\/svg\+xml,/);
    }
  });

  it("le dessin est identique d'un affichage à l'autre (confettis, étincelles… toujours au même endroit)", () => {
    for (const { value } of PASS_EFFECTS) expect(effectShapes(value, 750, 288, "#fff")).toBe(effectShapes(value, 750, 288, "#fff"));
  });

  it("motif foncé sur un bandeau clair, clair sur un bandeau foncé", () => {
    expect(effectTone("#201e1d")).toBe("#201e1d");
    expect(effectTone("#fbf4eb")).toBe("#ffffff");
  });

  it("libellés uniques et en français", () => {
    const labels = PASS_EFFECTS.map((e) => e.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toContain("Trame BD");
  });
});
