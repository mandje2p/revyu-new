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
};
export type ActivityEvent = { id: string; memberId: string; kind: "visit" | "reward"; at: string };
export type ProgramType = "Tampons" | "Cashback" | "Réduction" | "Points";
export type PassDesign = {
  bg: string;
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
export type Business = { id: string; name: string; category: string; address: string; city: string; country: string };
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
  const visits = events.filter((e) => e.memberId === member.id && e.kind === "visit").length + (member.visits ?? 0);
  const used = events.filter((e) => e.memberId === member.id && e.kind === "reward").length;
  const stamps = Math.min(goal, Math.max(0, visits - used * goal));
  return { stamps, goal, full: stamps >= goal, rewards: used };
}

/** Client VIP : 2 cartes complètes (visites ≥ 2 × objectif) ; 20 visites pour les programmes sans tampons. */
export function isVip(member: Member, events: ActivityEvent[], program: { type: ProgramType; stampsGoal: number }) {
  const visits = events.filter((e) => e.memberId === member.id && e.kind === "visit").length + (member.visits ?? 0);
  return visits >= (program.type === "Tampons" ? 2 * program.stampsGoal : 20);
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
