import { randomBytes } from "crypto";

// Règles métier de Nina Fidélité, reprises de src/fidelite/lib/members.ts (côté navigateur) :
// mêmes codes carte, même calcul des tampons (une récompense consomme une carte pleine).

export type Member = {
  id: string;
  name: string;
  email: string;
  initials: string;
  visits: number;
  points: number;
  stamps: number;
  joined: string;
  joinedAgo: string;
  joinedAt?: string;
  walletToken?: string;
  programId?: string;
  /** Client qui l'a invité avec son lien « Parrainez un ami ». */
  referredBy?: string;
  referralRewarded?: boolean;
};
/**
 * "bonus" : tampons offerts (avantages VIP, parrainage) ; ils comptent sur la carte, pas comme des passages.
 * Programmes Cashback et Points : un "visit" est un achat (`amount`, en centimes) qui ajoute `credit` au solde
 * (centimes de cagnotte, ou points), un "bonus" ajoute `credit` (parrainage), un "reward" le dépense.
 */
export type ActivityEvent = {
  id: string;
  memberId: string;
  kind: "visit" | "reward" | "bonus";
  at: string;
  amount?: number;
  credit?: number;
  label?: string;
  /** Réduction : centimes retirés de cet achat. */
  discount?: number;
  /** Réduction : bon de réduction unique (%), gagné ("bonus") ou utilisé ("reward"). */
  voucher?: number;
};
/** Étape « Statut VIP » de l'assistant (même forme que dans le navigateur). */
export type VipSettings = {
  enabled: boolean;
  visits: number;
  perk: "bonus" | "double" | "discount" | "custom" | "none";
  bonusStamps?: number;
  discount?: number;
  text?: string;
};
export type ProgramType = "Tampons" | "Cashback" | "Réduction" | "Points";
export type PassDesign = {
  bg: string;
  /** Effet de fond du bandeau (clés de PASS_EFFECT_KEYS, passEffects.ts) ; inconnu ou absent = aucun. */
  effect?: string;
  logo?: string;
  banner: { kind: "color"; color: string } | { kind: "image"; src: string };
  /** Clés de STAMP_SHAPE_SVG (stampShapes.ts) ; une clé inconnue retombe sur le cercle. */
  stampShape: string;
  /** Clés de STAMP_ICON_SVG (stampIcons.ts) ; une clé inconnue retombe sur « Validé ». */
  stampIcon: string;
  rewardIcon: string;
  stampMode?: "icon" | "image";
  /** Couleurs de la forme, de l'icône du tampon et de celle de la récompense ; null = retirée. */
  shapeColor?: string | null;
  stampColor?: string | null;
  rewardColor?: string | null;
  stampImage?: string;
  rewardImage?: string;
  /** Mode image : chaque case peut garder une icône de base (« icon ») ; par défaut son image. */
  stampUse?: "image" | "icon";
  rewardUse?: "image" | "icon";
  vip?: VipSettings;
  referral?: boolean;
  referrerReward?: number;
  refereeReward?: number;
  /** Cashback : euros crédités au parrain et au filleul, et taux boosté (%) du filleul pendant refereeBoostDays jours. */
  referrerCredit?: number;
  refereeCredit?: number;
  refereeBoost?: number;
  /** Réduction : réduction du filleul (%) sur son premier achat, et bon unique (%) du parrain. */
  refereeDiscount?: number;
  referrerVoucher?: number;
  /** Points : points gagnés par euro dépensé (10 par défaut). */
  pointsPerEuro?: number;
  /** Points : cadeaux et leur coût en points. */
  pointRewards?: { id: string; name: string; cost: number }[];
  /** Points : points du parrain et du filleul, et points doublés du filleul pendant refereeBoostDays jours. */
  referrerPoints?: number;
  refereePoints?: number;
  refereeDoublePoints?: boolean;
  refereeBoostDays?: number;
  back: Record<"phone" | "booking" | "website" | "google" | "facebook" | "instagram" | "linkedin" | "twitter" | "thanks", string>;
} & Record<string, unknown>;
export type Program = {
  id: string;
  name: string;
  type: ProgramType;
  status: "Actif" | "En pause";
  passId: string;
  description: string;
  hours: string;
  stampsGoal: number;
  businessId: string;
  design?: PassDesign;
};
/** Dernière position trouvée pour l'adresse `forAddress` (gardée si le service d'adresses ne répond pas). */
export type BusinessGeo = { latitude: number; longitude: number; forAddress: string };
export type Business = { id: string; name: string; category: string; address: string; city: string; country: string; geo?: BusinessGeo };
export type FideliteData = {
  businesses?: Business[];
  programs?: Program[];
  members?: Member[];
  events?: ActivityEvent[];
  [key: string]: unknown;
};

