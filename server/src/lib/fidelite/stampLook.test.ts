import { describe, expect, it } from "vitest";
import type { PassDesign } from "./members.js";
import { stampLook } from "./wallet.js";

const IMG = "data:image/png;base64,AAAA";
const OTHER = "data:image/png;base64,BBBB";
const base = { stampShape: "circle", stampIcon: "check", rewardIcon: "gift", stampMode: "image" } as unknown as PassDesign;

describe("Nina Fidélité : carte Wallet avec image et icône mélangées", () => {
  it("image pour les tampons, icône de base pour la récompense", () => {
    const look = stampLook({ ...base, stampImage: IMG, rewardUse: "icon" });
    expect(look.stampImage).toBe(IMG);
    expect(look.rewardImage).toBeUndefined();
  });

  it("icône pour les tampons, image pour la récompense", () => {
    const look = stampLook({ ...base, stampImage: IMG, stampUse: "icon", rewardImage: OTHER });
    expect(look.stampImage).toBeUndefined();
    expect(look.rewardImage).toBe(OTHER);
  });

  it("sans choix par case, la récompense reprend l'image du tampon (comme avant)", () => {
    const look = stampLook({ ...base, stampImage: IMG });
    expect(look.rewardImage).toBe(IMG);
  });
});
