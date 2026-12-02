// Événements (promotions) appliqués au comptoir : pendant un événement en cours sur la carte du client,
// « Doublé » et « Happy hour » doublent le passage (un tampon de plus, ou autant de points / cashback en plus),
// « Offert » donne son bonus une fois par client et par événement. « Autre » n'est qu'une annonce.
import type { ActivityEvent, Promo, ProgramType } from "@/components/sites/dashboard/store";

/** Événement en cours sur cette carte à cet instant (le plus récent s'il y en a plusieurs). */
export function activePromo(promos: Promo[] | undefined, programId: string, at: string) {
  const t = Date.parse(at);
  return (promos ?? [])
    .filter((p) => p.programId === programId && p.kind !== "other" && Date.parse(p.start) <= t && t < Date.parse(p.end))
    .sort((a, b) => Date.parse(b.start) - Date.parse(a.start))[0];
}

/** Bonus d'un « Offert » : tampons, points ou centimes (valeur choisie, ou valeur par défaut). */
export const giftAmount = (promo: Promo, type: ProgramType) => promo.amount ?? (type === "Points" ? 50 : type === "Cashback" ? 200 : 1);

/**
 * Événements à ajouter à un passage : `credit` = ce que le passage rapporte (points ou centimes ;
 * absent pour un tampon). Renvoie aussi le bonus (tampons, points ou centimes) pour l'écran vert.
 */
export function promoBonus(opts: {
  promo: Promo | undefined;
  type: ProgramType;
  memberId: string;
  events: ActivityEvent[];
  at: string;
  credit?: number;
  newId: () => string;
}): { events: ActivityEvent[]; bonus: number; title?: string } {
  const { promo, type, memberId, events, at, credit, newId } = opts;
  if (!promo || type === "Réduction") return { events: [], bonus: 0 };
  const label = promo.title || "Événement";
  const stamps = type === "Tampons";
  if (promo.kind === "double" || promo.kind === "happy") {
    if (stamps) return { events: [{ id: newId(), memberId, kind: "bonus", at, label, promoId: promo.id }], bonus: 1, title: label };
    if (!credit) return { events: [], bonus: 0 };
    return { events: [{ id: newId(), memberId, kind: "bonus", at, credit, label, promoId: promo.id }], bonus: credit, title: label };
  }
  // « Offert » : une seule fois par client pendant l'événement.
  if (events.some((e) => e.memberId === memberId && e.promoId === promo.id)) return { events: [], bonus: 0 };
  const amount = giftAmount(promo, type);
  if (stamps) {
    return { events: Array.from({ length: amount }, () => ({ id: newId(), memberId, kind: "bonus" as const, at, label, promoId: promo.id })), bonus: amount, title: label };
  }
  return { events: [{ id: newId(), memberId, kind: "bonus", at, credit: amount, label, promoId: promo.id }], bonus: amount, title: label };
}
