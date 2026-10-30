import { randomInt } from "crypto";
import type { IncomingMessage } from "node:http";
import {
  certificatesFromEnv,
  createAppleWallet,
  createGoogleWallet,
  createLoyaltyAdmin,
  createLoyaltyService,
  createMemoryStore,
  defaultProgram,
  googleCredentialsFromEnv,
  loyaltyExpress,
  loyaltyUrls,
  redisStoreFromEnv,
  type AppleWallet,
  type LoyaltyMember,
  type LoyaltyProgram,
  type LoyaltyRole,
  type LoyaltyShop,
} from "loyalty-kit/server";
import { query, queryOne } from "./db.js";
import { businessNameOf } from "./gainDelivery.js";
import { isSmtpConfigured, PRIMARY_APP_ORIGIN, sendMail } from "./mailer.js";
import { isSuperAdminAccount } from "./superAdmin.js";
import { WALLET_ICONS_BASE64 } from "./loyaltyWalletIcons.js";
import { emailButton, emailText, escapeHtml, renderNinaEmail } from "../emails/layout.js";
import { verifyToken } from "../middleware/auth.js";

// Programme de fidélité de chaque compte Nina, avec loyalty-kit : son stockage (Redis, clés nina:<org>:…),
// son préfixe de carte, sa page d'inscription /f/<slug> et ses cartes Apple / Google Wallet
// (un seul certificat Apple, partagé avec l'appli Loyalty, et un seul émetteur Google).

export const LOYALTY_API_BASE = "/api/loyalty";
/** Cookie de session de la Fidélité : le jeton Nina, posé par POST /api/loyalty-session (les écrans du kit n'envoient que des cookies). */
export const LOYALTY_COOKIE = "nina_lk";

const SITE_URL = (process.env.LOYALTY_SITE_URL || PRIMARY_APP_ORIGIN).replace(/\/+$/, "");
const WALLET_SECRET = process.env.LOYALTY_SECRET || process.env.JWT_SECRET || "dev-secret-key-change-me";
const abs = (path: string) => `${SITE_URL}${path}`;

/** Programme de départ d'un compte : tampons sur les passages, bienvenue, anniversaire, relance des absents et parrainage. */
export function shopProgram(name: string): LoyaltyProgram {
  const p = defaultProgram(name);
  p.minOrderAmount = 0;
  p.tiers = [
    { id: "tier_1", threshold: 5, type: "percentage", value: 10, label: "-10% sur ton prochain achat" },
    { id: "tier_2", threshold: 10, type: "gift", value: 0, label: "Un cadeau offert" },
  ];
  p.welcome = { enabled: true, type: "percentage", value: 10, label: "-10% de bienvenue sur ton prochain achat" };
  p.birthday = { enabled: true, type: "gift", value: 0, label: "Un cadeau pour ton anniversaire" };
  p.premium!.tiers = [{ id: "premium_1", threshold: 5, type: "percentage", value: 15, label: "-15% sur ton prochain achat" }];
  p.premium!.reward = { enabled: true, type: "percentage", value: 15, label: "-15% pour fêter ta carte Premium" };
  p.winback = { ...p.winback!, enabled: true };
  p.referral = { ...p.referral!, enabled: true, referrerReward: { type: "percentage", value: 10, label: "-10% pour te remercier de ton parrainage" } };
  p.signup.title = "Ta carte de fidélité";
  p.signup.intro = `Cumule tes passages chez ${name} et profite de récompenses.`;
  p.signup.successText = "Ta carte est prête ! Ajoute-la à ton téléphone pour l’avoir toujours sur toi.";
  return p;
}

/** Une page par section de l'onglet Fidélité (le menu de Nina remplace les onglets du kit). */
export const LOYALTY_SECTIONS = {
  tableau: "/fidelite/tableau",
  membres: "/fidelite/membres",
  programme: "/fidelite/programme",
  carte: "/fidelite/carte",
  formulaire: "/fidelite/inscription",
} as const;
const TILL_PATH = "/fidelite/caisse";

// --- compte → programme -------------------------------------------------------------------------

export type LoyaltyAccount = { orgId: string; slug: string; cardPrefix: string; name: string };

