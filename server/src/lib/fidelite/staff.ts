import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { query, queryOne, type SqlWriteResult } from "../db.js";
import { isAccessBlocked } from "./access.js";
import {
  balanceOf,
  cardOf,
  cashbackReferral,
  discountReferral,
  euros,
  isVip,
  memberCode,
  pointRewardsOf,
  points,
  pointsReferral,
  uid,
  vipRule,
  vouchersOf,
  type ActivityEvent,
  type FideliteData,
  type Member,
  type Program,
} from "./members.js";

// Accès « serveur » : un QR code personnel (10 min), ou un lien d'invitation (24 h) où le serveur choisit
// son e-mail et son mot de passe, ouvre un scanner limité sur son téléphone. Le jeton de ce téléphone ne
// sert qu'aux routes /fidelite/serveur/* : ce n'est pas une session Nina, il ne donne ni le tableau de
// bord ni le document du compte.
// Les règles des scans sont celles du navigateur (lib/purchases.ts, lib/referral.ts, lib/vip.ts).

export const STAFF_CODE_TTL_MS = 10 * 60_000;
export const STAFF_INVITE_TTL_MS = 24 * 60 * 60_000;
const MAX_STAFF = 50;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const secret = () => randomBytes(32).toString("hex");

type StaffRow = { id: string; org_id: string; name: string; email: string | null; sessions: number; created_at: Date | string };

const publicStaff = (row: StaffRow) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  connected: Number(row.sessions) > 0,
  createdAt: new Date(row.created_at).toISOString(),
});

export async function listStaff(orgId: string) {
  const rows = (await query(
    `SELECT s.id, s.org_id, s.name, s.email, s.created_at, (SELECT COUNT(*) FROM fidelite_staff_sessions x WHERE x.staff_id = s.id) AS sessions
       FROM fidelite_staff s WHERE s.org_id = ? ORDER BY s.created_at`,
    [orgId],
  )) as StaffRow[];
  return rows.map(publicStaff);
}

/** Crée un serveur et son premier QR code ; null quand le compte a atteint la limite. */
export async function createStaff(orgId: string, name: string) {
  const count = (await queryOne("SELECT COUNT(*) AS n FROM fidelite_staff WHERE org_id = ?", [orgId])) as { n: number };
  if (Number(count.n) >= MAX_STAFF) return null;
  const id = uid("s");
  const code = secret();
  const expires = Date.now() + STAFF_CODE_TTL_MS;
  await query("INSERT INTO fidelite_staff (id, org_id, name, code_hash, code_expires) VALUES (?, ?, ?, ?, ?)", [id, orgId, name, sha256(code), expires]);
  return { id, name, connected: false, code, expires };
}

/** Nouveau QR code (10 min) : l'ancien ne fonctionne plus, et les téléphones déjà connectés sont déconnectés. */
export async function renewStaffCode(orgId: string, id: string) {
  const code = secret();
  const expires = Date.now() + STAFF_CODE_TTL_MS;
  const result = await query<SqlWriteResult>("UPDATE fidelite_staff SET code_hash = ?, code_expires = ? WHERE id = ? AND org_id = ?", [sha256(code), expires, id, orgId]);
  if (result.affectedRows !== 1) return null;
  await query("DELETE FROM fidelite_staff_sessions WHERE staff_id = ?", [id]);
  return { code, expires };
}

/** Lien d'invitation (24 h) : le serveur y choisit son e-mail et son mot de passe, ou en change. */
export async function inviteStaff(orgId: string, id: string) {
  const code = secret();
  const expires = Date.now() + STAFF_INVITE_TTL_MS;
  const result = await query<SqlWriteResult>("UPDATE fidelite_staff SET invite_hash = ?, invite_expires = ? WHERE id = ? AND org_id = ?", [sha256(code), expires, id, orgId]);
  return result.affectedRows === 1 ? { code, expires } : null;
}

