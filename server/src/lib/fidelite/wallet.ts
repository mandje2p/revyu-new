import { createHash } from "node:crypto";
import http2 from "node:http2";
import { PKPass } from "passkit-generator";
import sharp from "sharp";
import { query, queryOne } from "../db.js";
import { PRIMARY_APP_ORIGIN } from "../mailer.js";
import { hasNearbySlots, nearbySettings, passLocations } from "./nearby.js";
import { readDoc, updateDoc } from "./store.js";
import { balanceOf, cardOf, euros, isVip, pointRewardsOf, points, vouchersOf, vipPerkText, vipRule, DEFAULT_DESIGN, inkOn, memberCode, type ActivityEvent, type Business, type BusinessGeo, type FideliteData, type Member, type PassDesign, type Program } from "./members.js";
import { FIGTREE_600_TTF_BASE64, FIGTREE_700_TTF_BASE64 } from "./figtreeFont.js";
import { NINA_HEAD_PNG_BASE64 } from "./ninaHead.js";
import { fontFrom, textPath } from "./textPath.js";
import { NINA_FIDELITE_LOGO_PNG_BASE64 } from "./ninaLogo.js";
import { STAMP_ICON_SVG } from "./stampIcons.js";
import { STAMP_SHAPE_SVG } from "./stampShapes.js";
import { effectShapes, effectTone } from "./passEffects.js";

// Vraies cartes Apple Wallet (.pkpass) de Nina Fidélité, reprises du projet d'origine
// (src/lib/server/wallet.ts). Différences pour Nina :
// - le certificat Pass Type ID vient des variables d'environnement APPLE_* (pas de fichiers) ;
// - les iPhone enregistrés sont en base (fidelite_wallet_devices / fidelite_wallet_passes), par compte ;
// - le service web Apple est servi sous /api/fidelite/wallet.

export const WALLET_BASE = "/api/fidelite/wallet";

type Certs = { wwdr: Buffer; signerCert: Buffer; signerKey: Buffer; signerKeyPassphrase?: string; passTypeIdentifier: string; teamIdentifier: string };

/** PEM collé tel quel (avec ou sans \n échappés) ou encodé en base64. */
function pem(value: string | undefined): Buffer | null {
  const raw = value?.trim();
  if (!raw) return null;
  if (raw.includes("-----BEGIN")) return Buffer.from(raw.replace(/\\n/g, "\n"));
  const decoded = Buffer.from(raw, "base64").toString("utf8");
  return decoded.includes("-----BEGIN") ? Buffer.from(decoded) : null;
}

export function loadCerts(env: Record<string, string | undefined> = process.env): Certs | null {
  const signerCert = pem(env.APPLE_PASS_CERT);
  const signerKey = pem(env.APPLE_PASS_KEY);
  const wwdr = pem(env.APPLE_WWDR_CERT);
  const passTypeIdentifier = env.APPLE_PASS_TYPE_ID?.trim();
  const teamIdentifier = env.APPLE_TEAM_ID?.trim();
  if (!signerCert || !signerKey || !wwdr || !passTypeIdentifier || !teamIdentifier) return null;
  return { wwdr, signerCert, signerKey, signerKeyPassphrase: env.APPLE_PASS_KEY_PASSPHRASE || undefined, passTypeIdentifier, teamIdentifier };
}

/** Vrai quand le certificat Apple est configuré : le bouton « Ajouter à Apple Wallet » s'affiche alors. */
export const walletReady = () => loadCerts() !== null;

/** Adresse https publique de Nina, pour le service de mise à jour des cartes. */
export const publicOrigin = () => (process.env.NINA_PUBLIC_URL || PRIMARY_APP_ORIGIN).replace(/\/+$/, "");

export type PassNotification = { id: string; title: string; message: string; rank?: number };
type StoredNotification = PassNotification & { programId?: string; target?: string; status?: string; scheduledAt?: string };

/** Dernière notification envoyée à ce client : à tous les membres de son programme ou à lui seul (les programmées attendent). */
/** Envoyée, ou programmée et son heure est passée (un événement qui commence). */
const isOut = (n: StoredNotification, now = Date.now()) => n.status === "sent" || (n.status === "scheduled" && Boolean(n.scheduledAt) && Date.parse(n.scheduledAt!) <= now);