export const newWalletToken = () => randomBytes(16).toString("hex");

export const uid = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function buildMember(input: { firstName: string; lastName: string; email: string; programId: string }): Member {
  const now = new Date();
  return {
    id: uid("m"),
    name: `${input.firstName} ${input.lastName}`.trim(),
    email: input.email,
    initials: `${input.firstName[0] ?? ""}${input.lastName[0] ?? ""}`.toUpperCase(),
    visits: 0,
    points: 0,
    stamps: 0,
    joined: now.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
    joinedAgo: "à l’instant",
    joinedAt: now.toISOString(),
    walletToken: newWalletToken(),
    programId: input.programId,
  };
}

/** Code court imprimé sur la carte, tapé au comptoir sur la page Scanner. */
export const memberCode = (m: Member) => {
  let h = 0;
  for (const c of m.id + m.email) h = (h * 31 + c.charCodeAt(0)) % 9000;
  return `${m.initials}-${1000 + h}`;
};

/** Tampons sur la carte : chaque récompense utilisée consomme une carte pleine. */
export function cardOf(member: Member, events: ActivityEvent[], goal: number) {
  const visits = events.filter((e) => e.memberId === member.id && (e.kind === "visit" || e.kind === "bonus")).length + (member.visits ?? 0);
  const used = events.filter((e) => e.memberId === member.id && e.kind === "reward").length;
  const stamps = Math.min(goal, Math.max(0, visits - used * goal));
  return { stamps, goal, full: stamps >= goal, rewards: used };
}

const PERKS = ["bonus", "double", "discount", "custom", "none"] as const;
const noStamps = (type?: ProgramType) => type === "Cashback" || type === "Points" || type === "Réduction";
const clampInt = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;

/** Règle VIP du programme ; programmes créés avant l'étape : statut après 2 cartes complètes (20 visites sans tampons), sans avantage. */
export function vipRule(p: { type: ProgramType; stampsGoal: number; design?: { vip?: VipSettings } }): VipSettings {
  const v = p.design?.vip;
  if (!v) return { enabled: true, visits: p.type === "Tampons" ? 2 * p.stampsGoal : 20, perk: "none" };
  return {
    enabled: Boolean(v.enabled),
    visits: clampInt(v.visits, 1, 500, 20),
    // Un avantage que la carte ne peut pas offrir (tampons sans tampons, remise sur une carte Points) devient le gain doublé.
    perk: !(PERKS as readonly string[]).includes(v.perk)
      ? "none"
      : (noStamps(p.type) && v.perk === "bonus") || (p.type === "Points" && v.perk === "discount")
        ? "double"
        : v.perk,
    bonusStamps: clampInt(v.bonusStamps, 1, 3, 1),
    discount: clampInt(v.discount, 1, 50, 10),
    text: typeof v.text === "string" ? v.text.slice(0, 80) : "",
  };
}

/** Client VIP selon la règle du programme (seules les vraies visites comptent). */
export function isVip(member: Member, events: ActivityEvent[], program: { type: ProgramType; stampsGoal: number; design?: { vip?: VipSettings } }) {
  const rule = vipRule(program);
  const visits = events.filter((e) => e.memberId === member.id && e.kind === "visit").length + (member.visits ?? 0);
  return rule.enabled && visits >= rule.visits;
}