const escHtml = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** E-mail d'invitation d'un serveur : le lien personnel qui crée son accès au scanner (valable 24 h). */
export function invitationEmail(shop: string, name: string, link: string) {
  const subject = `${shop} vous invite sur le scanner Nina`;
  const text = [
    name ? `Bonjour ${name},` : "Bonjour,",
    "",
    `${shop} vous donne accès au scanner Nina pour créditer les cartes de fidélité des clients.`,
    "",
    "Créez votre accès (e-mail et mot de passe) avec ce lien, valable 24 heures :",
    link,
    "",
    "Si vous n'attendiez pas cette invitation, ignorez simplement cet e-mail.",
  ].join("\n");
  const html = `<div style="font-family:Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;color:#201e1d">
  <p style="font-size:16px">${name ? `Bonjour ${escHtml(name)},` : "Bonjour,"}</p>
  <p style="font-size:16px"><strong>${escHtml(shop)}</strong> vous donne accès au scanner Nina pour créditer les cartes de fidélité des clients.</p>
  <p style="margin:28px 0"><a href="${escHtml(link)}" style="background:#7b1f1f;color:#fbf4eb;text-decoration:none;font-weight:600;padding:14px 22px;border-radius:14px;display:inline-block">Créer mon accès au scanner</a></p>
  <p style="font-size:13px;color:#6b6460">Ce lien est valable 24 heures. Si vous n'attendiez pas cette invitation, ignorez simplement cet e-mail.</p>
</div>`;
  return { subject, text, html };
}

export async function removeStaff(orgId: string, id: string) {
  const result = await query<SqlWriteResult>("DELETE FROM fidelite_staff WHERE id = ? AND org_id = ?", [id, orgId]);
  return result.affectedRows === 1;
}

async function openSession(staffId: string) {
  const token = secret();
  await query("INSERT INTO fidelite_staff_sessions (token_hash, staff_id) VALUES (?, ?)", [sha256(token), staffId]);
  return token;
}

/** Échange un QR code valable contre le jeton du téléphone. Une seule requête : un code ne peut servir qu'une fois. */
export async function redeemStaffCode(code: string) {
  const row = (await queryOne("SELECT id FROM fidelite_staff WHERE code_hash = ? AND code_expires > ?", [sha256(code), Date.now()])) as { id: string } | null;
  if (!row) return null;
  const result = await query<SqlWriteResult>("UPDATE fidelite_staff SET code_hash = NULL, code_expires = NULL WHERE id = ? AND code_hash = ?", [row.id, sha256(code)]);
  return result.affectedRows === 1 ? openSession(row.id) : null;
}

/** Ce que montre une invitation encore valable (sans la consommer). */
export async function invitationOf(code: string) {
  const row = (await queryOne("SELECT id, org_id, name, email FROM fidelite_staff WHERE invite_hash = ? AND invite_expires > ?", [sha256(code), Date.now()])) as {
    id: string;
    org_id: string;
    name: string;
    email: string | null;
  } | null;
  return row;
}

export type InvitationResult = { token: string } | { error: string };

/** Le serveur accepte l'invitation : e-mail et mot de passe enregistrés, invitation consommée, téléphone connecté. */
export async function acceptInvitation(code: string, email: string, password: string): Promise<InvitationResult> {
  const row = await invitationOf(code);
  if (!row) return { error: "Ce lien a expiré ou a déjà servi. Demandez-en un nouveau au responsable." };
  const taken = (await queryOne("SELECT id FROM fidelite_staff WHERE email = ? AND id <> ?", [email, row.id])) as { id: string } | null;
  if (taken) return { error: "Cette adresse e-mail est déjà utilisée par un autre accès serveur." };
  const hash = await bcrypt.hash(password, 10);
  const result = await query<SqlWriteResult>(
    "UPDATE fidelite_staff SET email = ?, password_hash = ?, invite_hash = NULL, invite_expires = NULL WHERE id = ? AND invite_hash = ?",
    [email, hash, row.id, sha256(code)],
  );
  if (result.affectedRows !== 1) return { error: "Ce lien a expiré ou a déjà servi. Demandez-en un nouveau au responsable." };
  return { token: await openSession(row.id) };
}

/** Connexion d'un serveur avec son e-mail et son mot de passe ; null quand ils ne correspondent pas. */
export async function staffLogin(email: string, password: string) {
  const row = (await queryOne("SELECT id, password_hash FROM fidelite_staff WHERE email = ?", [email])) as { id: string; password_hash: string | null } | null;
  if (!row?.password_hash || !(await bcrypt.compare(password, row.password_hash))) return null;
  return openSession(row.id);
}

export type StaffAccess = { id: string; orgId: string; name: string; blocked: boolean; tokenHash: string };