export function slugify(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "commerce"
  );
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * Préfixes de carte proposés pour un compte, du plus parlant au plus aléatoire : toujours « N » + 3 lettres
 * (« Café de la Lune » → NCDL). Les préfixes de l'appli Loyalty font 2 ou 3 lettres : avec 4 lettres, les
 * n° de cartes Nina ne peuvent jamais croiser les siens, même avec le même certificat Apple Wallet.
 */
export function prefixCandidates(name: string): string[] {
  const words = slugify(name).split("-").filter((w) => /^[a-z]/.test(w));
  const letters = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, "");
  const initials = letters(words.map((w) => w[0]).join(""));
  const first = letters(words[0] ?? "");
  const base = (initials.length >= 3 ? initials : `${initials}${first.slice(1)}`).slice(0, 3);
  const out = new Set<string>();
  if (base.length === 3) out.add(`N${base}`);
  if (base.length >= 2) for (const l of LETTERS) out.add(`N${base.slice(0, 2)}${l}`);
  while (out.size < 60) out.add(`N${Array.from({ length: 3 }, () => LETTERS[randomInt(26)]).join("")}`);
  return [...out];
}

type ShopRow = { org_id: string; slug: string; card_prefix: string };

function isDuplicate(error: unknown): boolean {
  return (error as { code?: string })?.code === "ER_DUP_ENTRY";
}

/** Programme du compte : créé au premier passage (adresse /f/<slug> et préfixe de carte réservés une fois pour toutes). */
export async function loyaltyAccountOf(orgId: string): Promise<LoyaltyAccount> {
  const name = (await businessNameOf(orgId)) ?? "Mon commerce";
  let row = (await queryOne("SELECT org_id, slug, card_prefix FROM loyalty_shops WHERE org_id = ?", [orgId])) as ShopRow | null;
  if (!row) {
    const base = slugify(name);
    const prefixes = prefixCandidates(name);
    for (let attempt = 0; attempt < prefixes.length && !row; attempt++) {
      const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
      try {
        await query("INSERT INTO loyalty_shops (org_id, slug, card_prefix) VALUES (?, ?, ?)", [orgId, slug, prefixes[attempt]]);
      } catch (error) {
        if (!isDuplicate(error)) throw error;
      }
      // Créé par nous, ou en même temps par une autre requête du même compte.
      row = (await queryOne("SELECT org_id, slug, card_prefix FROM loyalty_shops WHERE org_id = ?", [orgId])) as ShopRow | null;
    }
    if (!row) throw new Error("Impossible de réserver l'adresse de la page de fidélité.");
  }
  return { orgId, slug: row.slug, cardPrefix: row.card_prefix, name };
}

async function accountBySlug(slug: string): Promise<LoyaltyAccount | null> {
  const row = (await queryOne("SELECT org_id, slug, card_prefix FROM loyalty_shops WHERE slug = ?", [slug.toLowerCase()])) as ShopRow | null;
  return row ? { orgId: row.org_id, slug: row.slug, cardPrefix: row.card_prefix, name: (await businessNameOf(row.org_id)) ?? "Mon commerce" } : null;
}

// --- e-mails des membres (outil d'envoi de Nina, SMTP IONOS) --------------------------------------

async function mailMember(account: LoyaltyAccount, member: LoyaltyMember, subject: string, lines: string[], cardUrl: string) {
  const [greeting, ...rest] = lines;
  if (!member.email) return;
  if (!isSmtpConfigured()) {
    console.log(`📨 [fidélité] SMTP non configuré, e-mail non envoyé à ${member.email} : ${subject}`);
    return;
  }
  const html = renderNinaEmail({
    title: subject,
    preheader: rest[0],
    eyebrow: account.name,
    heading: greeting,
    bodyHtml: `${rest.map((line) => emailText.paragraph(escapeHtml(line))).join("")}${emailButton("Voir ma carte", cardUrl)}`,
    origin: SITE_URL,
  });
  try {
    await sendMail({ to: member.email, subject, html, text: `${lines.join("\n\n")}\n\nVoir ma carte : ${cardUrl}` });
  } catch (error) {
    console.error(`❌ [fidélité] e-mail « ${subject} » à ${member.email}:`, error instanceof Error ? error.message : error);
  }
}

// --- un programme par compte --------------------------------------------------------------------

const g = globalThis as unknown as { __ninaLoyaltyMem?: Map<string, { program: LoyaltyProgram; members: LoyaltyMember[] }> };
const cache = new Map<string, LoyaltyShop>();
const walletIcons = Object.fromEntries(Object.entries(WALLET_ICONS_BASE64).map(([name, b64]) => [name, Buffer.from(b64, "base64")]));