/** Une notification programmée dont l'heure est venue : les iPhone doivent recharger leur carte. */
export function hasDueNotification(data: FideliteData | null) {
  const list = Array.isArray(data?.notifications) ? (data.notifications as StoredNotification[]) : [];
  // Messages « À proximité » selon l'heure : la carte change au début de chaque créneau.
  return list.some((n) => n.status === "scheduled" && isOut(n)) || hasNearbySlots(data?.programs);
}

export function latestNotification(data: FideliteData | null, member: Member, program: Program): PassNotification | null {
  const list = Array.isArray(data?.notifications) ? (data.notifications as StoredNotification[]) : [];
  const mine = list.filter((n) => isOut(n) && n.programId === program.id && (n.target === "all" || n.target === member.id) && (n.message || n.title));
  const found = mine[0];
  // Rang de la notification parmi celles reçues : sert à rendre le texte différent pour Wallet (voir buildPass).
  return found ? { id: found.id, title: found.title ?? "", message: found.message ?? "", rank: mine.length } : null;
}

export function findPass(data: FideliteData | null, memberId: string) {
  const member = data?.members?.find((m) => m.id === memberId);
  if (!member) return null;
  const program = data?.programs?.find((p) => p.id === (member.programId ?? "p1"));
  if (!program) return null;
  const business = data?.businesses?.find((b) => b.id === program.businessId);
  const notification = latestNotification(data, member, program);
  return { member, program, business, events: data?.events ?? [], notification } as {
    member: Member;
    program: Program;
    business?: Business;
    events: ActivityEvent[];
    notification: PassNotification | null;
  };
}
type Found = NonNullable<ReturnType<typeof findPass>>;

/** Enregistre la position trouvée pour l'adresse du commerce dans ses données. */
const rememberGeo = (orgId: string, businessId: string, geo: BusinessGeo) =>
  updateDoc(orgId, (d) => ({ ...d, businesses: d.businesses?.map((b) => (b.id === businessId ? { ...b, geo } : b)) }));

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

/** Icône Lucide (24 × 24) centrée dans une case de tampon. */
function stampIconSvg(key: string, cx: number, cy: number, size: number, color: string, opacity: number, strokeWidth: number) {
  const s = size * 0.55;
  return `<svg x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${STAMP_ICON_SVG[key] ?? STAMP_ICON_SVG.check}</svg>`;
}

const dataUrlBuffer = (url: string) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");