export async function staffOfToken(token: string | null | undefined): Promise<StaffAccess | null> {
  if (!token) return null;
  const tokenHash = sha256(token);
  const row = (await queryOne(
    "SELECT s.id, s.org_id, s.name FROM fidelite_staff_sessions x JOIN fidelite_staff s ON s.id = x.staff_id WHERE x.token_hash = ?",
    [tokenHash],
  )) as { id: string; org_id: string; name: string } | null;
  if (!row) return null;
  const billing = (await queryOne("SELECT subscription_status, current_period_end FROM org_billing_subscriptions WHERE org_id = ?", [row.org_id])) as Parameters<typeof isAccessBlocked>[0];
  return { id: row.id, orgId: row.org_id, name: row.name, blocked: isAccessBlocked(billing), tokenHash };
}

/** Ce téléphone se déconnecte : son jeton ne vaut plus rien, les autres téléphones du serveur restent connectés. */
export async function endStaffSession(tokenHash: string) {
  await query("DELETE FROM fidelite_staff_sessions WHERE token_hash = ?", [tokenHash]);
}

// ---- Scans ----

export type ScanAction =
  | { kind: "stamp" }
  | { kind: "reward" }
  | { kind: "purchase"; amount: number }
  | { kind: "discount"; amount: number; useVoucher?: boolean }
  | { kind: "spend"; amount: number }
  | { kind: "gift"; rewardId: string };

/** Scan refusé par les règles : le message est montré au serveur. */
export class ScanRefused extends Error {}

type Doc = FideliteData & { members: Member[]; events: ActivityEvent[]; programs: Program[] };

const asDoc = (d: FideliteData): Doc => ({ ...d, members: d.members ?? [], events: d.events ?? [], programs: d.programs ?? [] });
const programOf = (d: Doc, m: Member) => d.programs.find((p) => p.id === (m.programId ?? "p1"));
const clamp03 = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(3, Math.round(n))) : 1);
const DAY = 86_400_000;

function referralCredits(program: Program) {
  if (program.type === "Points") {
    const { referrer, referee } = pointsReferral(program.design);
    return { referrer, referee };
  }
  const { referrer, referee } = cashbackReferral(program.design);
  return { referrer: referrer * 100, referee: referee * 100 };
}

/** Premier passage d'un filleul : le bonus du parrain et du filleul, une seule fois. */
function withReferralBonus(d: Doc, memberId: string, at: string): Doc {
  const member = d.members.find((m) => m.id === memberId);
  if (!member?.referredBy || member.referralRewarded) return d;
  const program = programOf(d, member);
  if (!program?.design?.referral) return d;
  if ((member.visits ?? 0) > 0 || d.events.some((e) => e.memberId === memberId && e.kind === "visit")) return d;
  const sponsor = d.members.find((m) => m.id === member.referredBy && (m.programId ?? "p1") === program.id);
  const members = d.members.map((m) => (m.id === memberId ? { ...m, referralRewarded: true } : m));
  if (program.type === "Réduction") {
    const { referrer } = discountReferral(program);
    return { ...d, members, events: [...d.events, ...(sponsor && referrer ? [{ id: uid("e"), memberId: sponsor.id, kind: "bonus" as const, at, voucher: referrer }] : [])] };
  }
  const purchase = program.type === "Cashback" || program.type === "Points";
  const rewards = purchase ? referralCredits(program) : { referrer: clamp03(program.design.referrerReward), referee: clamp03(program.design.refereeReward) };
  const bonus = (id: string, n: number): ActivityEvent[] =>
    purchase ? (n > 0 ? [{ id: uid("e"), memberId: id, kind: "bonus", at, credit: n }] : []) : Array.from({ length: n }, () => ({ id: uid("e"), memberId: id, kind: "bonus" as const, at }));
  return { ...d, members, events: [...d.events, ...bonus(memberId, rewards.referee), ...(sponsor ? bonus(sponsor.id, rewards.referrer) : [])] };
}