/** Avantage VIP tel qu'il est montré au client (verso de la carte), ou null. */
export function vipPerkText(rule: VipSettings, type?: ProgramType): string | null {
  const n = rule.bonusStamps ?? 1;
  if (rule.perk === "bonus") return noStamps(type) ? null : `+${n} tampon${n > 1 ? "s" : ""} offert${n > 1 ? "s" : ""} sur chaque nouvelle carte`;
  if (rule.perk === "double")
    return type === "Cashback"
      ? "Votre cashback compte double"
      : type === "Points"
        ? "Vos points comptent double"
        : type === "Réduction"
          ? "Votre réduction est doublée"
          : "Vos tampons comptent double";
  if (rule.perk === "discount") return `−${rule.discount ?? 10} % sur vos achats`;
  if (rule.perk === "custom") return rule.text?.trim() || null;
  return null;
}

/** Solde d'un client Cashback (centimes) ou Points (points) : achats et parrainage, moins ce qui a été dépensé ou échangé. */
export function balanceOf(memberId: string, events: ActivityEvent[]) {
  return events.reduce((sum, e) => {
    if (e.memberId !== memberId || !e.credit) return sum;
    return e.kind === "reward" ? sum - e.credit : sum + e.credit;
  }, 0);
}

/** « 12,50 € » */
export const euros = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} €`;
/** « 1 250 pts » */
export const points = (n: number) => `${n.toLocaleString("fr-FR")} pts`;

/** Réduction : parrainage (réduction du filleul au premier achat, bon du parrain), deux fois la réduction par défaut. */
export function discountReferral(program: { stampsGoal: number; design?: Partial<PassDesign> }) {
  const fallback = Math.min(50, program.stampsGoal * 2);
  return { referee: clampInt(program.design?.refereeDiscount, 0, 50, fallback), referrer: clampInt(program.design?.referrerVoucher, 0, 50, fallback) };
}

/** Bons de réduction pas encore utilisés (%), du plus ancien au plus récent. */
export function vouchersOf(memberId: string, events: ActivityEvent[]) {
  const earned = events.filter((e) => e.memberId === memberId && e.kind === "bonus" && e.voucher).map((e) => e.voucher!);
  const used = events.filter((e) => e.memberId === memberId && e.kind === "reward" && e.voucher).length;
  return earned.slice(used);
}

/** Cadeaux d'un programme Points, du moins cher au plus cher (avant l'étape : un cadeau au palier). */
export function pointRewardsOf(program: { stampsGoal: number; design?: Partial<PassDesign> }) {
  const list = (program.design?.pointRewards ?? []).filter((r) => r && r.cost > 0).map((r) => ({ ...r, name: r.name?.trim() || "Cadeau" }));
  return (list.length ? list : [{ id: "r1", name: "Cadeau", cost: program.stampsGoal }]).sort((a, b) => a.cost - b.cost);
}

/** Parrainage d'un programme Points : points crédités (0–1000, 100 par défaut) et points doublés du filleul. */
export function pointsReferral(design?: Partial<PassDesign>) {
  return {
    referrer: clampInt(design?.referrerPoints, 0, 1000, 100),
    referee: clampInt(design?.refereePoints, 0, 1000, 100),
    double: Boolean(design?.refereeDoublePoints),
    boostDays: clampInt(design?.refereeBoostDays, 1, 365, 30),
  };
}

/** Parrainage d'un programme Cashback : euros crédités (0–50, 5 par défaut) et taux boosté du filleul (0 = aucun). */
export function cashbackReferral(design?: Partial<PassDesign>) {
  return {
    referrer: clampInt(design?.referrerCredit, 0, 50, 5),
    referee: clampInt(design?.refereeCredit, 0, 50, 5),
    boost: clampInt(design?.refereeBoost, 0, 50, 0),
    boostDays: clampInt(design?.refereeBoostDays, 1, 365, 30),
  };
}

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

/** Texte foncé ou clair, le plus lisible sur la couleur du pass. */
export function inkOn(hex: string) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#201e1d" : "#fbf4eb";
}
