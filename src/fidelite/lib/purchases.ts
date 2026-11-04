import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, PassDesign, PointReward, Program, ProgramType } from "@/components/sites/dashboard/store";
import { isVip, vipRule } from "@/lib/vip";

// Programmes earned on the purchase amount, typed at the counter:
// - Cashback: a percentage (Program.stampsGoal) goes into the customer's cagnotte, in cents, spent like money;
// - Points: points per euro (10 by default, set in the wizard), exchanged for a gift at the threshold (Program.stampsGoal points).
// Each event's `credit` is in the programme's unit (cents or points).
// Same rules as the real pass: server/src/lib/fidelite/members.ts.

/** Points earned per euro spent, set in the wizard (1–100, 10 by default). */
export const pointsPerEuro = (design?: Partial<PassDesign>) =>
  typeof design?.pointsPerEuro === "number" && Number.isFinite(design.pointsPerEuro) ? Math.max(1, Math.min(100, Math.round(design.pointsPerEuro))) : 10;
const DAY = 86_400_000;
const clamp = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;

export const isPurchaseProgram = (type: ProgramType) => type === "Cashback" || type === "Points";

/** « 12,50 € » */
export const euros = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} €`;
/** « 1 250 pts » */
export const points = (n: number) => `${n.toLocaleString("fr-FR")} pts`;
/** A balance in the programme's unit: « 12,50 € » or « 340 pts ». */
export const formatCredit = (type: ProgramType, n: number) => (type === "Points" ? points(n) : euros(n));
/** What the balance is called: « Cagnotte » or « Points ». */
export const balanceName = (type: ProgramType) => (type === "Points" ? "Points" : "Cagnotte");

/** Reads « 12,5 » or « 12.50 » typed at the counter; null when it isn't a positive amount. */
export function parseEuros(text: string): number | null {
  const n = Number(text.replace(/\s|€/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

/** Gifts of a Points programme, cheapest first; programmes made before the step have one gift at stampsGoal. */
export function pointRewards(program: Pick<Program, "stampsGoal" | "design">): PointReward[] {
  const list = (program.design?.pointRewards ?? []).filter((r) => r && r.cost > 0).map((r) => ({ ...r, name: r.name.trim() || "Cadeau" }));
  return (list.length ? list : [{ id: "r1", name: "Cadeau", cost: program.stampsGoal }]).sort((a, b) => a.cost - b.cost);
}

/** Cashback referral settings: euros for both (0–50, 5 by default) and the friend's boosted rate. */
export function cashbackReferral(design?: Partial<PassDesign>) {
  return {
    referrer: clamp(design?.referrerCredit, 0, 50, 5),
    referee: clamp(design?.refereeCredit, 0, 50, 5),
    /** Boosted rate in %, 0 = off. */
    boost: clamp(design?.refereeBoost, 0, 50, 0),
    boostDays: clamp(design?.refereeBoostDays, 1, 365, 30),
  };
}

/** Points referral settings: points for both (0–1000, 100 by default) and the friend's doubled points. */
export function pointsReferral(design?: Partial<PassDesign>) {
  return {
    referrer: clamp(design?.referrerPoints, 0, 1000, 100),
    referee: clamp(design?.refereePoints, 0, 1000, 100),
    double: Boolean(design?.refereeDoublePoints),
    boostDays: clamp(design?.refereeBoostDays, 1, 365, 30),
  };
}

/** Referral credits in the programme's unit: cents for Cashback, points for Points. */
export function referralCredits(program: Pick<Program, "type" | "design">) {
  if (program.type === "Points") {
    const { referrer, referee } = pointsReferral(program.design);
    return { referrer, referee };
  }
  const { referrer, referee } = cashbackReferral(program.design);
  return { referrer: referrer * 100, referee: referee * 100 };
}

/** Whether the programme gives referred friends a boost (higher rate or doubled points), and for how long. */
function boostOf(program: Program) {
  if (!program.design?.referral) return null;
  if (program.type === "Points") {
    const ref = pointsReferral(program.design);
    return ref.double ? { days: ref.boostDays } : null;
  }
  const ref = cashbackReferral(program.design);
  return ref.boost > program.stampsGoal ? { days: ref.boostDays, rate: ref.boost } : null;
}

/** End of a referred friend's boosted period, or null when there is none (any more). */
export function boostEnd(program: Program, member: Member, now = Date.now()) {
  const boost = boostOf(program);
  if (!boost || !member.referredBy || !member.joinedAt) return null;
  const end = Date.parse(member.joinedAt) + boost.days * DAY;
  return end > now ? new Date(end) : null;
}

/**
 * What a purchase made `at` earns: the programme's rate (or its points per euro), boosted during a
 * referred friend's first days, and doubled for a VIP whose perk is « Cashback / Points doublés ».
 * `earn(amount)` turns a purchase in cents into the programme's unit.
 */
export function earning(program: Program, member: Member, events: ActivityEvent[], at: string) {
  const boost = boostOf(program);
  const boosted = Boolean(boost && member.referredBy && member.joinedAt && Date.parse(at) - Date.parse(member.joinedAt) < boost.days * DAY);
  const vipDouble = vipRule(program).perk === "double" && isVip(member, events, program);
  if (program.type === "Points") {
    const perEuro = pointsPerEuro(program.design) * (boosted ? 2 : 1) * (vipDouble ? 2 : 1);
    return { earn: (amount: number) => Math.floor((amount * perEuro) / 100), label: `${perEuro} pts par €`, boosted, vipDouble };
  }
  const rate = (boosted && boost?.rate ? boost.rate : program.stampsGoal) * (vipDouble ? 2 : 1);
  return { earn: (amount: number) => Math.round((amount * rate) / 100), label: `${rate} % de chaque achat`, boosted, vipDouble };
}

/** Credit held by the member: purchases and referral credits, minus what was spent or exchanged. */
export function balanceOf(memberId: string, events: ActivityEvent[]) {
  return events.reduce((sum, e) => {
    if (e.memberId !== memberId || !e.credit) return sum;
    return e.kind === "reward" ? sum - e.credit : sum + e.credit;
  }, 0);
}

/** How an event reads in a history: icon, title and, for purchase programmes, the credit moved. */
export function eventLabel(e: ActivityEvent, type: ProgramType = "Tampons"): { icon: string; title: string; detail?: string } {
  const unit = (n: number) => formatCredit(type, n);
  if (e.kind === "visit" && e.amount) return { icon: "🛍️", title: `Achat de ${euros(e.amount)}`, detail: `+${unit(e.credit ?? 0)}` };
  if (e.kind === "bonus" && e.credit) return { icon: "🎁", title: type === "Points" ? "Points de parrainage" : "Crédit parrainage", detail: `+${unit(e.credit)}` };
  if (e.kind === "reward" && e.credit) return type === "Points" ? { icon: "🎁", title: `${e.label || "Cadeau"} échangé`, detail: `−${unit(e.credit)}` } : { icon: "💶", title: "Cagnotte utilisée", detail: `−${unit(e.credit)}` };
  if (e.kind === "visit") return { icon: "☕", title: "Passage" };
  if (e.kind === "bonus") return { icon: "⭐", title: "Tampon offert" };
  return { icon: "🎁", title: "Récompense utilisée" };
}
