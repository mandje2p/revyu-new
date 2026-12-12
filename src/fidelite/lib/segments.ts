import type { ActivityEvent, Program } from "@/components/sites/dashboard/store";
import type { Member } from "@/components/sites/dashboard/data";
import { cardOf } from "@/lib/members";
import { balanceOf, pointRewards } from "@/lib/purchases";
import { isVip } from "@/lib/vip";

/**
 * Catégories de clients pour une notification : la liste est calculée au moment où la notification
 * est créée, puis figée (un client qui devient VIP demain ne reçoit pas un ancien message aux VIP).
 */
export type SegmentKey = "vip" | "new" | "lapsed" | "nearReward" | "loyal";

export const SEGMENTS: { key: SegmentKey; emoji: string; label: string; about: string }[] = [
  { key: "vip", emoji: "⭐", label: "VIP", about: "Les clients qui ont le statut VIP" },
  { key: "new", emoji: "🆕", label: "Nouveaux", about: "Inscrits depuis moins de 30 jours" },
  { key: "lapsed", emoji: "💤", label: "À relancer", about: "Pas venus depuis 30 jours ou plus" },
  { key: "nearReward", emoji: "🎁", label: "Proches de la récompense", about: "À 1 ou 2 tampons, ou à moins de 50 points du cadeau" },
  { key: "loyal", emoji: "❤️", label: "Fidèles", about: "Venus au moins 5 fois" },
];

const DAY = 24 * 60 * 60 * 1000;
export const NEW_DAYS = 30;
export const LAPSED_DAYS = 30;
export const LOYAL_VISITS = 5;
export const NEAR_STAMPS = 2;
export const NEAR_POINTS = 50;

const time = (iso?: string) => (iso ? Date.parse(iso) : NaN);

/** Les membres du programme qui font partie de la catégorie, à l'instant `now`. */
export function segmentMembers(key: SegmentKey, program: Program, members: Member[], events: ActivityEvent[], now = new Date()): Member[] {
  const mine = members.filter((m) => (m.programId ?? "p1") === program.id);
  const visitsOf = (m: Member) => events.filter((e) => e.memberId === m.id && e.kind === "visit");
  return mine.filter((m) => {
    switch (key) {
      case "vip":
        return isVip(m, events, program);
      case "new": {
        const joined = time(m.joinedAt);
        return Number.isFinite(joined) && now.getTime() - joined < NEW_DAYS * DAY;
      }
      case "lapsed": {
        // Dernier passage, ou l'inscription s'il n'est jamais venu ; un client tout juste inscrit n'est pas « à relancer ».
        const last = Math.max(time(m.joinedAt) || 0, ...visitsOf(m).map((e) => time(e.at) || 0));
        return last > 0 && now.getTime() - last >= LAPSED_DAYS * DAY;
      }
      case "loyal":
        return visitsOf(m).length + (m.visits ?? 0) >= LOYAL_VISITS;
      case "nearReward": {
        if (program.type === "Tampons") {
          const card = cardOf(m, events, program.stampsGoal);
          const left = card.goal - card.stamps;
          return card.stamps > 0 && left >= 1 && left <= NEAR_STAMPS;
        }
        if (program.type === "Points") {
          const balance = balanceOf(m.id, events);
          const next = pointRewards(program).find((r) => r.cost > balance);
          return Boolean(next) && next!.cost - balance <= NEAR_POINTS;
        }
        return false;
      }
    }
  });
}
