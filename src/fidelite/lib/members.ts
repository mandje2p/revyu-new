import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, ProgramType } from "@/components/sites/dashboard/store";

// Member helpers shared by the dashboard (browser) and the public sign-up API (server).

export type NewMember = { firstName: string; lastName: string; email: string; programId: string };

/** Unguessable token for the member's Wallet link (works in the browser and on the server). */
export const newWalletToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

export const uid = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function buildMember({ firstName, lastName, email, programId }: NewMember, offset = 0): Member {
  const now = new Date();
  return {
    id: uid("m") + offset,
    name: `${firstName} ${lastName}`.trim(),
    email,
    initials: `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase(),
    visits: 0,
    points: 0,
    stamps: 0,
    joined: now.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
    joinedAgo: "à l’instant",
    joinedAt: now.toISOString(),
    walletToken: newWalletToken(),
    programId,
  };
}

// Short code printed on a member's card, typed at the counter on the scanner page.
export const memberCode = (m: Member) => {
  let h = 0;
  for (const c of m.id + m.email) h = (h * 31 + c.charCodeAt(0)) % 9000;
  return `${m.initials}-${1000 + h}`;
};

/** Stamps currently on a member's card: each used reward consumes a full card. */
export function cardOf(member: Member, events: ActivityEvent[], goal: number) {
  const visits = events.filter((e) => e.memberId === member.id && e.kind === "visit").length + (member.visits ?? 0);
  const used = events.filter((e) => e.memberId === member.id && e.kind === "reward").length;
  const stamps = Math.min(goal, Math.max(0, visits - used * goal));
  return { stamps, goal, full: stamps >= goal, rewards: used };
}

/** VIP customer: 2 full cards (visits ≥ 2 × goal); 20 visits for programmes without stamps. Same rule as the Wallet pass (server). */
export function isVip(member: Member, events: ActivityEvent[], program: { type: ProgramType; stampsGoal: number }) {
  const visits = events.filter((e) => e.memberId === member.id && e.kind === "visit").length + (member.visits ?? 0);
  return visits >= (program.type === "Tampons" ? 2 * program.stampsGoal : 20);
}
