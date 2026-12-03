import type { PassDesign, ProgramType } from "@/components/sites/dashboard/store";

// Pass look defaults and colour helper, shared by the preview (browser) and the
// real Apple Wallet pass built on the server.

export const DEFAULT_DESIGN: PassDesign = {
  bg: "#e8c98f",
  banner: { kind: "color", color: "#f3e2bd" },
  stampShape: "circle",
  stampIcon: "check",
  rewardIcon: "gift",
  fields: ["Membre", "Tampons"],
  expirationDays: 0,
  referral: false,
  referrerReward: 1,
  refereeReward: 1,
  poster27: false,
  actions: [],
  back: { phone: "", booking: "", website: "", google: "", facebook: "", instagram: "", linkedin: "", twitter: "", thanks: "" },
};

/** Default pass background and banner of each programme type, set when the type is picked in the wizard. */
export const TYPE_PASS_COLORS: Record<ProgramType, { bg: string; banner: string }> = {
  Tampons: { bg: "#e8c98f", banner: "#f3e2bd" },
  Cashback: { bg: "#9ec5f0", banner: "#d6e7f9" },
  Réduction: { bg: "#a8b98a", banner: "#dbe4c8" },
  Points: { bg: "#d98c7a", banner: "#f2c6b8" },
};

/** Stamp colours used when the merchant hasn't picked any. */
export const STAMP_COLORS = { shape: "#fbf4eb", stamp: "#201e1d", reward: "#201e1d" };

/**
 * How the stamps look: icon or image mode, and the colours (null = removed).
 * Same rules as the real pass (server/src/lib/fidelite/wallet.ts, stampLook).
 */
export function stampLook(d: PassDesign) {
  const pick = (v: string | null | undefined, fallback: string) => (v === null ? null : v || fallback);
  // Mode image : chaque case (tampon, récompense) prend son image, ou une icône de base si choisie.
  const image = d.stampMode === "image";
  const stampImage = image && d.stampUse !== "icon" ? d.stampImage || undefined : undefined;
  const rewardImage = image && d.rewardUse !== "icon" ? d.rewardImage || stampImage : undefined;
  return {
    image: Boolean(stampImage || rewardImage),
    shape: pick(d.shapeColor, STAMP_COLORS.shape),
    stamp: pick(d.stampColor, STAMP_COLORS.stamp),
    reward: pick(d.rewardColor, STAMP_COLORS.reward),
    stampImage,
    rewardImage,
  };
}

/** Dark or light text, whichever reads better on the pass colour. */
export function inkOn(hex: string) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#201e1d" : "#fbf4eb";
}
