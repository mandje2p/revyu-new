import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN, stampLook } from "./pass-design";
import { STAMP_ICONS, stampIcon } from "./stamp-icons";
import { STAMP_SHAPES, stampShape } from "./stamp-shapes";

describe("Nina Fidélité : aspect des tampons", () => {
  it("garde les couleurs par défaut et retire celles mises à null", () => {
    expect(stampLook(DEFAULT_DESIGN)).toMatchObject({ image: false, shape: "#fbf4eb", stamp: "#201e1d", reward: "#201e1d" });
    expect(stampLook({ ...DEFAULT_DESIGN, shapeColor: null, rewardColor: null, stampColor: "#7b1f1f" })).toMatchObject({ shape: null, reward: null, stamp: "#7b1f1f" });
  });

  it("passe en mode image seulement quand une image de tampon est importée", () => {
    expect(stampLook({ ...DEFAULT_DESIGN, stampMode: "image" }).image).toBe(false);
    const look = stampLook({ ...DEFAULT_DESIGN, stampMode: "image", stampImage: "data:image/png;base64,AAA" });
    expect(look).toMatchObject({ image: true, rewardImage: "data:image/png;base64,AAA" });
  });
});

describe("Nina Fidélité : icônes des tampons", () => {
  it("propose les 19 icônes de la maquette, les mêmes que la carte Wallet (server/src/lib/fidelite/stampIcons.ts)", () => {
    expect(Object.keys(STAMP_ICONS)).toEqual(["check", "coffee", "star", "heart", "gift", "pizza", "cupcake", "cookie", "cake", "shopping", "promo", "burger", "icecream", "croissant", "tea", "drink", "scissors", "flower", "crown"]);
  });

  it("retombe sur « Validé » pour une icône inconnue", () => {
    expect(stampIcon("disparue").label).toBe("Validé");
  });
});

describe("Nina Fidélité : formes des tampons", () => {
  it("garde les 3 formes d'avant et ajoute les nouvelles, toutes dans une grille 100 × 100", () => {
    const keys = Object.keys(STAMP_SHAPES);
    expect(keys.slice(0, 6)).toEqual(["circle", "rounded", "square", "star", "heart", "clover"]);
    expect(keys.length).toBeGreaterThanOrEqual(25);
    for (const { svg } of Object.values(STAMP_SHAPES)) expect(svg).toMatch(/^<(circle|rect|path|polygon|g)\b/);
  });

  it("retombe sur le cercle pour une forme inconnue", () => {
    expect(stampShape("disparue").label).toBe("Cercle");
  });
});