export function shopOf(account: LoyaltyAccount): LoyaltyShop {
  const key = `${account.orgId}:${account.slug}:${account.name}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const program = shopProgram(account.name);
  const store =
    redisStoreFromEnv({ prefix: `nina:${account.orgId}`, program }) ??
    createMemoryStore(
      (g.__ninaLoyaltyMem ??= new Map()).get(account.orgId) ??
        (g.__ninaLoyaltyMem.set(account.orgId, { program, members: [] }), g.__ninaLoyaltyMem.get(account.orgId)!),
    );

  const urls = loyaltyUrls(SITE_URL, LOYALTY_API_BASE, account.slug);
  const signupPath = `/f/${account.slug}`;
  const cardPath = (m: LoyaltyMember) => `${signupPath}/carte/${m.cardNumber}?t=${m.token}`;
  const cardUrl = (m: LoyaltyMember) => abs(cardPath(m));
  const referralUrl = (m: LoyaltyMember) => abs(`${signupPath}?parrain=${m.id}`);
  const mail = (m: LoyaltyMember, subject: string, lines: string[]) => mailMember(account, m, subject, lines, cardUrl(m));

  let apple: AppleWallet | null = null;
  const getApple = () =>
    (apple ??= createAppleWallet({
      certificates: certificatesFromEnv(),
      organizationName: account.name,
      webServiceURL: urls.webServiceURL,
      authSecret: WALLET_SECRET,
      assets: { light: walletIcons },
      cardUrl,
      barcodeMessage: urls.scan,
      referralUrl,
      logoText: account.name,
      contact: account.name,
    }));

  const google = createGoogleWallet({
    credentials: googleCredentialsFromEnv(),
    classSuffix: `nina_${account.orgId.replace(/[^A-Za-z0-9]/g, "")}`,
    issuerName: account.name,
    logoUrl: abs("/wallet/google-logo.png"),
    cardUrl,
    barcodeMessage: urls.scan,
    referralUrl,
    origins: [SITE_URL],
  });
  const googleUpdate = async (m: LoyaltyMember, notify?: string) => {
    if (m.googleWallet) await google.updateMember(m, await store.getProgram(), notify);
  };

  const service = createLoyaltyService(
    store,
    {
      onMemberCreated: (m) =>
        mail(m, `Ta carte ${account.name}`, [`Bonjour ${m.firstName},`, `Bienvenue dans le programme de fidélité de ${account.name} ! Ta carte est prête : présente-la à chaque passage.`]),
      onDuplicateSignup: (m) => mail(m, `Ta carte ${account.name}`, [`Bonjour ${m.firstName},`, "Tu as déjà une carte de fidélité chez nous : la voici."]),
      onRewardIssued: (m, r) =>
        ["palier", "anniversaire", "premium"].includes(r.reason)
          ? mail(m, `Une récompense t’attend chez ${account.name}`, [`Bonjour ${m.firstName},`, `${r.label} : c’est sur ta carte, à présenter en caisse.`])
          : undefined,
      onWinback: async (m, _r, message) => {
        await mail(m, `${account.name} : ça fait longtemps !`, [`Bonjour ${m.firstName},`, message]);
        await googleUpdate(m, message);
      },
      onReferral: async (referrer, friend, r) => {
        await mail(referrer, "Merci pour ton parrainage", [`Bonjour ${referrer.firstName},`, `${friend.firstName} a fait son premier achat chez ${account.name} : ${r.label}.`]);
        await googleUpdate(referrer, referrer.notice?.text);
      },
      onCardChanged: async (m) => {
        await getApple().pushUpdate(m);
        await googleUpdate(m);
      },
      onWalletMessage: async (message) => {
        await google.notifyAll(await store.getProgram(), message.text);
      },
    },
    { cardPrefix: account.cardPrefix, codePrefix: account.cardPrefix, timeZone: "Europe/Paris" },
  );

  const admin = createLoyaltyAdmin({
    service,
    siteUrl: SITE_URL,
    paths: {
      admin: LOYALTY_SECTIONS.tableau,
      till: TILL_PATH,
      signup: signupPath,
      card: cardPath,
      tab: (tab, params = {}) => {
        const q = new URLSearchParams(params).toString();
        return `${LOYALTY_SECTIONS[tab]}${q ? `?${q}` : ""}`;
      },
    },
    store: () => ({ name: account.name, address: "" }),
    // Bannière de la carte : téléversée sur Vercel Blob quand il est branché, sinon une adresse d'image.
    ...(process.env.BLOB_READ_WRITE_TOKEN
      ? {
          async uploadImage(file: File, folder: string) {
            const { put } = await import("@vercel/blob");
            const blob = await put(`fidelite/${account.orgId}/${folder}/${Date.now()}-${file.name.replace(/[^a-z0-9.]+/gi, "-")}`, file, { access: "public" });
            return blob.url;
          },
        }
      : {}),
    wallet() {
      const c = certificatesFromEnv();
      return { configured: !!c, passTypeIdentifier: c?.passTypeIdentifier ?? null, webServiceURL: urls.webServiceURL, https: urls.webServiceURL.startsWith("https://") };
    },
  });

  const shop: LoyaltyShop = { key: account.slug, service, admin, apple: getApple, google: () => google };
  // Nom du commerce modifié : la nouvelle entrée remplace l'ancienne.
  for (const k of cache.keys()) if (k.startsWith(`${account.orgId}:`)) cache.delete(k);
  cache.set(key, shop);
  return shop;
}

// --- session : la connexion de Nina -------------------------------------------------------------

type BillingRow = { subscription_status: string | null; current_period_end: Date | string | null };

/** Même règle que le reste de Nina (essai expiré), plus les abonnements arrêtés ou impayés. */
export function isLoyaltyBlocked(row: BillingRow | null, now = Date.now()): boolean {
  const status = row?.subscription_status?.trim() ?? "";
  const end = row?.current_period_end ? new Date(row.current_period_end).getTime() : NaN;
  const trialExpired = status === "trialing" && Number.isFinite(end) && end <= now;
  return trialExpired || ["canceled", "unpaid", "incomplete_expired"].includes(status);
}

export type LoyaltyAccess = { orgId: string; role: LoyaltyRole; blocked: boolean };

/** Compte, rôle (titulaire → « owner », autres membres → « staff ») et blocage d'un jeton Nina ; null si le jeton n'est pas valide. */
export async function loyaltyAccessOf(token: string | null | undefined): Promise<LoyaltyAccess | null> {
  const user = token ? verifyToken(token) : null;
  if (!user) return null;
  const membership = (await queryOne(
    `SELECT m.org_id, m.role FROM memberships m
       LEFT JOIN profiles p ON p.id = m.user_id
      WHERE m.user_id = ?
      ORDER BY (m.org_id = p.default_org_id) DESC, (m.role = 'owner') DESC, m.created_at ASC
      LIMIT 1`,
    [user.id],
  )) as { org_id: string; role: string } | null;
  if (!membership) return null;
  const billing = (await queryOne("SELECT subscription_status, current_period_end FROM org_billing_subscriptions WHERE org_id = ?", [membership.org_id])) as BillingRow | null;
  // Comme dans l'app : un super admin (hors prise en main) n'est jamais bloqué.
  const exempt = !user.imp && (await isSuperAdminAccount(user.id, user.email));
  return { orgId: membership.org_id, role: membership.role === "owner" ? "owner" : "staff", blocked: !exempt && isLoyaltyBlocked(billing) };
}

export function readCookie(header: string | null | undefined, name: string): string | null {
  for (const part of (header ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

/** API de fidélité (back-office, inscription, carte, Wallet, cron), montée sous /api/loyalty. */
export const loyaltyApi = loyaltyExpress<IncomingMessage>({
  base: LOYALTY_API_BASE,
  siteUrl: SITE_URL,
  async session(req) {
    const access = await loyaltyAccessOf(readCookie(req.headers.get("cookie"), LOYALTY_COOKIE));
    if (!access || access.blocked) return null;
    return { shop: shopOf(await loyaltyAccountOf(access.orgId)), role: access.role };
  },
  async shop(key) {
    const account = await accountBySlug(key);
    return account ? shopOf(account) : null;
  },
  async shops() {
    const rows = (await query("SELECT org_id FROM loyalty_shops")) as { org_id: string }[];
    return Promise.all(rows.map(async (row) => shopOf(await loyaltyAccountOf(row.org_id))));
  },
});