/** Tampons offerts à un VIP avec ce passage ou cette récompense. */
function withVipPerk(d: Doc, memberId: string, kind: "visit" | "reward", at: string): Doc {
  const member = d.members.find((m) => m.id === memberId);
  const program = member && programOf(d, member);
  if (!member || !program || program.type !== "Tampons" || !isVip(member, d.events, program)) return d;
  const rule = vipRule(program);
  const bonus = rule.perk === "double" && kind === "visit" ? 1 : rule.perk === "bonus" && kind === "reward" ? (rule.bonusStamps ?? 1) : 0;
  return { ...d, events: [...d.events, ...Array.from({ length: bonus }, () => ({ id: uid("e"), memberId, kind: "bonus" as const, at }))] };
}

const pointsPerEuro = (program: Program) => {
  const n = program.design?.pointsPerEuro;
  return typeof n === "number" && Number.isFinite(n) ? Math.max(1, Math.min(100, Math.round(n))) : 10;
};

/** Ce que rapporte un achat : taux du programme, augmenté pour un filleul récent, doublé pour un VIP « gain doublé ». */
function earned(program: Program, member: Member, events: ActivityEvent[], at: string, amount: number) {
  const within = (days: number) => Boolean(program.design?.referral && member.referredBy && member.joinedAt && Date.parse(at) - Date.parse(member.joinedAt) < days * DAY);
  const vipDouble = vipRule(program).perk === "double" && isVip(member, events, program);
  if (program.type === "Points") {
    const ref = pointsReferral(program.design);
    const perEuro = pointsPerEuro(program) * (ref.double && within(ref.boostDays) ? 2 : 1) * (vipDouble ? 2 : 1);
    return Math.floor((amount * perEuro) / 100);
  }
  const ref = cashbackReferral(program.design);
  const rate = (ref.boost > program.stampsGoal && within(ref.boostDays) ? ref.boost : program.stampsGoal) * (vipDouble ? 2 : 1);
  return Math.round((amount * rate) / 100);
}

/** Réduction d'un achat : le meilleur taux entre programme, premier achat parrainé, VIP et bon demandé. */
export function discountFor(program: Program, member: Member, events: ActivityEvent[], useVoucher = false) {
  const base = program.stampsGoal;
  const options = [{ rate: base, reason: "" }];
  const firstReferred = program.design?.referral && member.referredBy && !member.referralRewarded && !(member.visits ?? 0) && !events.some((e) => e.memberId === member.id && e.kind === "visit");
  if (firstReferred) options.push({ rate: discountReferral(program).referee, reason: "premier achat parrainé" });
  if (isVip(member, events, program)) {
    const rule = vipRule(program);
    if (rule.perk === "double") options.push({ rate: Math.min(50, base * 2), reason: "réduction doublée VIP" });
    if (rule.perk === "discount") options.push({ rate: rule.discount ?? base, reason: "remise VIP" });
  }
  const voucher = useVoucher ? vouchersOf(member.id, events)[0] : undefined;
  if (voucher) options.push({ rate: voucher, reason: `bon de réduction −${voucher} %` });
  const best = options.reduce((a, b) => (b.rate > a.rate ? b : a));
  return { ...best, voucher };
}

const MAX_AMOUNT = 1_000_000;
const validAmount = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0 && n <= MAX_AMOUNT;

