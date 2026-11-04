import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, PassDesign, Program } from "@/components/sites/dashboard/store";
import { isVip, vipRule } from "@/lib/vip";

// Cashback programmes: at the counter the merchant types the purchase amount and a percentage
// (Program.stampsGoal) goes into the customer's cagnotte, which is later spent like money.
// Amounts are kept in cents. Same rules as the real pass: server/src/lib/fidelite/members.ts.

const DAY = 86_400_000;
const clamp = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;

/** « 12,50 € » */
export const euros = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} €`;

/** Reads « 12,5 » or « 12.50 » typed at the counter; null when it isn't a positive amount. */
export function parseEuros(text: string): number | null {
  const n = Number(text.replace(/\s|€/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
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

/** Cents in the member's cagnotte: purchases and referral credits, minus what was spent. */
export function balanceOf(memberId: string, events: ActivityEvent[]) {
  return events.reduce((sum, e) => {
    if (e.memberId !== memberId || !e.cashback) return sum;
    return e.kind === "reward" ? sum - e.cashback : sum + e.cashback;
  }, 0);
}

/**
 * Rate applied to a purchase made `at`: the programme's rate, or the boosted one during a referred
 * friend's first days; doubled for a VIP whose perk is « Cashback doublé ».
 */
export function cashbackRate(program: Program, member: Member, events: ActivityEvent[], at: string) {
  const base = program.stampsGoal;
  const ref = cashbackReferral(program.design);
  const since = member.joinedAt ? Date.parse(at) - Date.parse(member.joinedAt) : Infinity;
  const boosted = Boolean(program.design?.referral && member.referredBy && ref.boost > base && since < ref.boostDays * DAY);
  const vipDouble = vipRule(program).perk === "double" && isVip(member, events, program);
  const rate = (boosted ? ref.boost : base) * (vipDouble ? 2 : 1);
  return { rate, boosted, vipDouble };
}

/** End of a referred friend's boosted period, or null when there is none (any more). */
export function boostEnd(program: Program, member: Member, now = Date.now()) {
  const ref = cashbackReferral(program.design);
  if (!program.design?.referral || !member.referredBy || !member.joinedAt || ref.boost <= program.stampsGoal) return null;
  const end = Date.parse(member.joinedAt) + ref.boostDays * DAY;
  return end > now ? new Date(end) : null;
}

export const cashbackFor = (amount: number, rate: number) => Math.round((amount * rate) / 100);

/** How an event reads in a history: icon, title and, for cashback, the euros moved. */
export function eventLabel(e: ActivityEvent): { icon: string; title: string; detail?: string } {
  if (e.kind === "visit" && e.amount) return { icon: "🛍️", title: `Achat de ${euros(e.amount)}`, detail: `+${euros(e.cashback ?? 0)}` };
  if (e.kind === "bonus" && e.cashback) return { icon: "🎁", title: "Crédit parrainage", detail: `+${euros(e.cashback)}` };
  if (e.kind === "reward" && e.cashback) return { icon: "💶", title: "Cagnotte utilisée", detail: `−${euros(e.cashback)}` };
  if (e.kind === "visit") return { icon: "☕", title: "Passage" };
  if (e.kind === "bonus") return { icon: "⭐", title: "Tampon offert" };
  return { icon: "🎁", title: "Récompense utilisée" };
}
