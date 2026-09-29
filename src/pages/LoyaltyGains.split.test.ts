import { describe, expect, it } from "vitest";
import { splitEvenly } from "./LoyaltyGains";

const row = (id: string, probability = 0) => ({ id, name: id, category: "Autre", probability, stockInitial: "-", stockUnlimited: true });

describe("splitEvenly (répartition automatique des gains)", () => {
  it("partage 100 % à parts égales, total exact", () => {
    expect(splitEvenly([row("a"), row("b"), row("c"), row("d")]).map((r) => r.probability)).toEqual([25, 25, 25, 25]);
    const three = splitEvenly([row("a", 20), row("b", 30), row("c", 50)]).map((r) => r.probability);
    expect(three).toEqual([33.34, 33.33, 33.33]);
    expect(Math.round(three.reduce((a, b) => a + b, 0) * 100) / 100).toBe(100);
    const seven = splitEvenly(Array.from({ length: 7 }, (_, i) => row(String(i)))).map((r) => r.probability);
    expect(Math.round(seven.reduce((a, b) => a + b, 0) * 100) / 100).toBe(100);
  });

  it("garde les autres champs et gère une liste vide", () => {
    expect(splitEvenly([])).toEqual([]);
    expect(splitEvenly([row("a")])[0]).toMatchObject({ id: "a", name: "a", probability: 100 });
  });
});
