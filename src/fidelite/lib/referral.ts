import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, PassDesign, Program } from "@/components/sites/dashboard/store";
import { discountReferral, isPurchaseProgram, referralCredits } from "@/lib/purchases";

// Referral programme: a customer shares their « Parrainez un ami » link; when the friend's
// first visit is recorded at the counter, both get the bonus stamps set in the programme wizard
// (for a Cashback programme: euros in their cagnotte; for a Points programme: points).

const clamp = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(3, Math.round(n))) : 1);

/** Bonus stamps for the sponsor and for the friend (0–3 each, 1 by default). */
export const referralRewards = (design?: Partial<PassDesign>) => ({ referrer: clamp(design?.referrerReward), referee: clamp(design?.refereeReward) });

type Doc = { members: Member[]; events: ActivityEvent[]; programs: Program[] };

/**
 * Called just before a visit is added for `memberId`: when it is the first visit of a referred
 * friend, returns the document with the bonus for both and the friend marked as rewarded.
 * `referee` and `referrer` are stamps, or the programme's unit (cents or points) when `purchase` is true.
 * Returns null when there is nothing to give (not referred, already rewarded, referral off…).
 */
export function withReferralBonus<D extends Doc>(
  d: D,
  memberId: string,
  newId: () => string,
  at: string,
): { doc: D; referee: number; referrer: number; referrerName?: string; purchase: boolean; discount?: boolean } | null {
  const member = d.members.find((m) => m.id === memberId);
  if (!member?.referredBy || member.referralRewarded) return null;
  const program = d.programs.find((p) => p.id === (member.programId ?? "p1"));
  if (!program?.design?.referral) return null;
  const visited = (member.visits ?? 0) > 0 || d.events.some((e) => e.memberId === memberId && e.kind === "visit");
  if (visited) return null;

  const sponsor = d.members.find((m) => m.id === member.referredBy && (m.programId ?? "p1") === program.id);
  // Réduction: the friend's better discount is applied to this purchase (lib/purchases.ts discountOn);
  // the sponsor earns a one-time voucher.
  if (program.type === "Réduction") {
    const { referee, referrer } = discountReferral(program);
    const voucher: ActivityEvent[] = sponsor && referrer ? [{ id: newId(), memberId: sponsor.id, kind: "bonus", at, voucher: referrer }] : [];
    return {
      doc: { ...d, members: d.members.map((m) => (m.id === memberId ? { ...m, referralRewarded: true } : m)), events: [...d.events, ...voucher] },
      referee,
      referrer: voucher.length ? referrer : 0,
      referrerName: sponsor?.name,
      purchase: false,
      discount: true,
    };
  }
  const purchase = isPurchaseProgram(program.type);
  const rewards = purchase ? referralCredits(program) : referralRewards(program.design);
  const referrer = sponsor ? rewards.referrer : 0;
  // Stamps: one "bonus" event per stamp. Cashback / Points: a single "bonus" event carrying the credit.
  const bonus = (id: string, n: number): ActivityEvent[] =>
    purchase
      ? n > 0
        ? [{ id: newId(), memberId: id, kind: "bonus", at, credit: n }]
        : []
      : Array.from({ length: n }, () => ({ id: newId(), memberId: id, kind: "bonus", at }));
  return {
    doc: {
      ...d,
      members: d.members.map((m) => (m.id === memberId ? { ...m, referralRewarded: true } : m)),
      events: [...d.events, ...bonus(memberId, rewards.referee), ...(sponsor ? bonus(sponsor.id, referrer) : [])],
    },
    referee: rewards.referee,
    referrer,
    referrerName: sponsor?.name,
    purchase,
  };
}
