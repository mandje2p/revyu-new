import { describe, expect, it } from "vitest";
import { FIGTREE_600_TTF_BASE64, FIGTREE_700_TTF_BASE64 } from "./figtreeFont.js";
import { fontFrom, textPath } from "./textPath.js";

describe("Nina Fidélité : texte du bandeau en tracés (sans police sur le serveur)", () => {
  const bold = fontFrom("figtree-700", FIGTREE_700_TTF_BASE64);

  it("dessine chaque lettre, accents et signes compris (pts, €, −, %, é, à)", () => {
    for (const text of ["0 pts", "12,50 €", "−10 %", "Café offert à 250 pts"]) {
      const { svg, width } = textPath(bold, text, { x: 0, baseline: 0, size: 30, fill: "#000" });
      const drawn = (svg.match(/<path /g) ?? []).length;
      expect(drawn).toBe([...text].filter((c) => c !== " ").length);
      expect(width).toBeGreaterThan(0);
    }
  });

  it("réduit un texte trop long pour tenir dans la largeur donnée", () => {
    const long = textPath(fontFrom("figtree-600", FIGTREE_600_TTF_BASE64), "Prochain cadeau : un très long nom de cadeau offert à 2 000 pts", { x: 0, baseline: 0, size: 30, fill: "#000", maxWidth: 400 });
    expect(long.width).toBeCloseTo(400, 0);
  });
});
