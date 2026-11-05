import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, Program, VipSettings } from "@/components/sites/dashboard/store";

// VIP status, set in the programme wizard (« Statut VIP » step): after a number of visits a
// customer becomes VIP and gets a perk. Same rules as the real pass: server/src/lib/fidelite/members.ts.

export const VIP_PERKS: Record<VipSettings["perk"], string> = {
  bonus: "Tampons offerts sur chaque nouvelle carte",
  double: "Tampons doublés",
  discount: "Remise permanente",
  custom: "Avantage libre",
  none: "Statut seulement",
};

const noStamps = (type?: Program["type"]) => type === "Cashback" || type === "Points" || type === "Réduction";

/** Perks a programme type can't offer: no stamps on a Cashback, Points or Réduction card, no « Remise permanente » on a Points card. */
const unavailable = (type: Program["type"] | undefined, perk: VipSettings["perk"]) => (noStamps(type) && perk === "bonus") || (type === "Points" && perk === "discount");

/** The perks offered for a programme type: no stamps on a Cashback or Points card, « Tampons doublés » doubles what it earns. */
export function vipPerks(type: Program["type"]): [VipSettings["perk"], string][] {
  const double = type === "Cashback" ? "Cashback doublé" : type === "Points" ? "Points doublés" : type === "Réduction" ? "Réduction doublée" : VIP_PERKS.double;
  return (Object.keys(VIP_PERKS) as VipSettings["perk"][])
    .filter((perk) => !unavailable(type, perk))
    .map((perk) => [perk, perk === "double" ? double : VIP_PERKS[perk]]);
}

/** Wizard defaults for a new programme: VIP after 2 full cards, +1 stamp on each new card. */
export const DEFAULT_VIP: VipSettings = { enabled: true, visits: 20, perk: "bonus", bonusStamps: 1, discount: 10, text: "" };

const clamp = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;

type ProgramLike = Pick<Program, "type" | "stampsGoal"> & { design?: { vip?: VipSettings } };

/** The programme's VIP rule; programmes made before the step: status after 2 full cards (20 visits without stamps), no perk. */
export function vipRule(p: ProgramLike): VipSettings {
  const v = p.design?.vip;
  if (!v) return { enabled: true, visits: p.type === "Tampons" ? 2 * p.stampsGoal : 20, perk: "none" };
  return {
    enabled: Boolean(v.enabled),
    visits: clamp(v.visits, 1, 500, 20),
    // A perk the card can't offer (stamps without stamps, a discount on Points) becomes double earnings.
    perk: !(v.perk in VIP_PERKS) ? "none" : unavailable(p.type, v.perk) ? "double" : v.perk,
    bonusStamps: clamp(v.bonusStamps, 1, 3, 1),
    discount: clamp(v.discount, 1, 50, 10),
    text: typeof v.text === "string" ? v.text.slice(0, 80) : "",
  };
}

const visitsOf = (member: Member, events: ActivityEvent[]) => events.filter((e) => e.memberId === member.id && e.kind === "visit").length + (member.visits ?? 0);

export function isVip(member: Member, events: ActivityEvent[], program: ProgramLike) {
  const rule = vipRule(program);
  return rule.enabled && visitsOf(member, events) >= rule.visits;
}

/** The perk as shown to customers (Wallet pass back, dashboard), or null when there is none. */
export function vipPerkText(rule: VipSettings, type?: Program["type"]): string | null {
  const n = rule.bonusStamps ?? 1;
  switch (rule.perk) {
    case "bonus":
      return noStamps(type) ? null : `+${n} tampon${n > 1 ? "s" : ""} offert${n > 1 ? "s" : ""} sur chaque nouvelle carte`;
    case "double":
      return type === "Cashback"
        ? "Votre cashback compte double"
        : type === "Points"
          ? "Vos points comptent double"
          : type === "Réduction"
            ? "Votre réduction est doublée"
            : "Vos tampons comptent double";
    case "discount":
      return `−${rule.discount ?? 10} % sur vos achats`;
    case "custom":
      return rule.text?.trim() || null;
    default:
      return null;
  }
}

type Doc = { members: Member[]; events: ActivityEvent[]; programs: Program[] };

/**
 * Bonus stamps a VIP earns with this event, applied on top of the document where the event was
 * just added: « double » adds one stamp to each visit, « bonus » starts each new card (after a
 * reward) with 1–3 stamps. Returns null when nothing is given.
 */
export function withVipPerk<D extends Doc>(d: D, memberId: string, kind: ActivityEvent["kind"], newId: () => string, at: string): { doc: D; bonus: number } | null {
  const member = d.members.find((m) => m.id === memberId);
  const program = member && d.programs.find((p) => p.id === (member.programId ?? "p1"));
  // Cashback and Points: the VIP perk doubles what the purchase earns (lib/purchases.ts), not stamps.
  if (!member || !program || noStamps(program.type) || !isVip(member, d.events, program)) return null;
  const rule = vipRule(program);
  const bonus = rule.perk === "double" && kind === "visit" ? 1 : rule.perk === "bonus" && kind === "reward" ? (rule.bonusStamps ?? 1) : 0;
  if (!bonus) return null;
  const extra: ActivityEvent[] = Array.from({ length: bonus }, () => ({ id: newId(), memberId, kind: "bonus", at }));
  return { doc: { ...d, events: [...d.events, ...extra] }, bonus };
}