/** Applique un scan au document ; chaque événement créé porte le nom du serveur. Lance ScanRefused si les règles s'y opposent. */
export function applyScan(input: FideliteData, memberId: string, action: ScanAction, by: string, at = new Date().toISOString()): { data: FideliteData; message: string } {
  const d = asDoc(input);
  const member = d.members.find((m) => m.id === memberId);
  const program = member && programOf(d, member);
  if (!member || !program) throw new ScanRefused("Client introuvable.");
  if (program.status !== "Actif") throw new ScanRefused("Ce programme est en pause.");
  const expects: Record<ScanAction["kind"], Program["type"]> = { stamp: "Tampons", reward: "Tampons", purchase: program.type === "Points" ? "Points" : "Cashback", discount: "Réduction", spend: "Cashback", gift: "Points" };
  if (expects[action.kind] !== program.type) throw new ScanRefused("Cette action n’existe pas pour cette carte.");

  let next: Doc;
  let message: string;
  switch (action.kind) {
    case "stamp": {
      const base = withReferralBonus(d, memberId, at);
      next = withVipPerk({ ...base, events: [...base.events, { id: uid("e"), memberId, kind: "visit", at }] }, memberId, "visit", at);
      message = "Tampon ajouté";
      break;
    }
    case "reward": {
      if (!cardOf(member, d.events, program.stampsGoal).full) throw new ScanRefused("La carte n’est pas complète.");
      next = withVipPerk({ ...d, events: [...d.events, { id: uid("e"), memberId, kind: "reward", at }] }, memberId, "reward", at);
      message = "Récompense utilisée : la carte repart à zéro";
      break;
    }
    case "purchase": {
      if (!validAmount(action.amount)) throw new ScanRefused("Montant invalide.");
      const credit = earned(program, member, d.events, at, action.amount);
      const base = withReferralBonus(d, memberId, at);
      next = { ...base, events: [...base.events, { id: uid("e"), memberId, kind: "visit", at, amount: action.amount, credit }] };
      message = `Achat de ${euros(action.amount)} : +${program.type === "Points" ? points(credit) : euros(credit)}`;
      break;
    }
    case "discount": {
      if (!validAmount(action.amount)) throw new ScanRefused("Montant invalide.");
      const { rate, reason, voucher } = discountFor(program, member, d.events, action.useVoucher);
      const discount = Math.round((action.amount * rate) / 100);
      const usedVoucher = reason.startsWith("bon") ? voucher : undefined;
      const base = withReferralBonus(d, memberId, at);
      const events: ActivityEvent[] = [
        { id: uid("e"), memberId, kind: "visit", at, amount: action.amount, discount, ...(reason ? { label: `−${rate} %, ${reason}` } : {}) },
        ...(usedVoucher ? [{ id: uid("e"), memberId, kind: "reward" as const, at, voucher: usedVoucher }] : []),
      ];
      next = { ...base, events: [...base.events, ...events] };
      message = `Réduction −${rate} % : à payer ${euros(action.amount - discount)}`;
      break;
    }
    case "spend": {
      if (!validAmount(action.amount)) throw new ScanRefused("Montant invalide.");
      const available = balanceOf(memberId, d.events);
      const spent = Math.min(action.amount, available);
      if (spent <= 0) throw new ScanRefused("La cagnotte est vide.");
      next = { ...d, events: [...d.events, { id: uid("e"), memberId, kind: "reward", at, credit: spent }] };
      message = `${euros(spent)} utilisés, reste ${euros(available - spent)}`;
      break;
    }
    case "gift": {
      const gift = pointRewardsOf(program).find((r) => r.id === action.rewardId);
      if (!gift) throw new ScanRefused("Cadeau introuvable.");
      const available = balanceOf(memberId, d.events);
      if (available < gift.cost) throw new ScanRefused(`Pas assez de points : ${points(available)} sur ${points(gift.cost)}`);
      next = { ...d, events: [...d.events, { id: uid("e"), memberId, kind: "reward", at, credit: gift.cost, label: gift.name }] };
      message = `${gift.name} échangé, reste ${points(available - gift.cost)}`;
      break;
    }
  }
  const known = new Set(d.events.map((e) => e.id));
  return { data: { ...next, events: next.events.map((e) => (known.has(e.id) ? e : { ...e, by })) }, message };
}

/** Ce que le serveur voit d'un client : sa carte, jamais son e-mail. */
export function cardView(input: FideliteData, member: Member) {
  const d = asDoc(input);
  const program = programOf(d, member);
  if (!program) return null;
  const base = { id: member.id, name: member.name, code: memberCode(member), programName: program.name, type: program.type, paused: program.status !== "Actif", vip: isVip(member, d.events, program) };
  if (program.type === "Tampons") return { ...base, card: cardOf(member, d.events, program.stampsGoal) };
  if (program.type === "Réduction") {
    const { rate, reason } = discountFor(program, member, d.events);
    return { ...base, rate, reason, vouchers: vouchersOf(member.id, d.events) };
  }
  const balance = balanceOf(member.id, d.events);
  if (program.type === "Points") return { ...base, balance, balanceText: points(balance), gifts: pointRewardsOf(program).map((g) => ({ id: g.id, name: g.name, cost: g.cost, available: balance >= g.cost })) };
  return { ...base, balance, balanceText: euros(balance) };
}

export const findByCode = (data: FideliteData, code: string) => {
  const wanted = code.trim().toUpperCase();
  return (data.members ?? []).find((m) => memberCode(m).toUpperCase() === wanted) ?? null;
};