/** Couleur #rrggbb sûre pour le SVG (sinon la valeur par défaut). */
const safeHex = (v: string | null | undefined, fallback: string) => (v === null ? null : typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
/** Image importée sûre pour le SVG : PNG ou JPEG en data URL. */
const safeImage = (v: unknown) => (typeof v === "string" && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : undefined);

/** Aspect des tampons : mêmes règles que l'aperçu (src/fidelite/lib/pass-design.ts, stampLook). */
export function stampLook(d: PassDesign) {
  // Mode image : chaque case (tampon, récompense) prend son image, ou une icône de base si choisie.
  const image = d.stampMode === "image";
  const stampImage = image && d.stampUse !== "icon" ? safeImage(d.stampImage) : undefined;
  return {
    shape: safeHex(d.shapeColor, "#fbf4eb"),
    stamp: safeHex(d.stampColor, "#201e1d"),
    reward: safeHex(d.rewardColor, "#201e1d"),
    stampImage,
    rewardImage: image && d.rewardUse !== "icon" ? (safeImage(d.rewardImage) ?? stampImage) : undefined,
  };
}

/** Bandeau sous l'en-tête : la grille de tampons pour une carte à tampons, un gros solde sinon. */
// Client VIP : « ⭐ VIP » en haut de la carte suffit (plus d'étoile dans le coin du bandeau, en doublon).
// Les serveurs de production n'ont aucune police : un <text> SVG y sortait vide (bandeau des cartes
// à points ou cashback). Le texte du bandeau est donc dessiné en tracés, lettre par lettre, avec Figtree.
const figtreeBold = () => fontFrom("figtree-700", FIGTREE_700_TTF_BASE64);
const figtreeSemiBold = () => fontFrom("figtree-600", FIGTREE_600_TTF_BASE64);

/** `balance` : centimes dans la cagnotte d'un client Cashback, ou ses points. */
// Taille du bandeau d'une carte de fidélité (storeCard) chez Apple : 375 × 144 points. Un bandeau
// plus plat est agrandi pour remplir la hauteur et ses côtés sont coupés (le texte à gauche disparaissait).
async function stripImage(program: Program, design: PassDesign, stamps: number, balance = 0) {
  const W = 750;
  const H = 288;
  // Bandeau arrondi, en retrait des bords : la couleur de la carte se voit autour des coins (comme l'aperçu).
  const BX = 24;
  const BY = 14;
  const RADIUS = 28;
  const band = (fill: string) => `<rect x="${BX}" y="${BY}" width="${W - 2 * BX}" height="${H - 2 * BY}" rx="${RADIUS}" fill="${fill}"/>`;
  const bandColor = design.banner.kind === "color" ? design.banner.color : "#00000000";
  const bandInk = design.banner.kind === "color" ? inkOn(design.banner.color) : "#fbf4eb";
  let content = "";
  if (program.type === "Tampons") {
    const goal = Math.min(program.stampsGoal, 20);
    const perRow = goal <= 10 ? 5 : goal <= 12 ? 6 : 7;
    const rows = Math.ceil(goal / perRow);
    const gap = 16;
    const size = Math.min((W - 2 * BX - 56 - gap * (perRow - 1)) / perRow, (H - 2 * BY - 40 - gap * (rows - 1)) / rows);
    const top = (H - (rows * size + (rows - 1) * gap)) / 2;
    const look = stampLook(design);
    content = Array.from({ length: goal }, (_, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, goal - row * perRow);
      const left = (W - (inRow * size + (inRow - 1) * gap)) / 2;
      const x = left + (i % perRow) * (size + gap);
      const y = top + row * (size + gap);
      const on = i < stamps;
      // Icône de récompense retirée : la dernière case ressemble aux autres.
      const reward = i === goal - 1 && (Boolean(look.rewardImage) || look.reward !== null);
      // Forme dessinée d'un seul bloc (opacité de groupe), pour que ses parties qui se chevauchent ne foncent pas.
      const shape = look.shape
        ? `<g opacity="${on ? 1 : 0.45}"><svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 100 100" fill="${look.shape}">${STAMP_SHAPE_SVG[design.stampShape] ?? STAMP_SHAPE_SVG.circle}</svg></g>`
        : "";
      const image = reward ? look.rewardImage : look.stampImage;
      if (image) {
        const s = size * 0.62;
        return `${shape}<image x="${x + (size - s) / 2}" y="${y + (size - s) / 2}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid meet" opacity="${on || reward ? 1 : 0.35}" xlink:href="${image}" href="${image}"/>`;
      }
      const color = reward ? look.reward : look.stamp;
      const key = reward ? design.rewardIcon : design.stampIcon;
      return `${shape}${color ? stampIconSvg(key, x + size / 2, y + size / 2, size, color, on || reward ? 1 : 0.55, on ? 2.4 : 1.6) : ""}`;
    }).join("");
  } else {
    const big = program.type === "Points" ? points(balance) : program.type === "Cashback" ? euros(balance) : `−${program.stampsGoal} %`;
    const nextGift = program.type === "Points" ? (pointRewardsOf(program).find((r) => r.cost > balance) ?? null) : null;
    const small =
      program.type === "Points"
        ? nextGift
          ? `Prochain cadeau : ${nextGift.name} à ${points(nextGift.cost)}`
          : "Tous les cadeaux sont disponibles"
        : program.type === "Cashback" ? `${program.stampsGoal} % de chaque achat` : "sur chaque achat";
    const room = W - BX - 24;
    content =
      textPath(figtreeBold(), big, { x: 62, baseline: 158, size: 86, fill: bandInk, maxWidth: room - 62 }).svg +
      textPath(figtreeSemiBold(), small, { x: 64, baseline: 212, size: 30, fill: bandInk, opacity: 0.8, maxWidth: room - 64 }).svg;
  }
  // Effet de fond (bandeau en couleur seulement) : découpé aux coins arrondis du bandeau, sous les tampons.
  const fx = design.banner.kind === "color" ? effectShapes(design.effect, W, H, effectTone(bandInk)) : "";
  const effect = fx
    ? `<defs><clipPath id="band-clip">${band("#000")}</clipPath></defs><g clip-path="url(#band-clip)">${fx}</g>`
    : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}">${design.banner.kind === "color" ? band(bandColor) : ""}${effect}${content}</svg>`;
  // Dessin vectoriel rendu à chaque taille (@3x net sur les grands iPhone), photo de fond recadrée dessous.
  const render = async (scale: number) => {
    const w = Math.round((W * scale) / 2);
    const h = Math.round((H * scale) / 2);
    const drawing = await sharp(Buffer.from(svg), { density: 36 * scale }).resize(w, h).png().toBuffer();
    if (design.banner.kind !== "image") return drawing;
    // Photo recadrée au bandeau puis découpée aux coins arrondis, le dessin par-dessus.
    const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${band("#fff")}</svg>`), { density: 36 * scale }).resize(w, h).png().toBuffer();
    const bg = await sharp(dataUrlBuffer(design.banner.src)).resize(w, h, { fit: "cover" }).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    return sharp(bg).composite([{ input: drawing }]).png().toBuffer();
  };
  return { "strip@3x.png": await render(3), "strip@2x.png": await render(2), "strip.png": await render(1) };
}

async function logoImages(design: PassDesign) {
  // Sans logo du commerce : « Nina Fidélité » en en-tête, et la tête de Nina pour l'icône des notifications.
  const source = design.logo ? dataUrlBuffer(design.logo) : Buffer.from(NINA_HEAD_PNG_BASE64, "base64");
  const header = design.logo ? source : Buffer.from(NINA_FIDELITE_LOGO_PNG_BASE64, "base64");
  const logo2x = await sharp(header).resize(320, 100, { fit: "contain", position: "left", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const icon2x = await sharp(source).resize(58, 58, { fit: "contain", background: design.bg }).flatten({ background: design.bg }).png().toBuffer();
  return {
    "logo@2x.png": logo2x,
    "logo.png": await sharp(logo2x).resize(160, 50).png().toBuffer(),
    "icon@2x.png": icon2x,
    "icon.png": await sharp(icon2x).resize(29, 29).png().toBuffer(),
  };
}

const BACK_LABELS: [keyof PassDesign["back"], string][] = [
  ["phone", "Téléphone"],
  ["booking", "Réservation / commande"],
  ["website", "Site web"],
  ["google", "Fiche Google"],
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["linkedin", "LinkedIn"],
  ["twitter", "X / Twitter"],
];

/** Fabrique le .pkpass signé d'un client. `origin` doit être en https pour que Wallet récupère les mises à jour. */
/** Verso : lien « Parrainez un ami » vers la page d'inscription, avec l'id du client comme parrain. */
function referralField(origin: string, passId: string, memberId: string) {
  const url = `${origin}/fidelite/rejoindre/${encodeURIComponent(passId)}?parrain=${encodeURIComponent(memberId)}`;
  return { key: "referral", label: "Parrainez un ami", value: url, attributedValue: `<a href="${esc(url)}">Partager le lien</a>` };
}

/** `orgId` : compte du commerce, pour garder la position trouvée de son adresse (voir businessPoint). */
export async function buildPass(found: Found, origin: string, orgId?: string) {
  const certs = loadCerts();
  if (!certs) throw new Error("Certificat Apple non configuré");
  const { member, program, business, events, notification } = found;
  const design = { ...DEFAULT_DESIGN, ...program.design } as PassDesign;
  const card = cardOf(member, events, program.stampsGoal);
  const vipRuleOf = vipRule(program);
  const vip = isVip(member, events, program);
  const perk = vipPerkText(vipRuleOf, program.type);
  const ink = inkOn(design.bg);
  const shop = business?.name ?? "Mon commerce";
  const code = memberCode(member);

  const cagnotte = balanceOf(member.id, events);
  const balance =
    program.type === "Tampons"
      ? `${card.stamps}/${card.goal}`
      : program.type === "Points"
        ? points(cagnotte)
        : program.type === "Cashback"
          ? euros(cagnotte)
          : `−${program.stampsGoal} %`;
  const balanceLabel = { Tampons: "TAMPONS", Points: "POINTS", Cashback: "CAGNOTTE", Réduction: "RÉDUCTION" }[program.type];
  // Ce que l'écran verrouillé annonce à chaque gain : ce qu'il reste avant le prochain cadeau.
  // (Wallet n'affiche un message que quand la valeur d'un champ change ; celle-ci change à chaque gain.)
  const gifts = program.type === "Points" ? pointRewardsOf(program) : [];
  const nextGift = gifts.find((r) => r.cost > cagnotte);
  const readyGift = [...gifts].reverse().find((r) => r.cost <= cagnotte);
  const nextText =
    program.type === "Points"
      ? nextGift
        ? `✨ Plus que ${points(nextGift.cost - cagnotte)} avant votre ${nextGift.name} 🎁`
        : "🎉 Tous les cadeaux sont disponibles 🎁"
      : program.type === "Tampons" && !card.full
        ? `✨ Plus que ${program.stampsGoal - card.stamps} tampon${program.stampsGoal - card.stamps > 1 ? "s" : ""} avant votre cadeau 🎁`
        : null;

  // Les champs du recto, comme dans l'aperçu (designed-pass.tsx) mais avec les vraies valeurs du client.
  const visits = events.filter((e) => e.memberId === member.id && e.kind === "visit").length + (member.visits ?? 0);
  const fieldOf = (name: string) => {
    switch (name) {
      case "Membre":
        return { key: "member", label: "MEMBRE", value: member.name.split(" ")[0] || member.name };
      case "Tampons":
        // Points et tampons : le message vient de « Prochain cadeau » (au dos), pas du solde, pour n'en avoir qu'un.
        return { key: "balance", label: balanceLabel, value: balance, ...(nextText ? {} : { changeMessage: "💰 Votre carte : %@" }) };
      case "Membre n°":
        return { key: "number", label: "MEMBRE N°", value: code };
      case "Prochaine récompense":
        return {
          key: "nextReward",
          label: "PROCHAINE RÉCOMPENSE",
          value:
            program.type === "Points"
              ? nextGift ? points(nextGift.cost) : "Disponible 🎁"
              : program.type === "Tampons"
                ? card.full ? "Disponible 🎁" : `${program.stampsGoal - card.stamps} tampon${program.stampsGoal - card.stamps > 1 ? "s" : ""}`
                : "—",
        };
      case "Membre depuis":
        return { key: "since", label: "MEMBRE DEPUIS", value: member.joinedAt ? new Date(member.joinedAt).toLocaleDateString("fr-FR", { month: "short", year: "numeric" }) : "—" };
      case "Visites":
        return { key: "visits", label: "VISITES", value: String(visits) };
      case "Programme":
        return { key: "programName", label: "PROGRAMME", value: program.name || "Programme" };
      case "Expiration":
        return { key: "expiration", label: "EXPIRATION", value: design.expirationDays ? `${design.expirationDays} j` : "Aucune" };
      default:
        return null;
    }
  };
  const picked = (design as { fields?: unknown }).fields;
  const chosen = (Array.isArray(picked) && picked.length ? picked.filter((f): f is string => typeof f === "string") : ["Membre", "Tampons"]).slice(0, 3);
  type FrontField = NonNullable<ReturnType<typeof fieldOf>> & { textAlignment?: string };
  const frontFields: FrontField[] = chosen.map(fieldOf).filter((f): f is NonNullable<ReturnType<typeof fieldOf>> => f !== null);
  // Le dernier champ à droite, comme l'aperçu.
  if (frontFields.length > 1) frontFields[frontFields.length - 1].textAlignment = "PKTextAlignmentRight";

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: certs.passTypeIdentifier,
    teamIdentifier: certs.teamIdentifier,
    organizationName: shop,
    description: `Carte de fidélité ${program.name}`,
    serialNumber: member.id,
    backgroundColor: hexToRgb(design.bg),
    foregroundColor: hexToRgb(ink),
    labelColor: hexToRgb(ink),
    sharingProhibited: true,
    ...(origin.startsWith("https://") && member.walletToken ? { webServiceURL: `${origin}${WALLET_BASE}`, authenticationToken: member.walletToken } : {}),
    storeCard: {
      // Même présentation que l'aperçu du site : le commerce en haut (« ⭐ VIP » à côté pour un VIP),
      // puis les champs choisis par le commerçant dans l'assistant (Membre, Tampons, Visites…).
      headerFields: [
        ...(vip ? [{ key: "vip", label: "STATUT", value: "⭐ VIP" }] : []),
        { key: "shop", label: "COMMERCE", value: shop },
      ],
      primaryFields: [],
      secondaryFields: frontFields,
      auxiliaryFields: [],
      backFields: [
        ...(nextText ? [{ key: "next", label: "Prochain cadeau", value: nextText, changeMessage: "%@" }] : []),
        // Annonces de l'écran verrouillé (au dos pour ne pas ajouter de champ que l'aperçu n'a pas).
        // Présentes dès le départ (« Pas encore ») pour que leur arrivée soit annoncée ; message seulement quand il y a quelque chose.
        ...(program.type === "Points"
          ? [readyGift ? { key: "reward", label: "Récompense", value: readyGift.name, changeMessage: "🎁 Votre %@ vous attend ! 🎉" } : { key: "reward", label: "Récompense", value: "Pas encore" }]
          : []),
        ...(program.type === "Tampons"
          ? [card.full ? { key: "reward", label: "Récompense", value: "🎁 À récupérer", changeMessage: "🎁 Votre cadeau vous attend ! 🎉" } : { key: "reward", label: "Récompense", value: "Pas encore" }]
          : []),
        ...(program.type === "Réduction"
          ? [
              vouchersOf(member.id, events).length
                ? { key: "voucher", label: "Bon", value: `−${vouchersOf(member.id, events)[0]} % au prochain achat`, changeMessage: "🎟️ Nouveau bon : %@" }
                : { key: "voucher", label: "Bon", value: "Aucun pour l’instant" },
            ]
          : []),
        ...(vipRuleOf.enabled ? [{ key: "status", label: "Statut", value: vip ? "⭐ Client VIP" : "Membre", changeMessage: "🌟 Nouveau statut : %@" }] : []),
        // Sa valeur change à chaque nouvelle notification : Wallet affiche alors changeMessage sur l'écran verrouillé.
        // Toujours présente, même sans notification : Wallet n'annonce que le CHANGEMENT d'une ligne existante,
        // pas une ligne ajoutée — sinon la toute première notification n'apparaissait jamais.
        notification
          ? {
              key: "news",
              label: notification.title || "Message",
              // Même texte que la notification précédente (« ☕ Une pause s'impose » chaque matin) : Wallet n'y voit
              // aucun changement et n'affiche rien. Une marque invisible, différente d'un envoi à l'autre, l'évite.
              value: (notification.message || notification.title) + "\u200B".repeat(((notification.rank ?? 0) % 2) + 1),
              changeMessage: notification.title && notification.message ? `${notification.title.replace(/%/g, "%%")} : %@` : "%@",
            }
          : { key: "news", label: "Message du commerce", value: "Aucun message pour l’instant" },
        { key: "program", label: "Programme", value: program.description || program.name },
        ...(program.hours ? [{ key: "hours", label: "Horaires", value: program.hours }] : []),
        ...(business?.address ? [{ key: "address", label: "Adresse", value: business.address }] : []),
        ...BACK_LABELS.filter(([k]) => design.back?.[k]).map(([k, label]) => ({ key: k, label, value: design.back[k] })),
        ...(vipRuleOf.enabled
          ? [
              vip
                ? { key: "vipPerk", label: "Votre avantage VIP", value: perk ?? "Statut VIP ⭐" }
                : { key: "vipPerk", label: "Devenez VIP", value: `Après ${vipRuleOf.visits} visites${perk ? ` : ${perk.charAt(0).toLowerCase()}${perk.slice(1)}` : ""}` },
            ]
          : []),
        ...(design.referral && program.passId ? [referralField(origin, program.passId, member.id)] : []),
        // Points : chaque cadeau et son coût.
        ...(program.type === "Points"
          ? [{ key: "rewards", label: "Récompenses", value: pointRewardsOf(program).map((r) => `${r.name} : ${points(r.cost)}`).join("\n") }]
          : []),
        { key: "code", label: "Code carte", value: code },
        ...(design.back?.thanks ? [{ key: "thanks", label: "Merci", value: design.back.thanks }] : []),
        { key: "by", label: "Propulsé par", value: "Nina Fidélité" },
      ],
    },
    barcodes: [{ format: "PKBarcodeFormatQR", message: code, messageEncoding: "iso-8859-1", altText: code }],
    // « À proximité » : la carte apparaît sur l'écran verrouillé près du commerce.
    ...(await passLocations(program, business, new Date(), orgId && business ? (geo) => rememberGeo(orgId, business.id, geo) : undefined)),
  };

  const pass = new PKPass(
    {
      "pass.json": Buffer.from(JSON.stringify(passJson)),
      ...(await logoImages(design)),
      ...(await stripImage(program, design, card.stamps, cagnotte)),
    },
    { wwdr: certs.wwdr, signerCert: certs.signerCert, signerKey: certs.signerKey, signerKeyPassphrase: certs.signerKeyPassphrase },
  );
  return pass.getAsBuffer();
}

// ---- iPhone enregistrés et mises à jour ----

/** Un iPhone a ajouté la carte : true si c'est un nouvel enregistrement. */
export async function register(orgId: string, device: string, serial: string, pushToken: string): Promise<boolean> {
  const existing = await queryOne("SELECT 1 AS ok FROM fidelite_wallet_devices WHERE device_id = ? AND serial = ?", [device, serial]);
  await query(
    "INSERT INTO fidelite_wallet_devices (device_id, serial, org_id, push_token) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE push_token = VALUES(push_token)",
    [device, serial, orgId, pushToken],
  );
  return !existing;
}

export async function unregister(device: string, serial: string) {
  await query("DELETE FROM fidelite_wallet_devices WHERE device_id = ? AND serial = ?", [device, serial]);
}

export async function updatedSerials(device: string, since: number) {
  const rows = (await query(
    `SELECT d.serial, COALESCE(p.updated_ms, 0) AS updated_ms FROM fidelite_wallet_devices d
       LEFT JOIN fidelite_wallet_passes p ON p.serial = d.serial
      WHERE d.device_id = ? AND COALESCE(p.updated_ms, 0) > ?`,
    [device, since],
  )) as { serial: string; updated_ms: number | string }[];
  return { serials: rows.map((r) => r.serial), lastUpdated: String(Math.max(0, ...rows.map((r) => Number(r.updated_ms)))) };
}

export async function lastModified(serial: string): Promise<number> {
  const row = (await queryOne("SELECT updated_ms FROM fidelite_wallet_passes WHERE serial = ?", [serial])) as { updated_ms: number | string } | null;
  return Number(row?.updated_ms ?? 0);
}

function fingerprint(found: Found) {
  const { member, program, business, events, notification } = found;
  const card = cardOf(member, events, program.stampsGoal);
  const shown = JSON.stringify([member.name, card.stamps, card.full, isVip(member, events, program), program.name, program.type, program.stampsGoal, program.description, program.hours, program.design, business?.name, business?.address, business?.city, nearbySettings(program), notification?.id, balanceOf(member.id, events), vouchersOf(member.id, events)]);
  // Empreinte courte : le design contient les images (logo, photo du bandeau), trop longues pour la colonne.
  return createHash("sha256").update(shown).digest("hex");
}

/** Retient ce que montre une carte quand un iPhone l'enregistre, pour détecter le changement suivant. */
export async function rememberFingerprint(orgId: string, data: FideliteData | null, serial: string) {
  const found = findPass(data, serial);
  if (!found) return;
  await query(
    "INSERT INTO fidelite_wallet_passes (serial, org_id, fingerprint, updated_ms) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE fingerprint = VALUES(fingerprint)",
    [serial, orgId, fingerprint(found), Date.now()],
  );
}

/**
 * Tâche programmée (cron) : renvoie les cartes qui ont changé toutes seules avec l'heure, pour chaque compte
 * qui a des cartes dans un iPhone — message « À proximité » du nouveau créneau, notification programmée arrivée.
 */
export async function refreshAllCards() {
  if (!walletReady()) return { comptes: 0 };
  const orgs = (await query("SELECT DISTINCT org_id FROM fidelite_wallet_devices")) as { org_id: string }[];
  let count = 0;
  for (const { org_id } of orgs) {
    const doc = await readDoc(org_id);
    if (!hasDueNotification(doc.data)) continue;
    await notifyChanges(org_id, doc.data).catch((error) => console.error(`❌ fidelite cron (${org_id}):`, error));
    count++;
  }
  return { comptes: count };
}

/** Après un enregistrement : note les cartes enregistrées qui ont changé et demande aux iPhone de les recharger. */
export async function notifyChanges(orgId: string, data: FideliteData | null) {
  if (!walletReady()) return;
  const devices = (await query("SELECT device_id, serial, push_token FROM fidelite_wallet_devices WHERE org_id = ?", [orgId])) as {
    device_id: string;
    serial: string;
    push_token: string;
  }[];
  if (!devices.length) return;
  const known = new Map(
    ((await query("SELECT serial, fingerprint FROM fidelite_wallet_passes WHERE org_id = ?", [orgId])) as { serial: string; fingerprint: string }[]).map((r) => [r.serial, r.fingerprint]),
  );
  const changed = new Set<string>();
  for (const serial of new Set(devices.map((d) => d.serial))) {
    const found = findPass(data, serial);
    if (!found) continue;
    const fp = fingerprint(found);
    if (known.get(serial) === fp) continue;
    if (known.has(serial)) changed.add(serial);
    await query(
      "INSERT INTO fidelite_wallet_passes (serial, org_id, fingerprint, updated_ms) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE fingerprint = VALUES(fingerprint), updated_ms = VALUES(updated_ms)",
      [serial, orgId, fp, Date.now()],
    );
  }
  const tokens = [...new Set(devices.filter((d) => changed.has(d.serial)).map((d) => d.push_token))];
  if (tokens.length) await pushToApple(tokens);
}

// Push vide sur les serveurs d'Apple, authentifié avec le certificat du pass : Wallet redemande alors la carte.
// La réponse d'Apple est écrite dans les journaux : sans elle, un refus (certificat, jeton) passait inaperçu.
async function pushToApple(tokens: string[]) {
  const certs = loadCerts();
  if (!certs) return console.error("❌ Wallet push : certificat Apple absent");
  await new Promise<void>((resolve) => {
    const client = http2.connect("https://api.push.apple.com:443", { cert: certs.signerCert, key: certs.signerKey, passphrase: certs.signerKeyPassphrase });
    const timer = setTimeout(() => {
      console.error(`❌ Wallet push : pas de réponse d'Apple en 8 s (${tokens.length} iPhone)`);
      client.close();
      resolve();
    }, 8000);
    client.on("error", (error) => {
      console.error("❌ Wallet push : connexion à Apple impossible :", error.message);
      clearTimeout(timer);
      resolve();
    });
    let pending = tokens.length;
    for (const token of tokens) {
      const short = `${token.slice(0, 8)}…`;
      let status = 0;
      let body = "";
      const req = client.request({ ":method": "POST", ":path": `/3/device/${token}`, "apns-topic": certs.passTypeIdentifier });
      req.setEncoding("utf8");
      req.on("response", (headers) => (status = Number(headers[":status"]) || 0));
      req.on("data", (chunk: string) => (body += chunk));
      req.on("error", (error) => console.error(`❌ Wallet push ${short} :`, error.message));
      req.on("close", () => {
        if (status === 200) console.log(`📲 Wallet push ${short} : accepté par Apple`);
        else console.error(`❌ Wallet push ${short} : refusé par Apple (${status}) ${body}`);
        if (--pending === 0) {
          clearTimeout(timer);
          client.close();
          resolve();
        }
      });
      req.end("{}");
    }
  });
}
