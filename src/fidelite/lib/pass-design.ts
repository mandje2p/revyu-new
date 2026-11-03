import type { PassDesign } from "@/components/sites/dashboard/store";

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

/** Dark or light text, whichever reads better on the pass colour. */
export function inkOn(hex: string) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#201e1d" : "#fbf4eb";
}
