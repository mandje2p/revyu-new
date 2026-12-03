import { Router, type Request, type Response } from "express";
import { accessOf, type FideliteAccess } from "../lib/fidelite/access.js";
import { sendMail } from "../lib/mailer.js";
import { balanceOf, buildMember, cardOf, cashbackReferral, discountReferral, memberCode, pointsReferral, type FideliteData, type Member } from "../lib/fidelite/members.js";
import { orgOfRef, readDoc, readOrCreateDoc, tooMany, updateDoc, writeDoc } from "../lib/fidelite/store.js";
import { acceptInvitation, applyScan, invitationEmail, cardView, createStaff, endStaffSession, findByCode, invitationOf, inviteStaff, listStaff, redeemStaffCode, removeStaff, renewStaffCode, ScanRefused, staffLogin, staffOfToken, type ScanAction, type StaffAccess } from "../lib/fidelite/staff.js";
import { buildPass, findPass, lastModified, notifyChanges, publicOrigin, register, rememberFingerprint, unregister, updatedSerials, walletReady } from "../lib/fidelite/wallet.js";

// API de Nina Fidélité, sous /api/fidelite. Reprend les routes du projet d'origine :
// - /data : le document du tableau de bord (session Nina, un document par compte) ;
// - /public/* : page d'inscription par QR code et téléchargement de la carte Apple Wallet ;
// - /wallet/v1/* : service web Apple Wallet (appelé par les iPhone avec le jeton de la carte).

const router = Router();

const clientIp = (req: Request) => (req.headers["x-forwarded-for"]?.toString().split(",")[0] ?? req.socket.remoteAddress ?? "local").trim();
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Session Nina obligatoire ; 402 quand l'essai est terminé (même blocage que le reste de Nina). */
async function session(req: Request, res: Response): Promise<FideliteAccess | null> {
  const access = await accessOf(req.headers.authorization?.split(" ")[1]);
  if (!access) {
    res.status(401).json({ error: "Connexion requise" });
    return null;
  }
  if (access.blocked) {
    res.status(402).json({ error: "Version d'essai expirée" });
    return null;
  }
  return access;
}

function fail(res: Response, where: string, error: unknown) {
  console.error(`❌ fidelite ${where}:`, error);
  if (!res.headersSent) res.status(500).json({ error: "Erreur serveur" });
}

// ---- Tableau de bord ----

router.get("/fidelite/data", async (req, res) => {
  try {
    const access = await session(req, res);
    if (!access) return;
    const doc = await readOrCreateDoc(access.orgId, access.owner);
    const since = Number(req.query.depuis);
    if (Number.isFinite(since) && req.query.depuis !== undefined && since === doc.rev) return res.status(204).end();
    res.json(doc);
  } catch (error) {
    fail(res, "GET data", error);
  }
});

router.put("/fidelite/data", async (req, res) => {
  try {
    const access = await session(req, res);
    if (!access) return;
    const body = (req.body ?? {}) as { baseRev?: unknown; data?: unknown };
    if (typeof body.baseRev !== "number" || !body.data || typeof body.data !== "object" || Array.isArray(body.data)) {
      return res.status(400).json({ error: "Données invalides" });
    }
    const saved = await writeDoc(access.orgId, body.data as FideliteData, body.baseRev);
    if (!saved.ok) return res.status(409).json({ rev: saved.rev, data: saved.data });
    res.json({ rev: saved.rev });
    // Cartes Apple Wallet concernées : les iPhone vont chercher la nouvelle version.
    await notifyChanges(access.orgId, saved.data).catch((error) => console.error("❌ fidelite wallet push:", error));
  } catch (error) {
    fail(res, "PUT data", error);
  }
});

// ---- Accès serveurs (QR code) ----

router.get("/fidelite/staff", async (req, res) => {
  try {
    const access = await session(req, res);
    if (!access) return;
    res.json({ staff: await listStaff(access.orgId) });
  } catch (error) {
    fail(res, "GET staff", error);
  }
});

router.post("/fidelite/staff", async (req, res) => {
  try {
    const access = await session(req, res);
    if (!access) return;
    const name = clean((req.body as { name?: unknown } | undefined)?.name, 40);
    if (!name) return res.status(400).json({ error: "Indiquez le prénom du serveur." });
    const created = await createStaff(access.orgId, name);
    if (!created) return res.status(409).json({ error: "Nombre maximum de serveurs atteint." });
    res.json(created);
  } catch (error) {
    fail(res, "POST staff", error);
  }
});

router.post("/fidelite/staff/:id/code", async (req, res) => {
  try {
    const access = await session(req, res);
    if (!access) return;
    const renewed = await renewStaffCode(access.orgId, req.params.id);
    if (!renewed) return res.status(404).json({ error: "Serveur introuvable." });
    res.json(renewed);
  } catch (error) {
    fail(res, "POST staff code", error);
  }
});

router.post("/fidelite/staff/:id/invitation", async (req, res) => {
  try {
    const access = await session(req, res);
    if (!access) return;
    // Avec une adresse : le lien part aussi par e-mail (sinon le commerçant le partage lui-même).
    const email = clean((req.body as { email?: unknown } | undefined)?.email, 120).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Adresse e-mail invalide." });
    if (email && tooMany(`staff-invite-mail:${access.orgId}`, 20, 60 * 60_000)) return res.status(429).json({ error: "Trop d’invitations envoyées. Réessayez dans une heure." });
    const invited = await inviteStaff(access.orgId, req.params.id);
    if (!invited) return res.status(404).json({ error: "Serveur introuvable." });
    if (!email) return res.json(invited);
    const staff = (await listStaff(access.orgId)).find((s) => s.id === req.params.id);
    const { data } = await readDoc(access.orgId);
    const shop = data?.businesses?.[0]?.name?.trim() || "Votre commerce";
    const link = `${publicOrigin()}/fidelite/serveur#invitation=${invited.code}`;
    try {
      await sendMail({ to: email, ...invitationEmail(shop, staff?.name ?? "", link) });
    } catch (error) {
      console.error("❌ fidelite staff invitation mail:", error);
      return res.json({ ...invited, sent: false });
    }
    res.json({ ...invited, sent: true });
  } catch (error) {
    fail(res, "POST staff invitation", error);
  }
});

router.delete("/fidelite/staff/:id", async (req, res) => {
  try {
    const access = await session(req, res);
    if (!access) return;
    if (!(await removeStaff(access.orgId, req.params.id))) return res.status(404).json({ error: "Serveur introuvable." });
    res.status(204).end();
  } catch (error) {
    fail(res, "DELETE staff", error);
  }
});

/** Téléphone d'un serveur : son jeton, jamais une session Nina ; 402 quand l'essai du compte est terminé. */
async function staffSession(req: Request, res: Response): Promise<StaffAccess | null> {
  const staff = await staffOfToken(req.headers.authorization?.split(" ")[1]);
  if (!staff) {
    res.status(401).json({ error: "Connexion requise" });
    return null;
  }
  if (staff.blocked) {
    res.status(402).json({ error: "Version d'essai expirée" });
    return null;
  }
  return staff;
}

router.post("/fidelite/serveur/connexion", async (req, res) => {
  try {
    if (tooMany(`staff-login:${clientIp(req)}`, 20, 15 * 60_000)) return res.status(429).json({ error: "Trop de tentatives. Réessayez plus tard." });
    const code = clean((req.body as { code?: unknown } | undefined)?.code, 80);
    const token = code ? await redeemStaffCode(code) : null;
    if (!token) return res.status(401).json({ error: "Ce QR code a expiré ou a déjà servi. Demandez-en un nouveau au responsable." });
    res.json({ token });
  } catch (error) {
    fail(res, "serveur connexion", error);
  }
});

const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

router.get("/fidelite/serveur/invitation", async (req, res) => {
  try {
    if (tooMany(`staff-invite:${clientIp(req)}`, 30, 15 * 60_000)) return res.status(429).json({ error: "Trop de tentatives. Réessayez plus tard." });
    const row = await invitationOf(clean(req.query.code, 80));
    if (!row) return res.status(404).json({ error: "Ce lien a expiré ou a déjà servi. Demandez-en un nouveau au responsable." });
    const { data } = await readDoc(row.org_id);
    res.json({ name: row.name, email: row.email ?? "", business: data?.businesses?.[0]?.name ?? "" });
  } catch (error) {
    fail(res, "serveur invitation", error);
  }
});

router.post("/fidelite/serveur/invitation", async (req, res) => {
  try {
    if (tooMany(`staff-invite:${clientIp(req)}`, 30, 15 * 60_000)) return res.status(429).json({ error: "Trop de tentatives. Réessayez plus tard." });
    const body = (req.body ?? {}) as { code?: unknown; email?: unknown; password?: unknown };
    const email = clean(body.email, 120).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    if (!validEmail(email)) return res.status(400).json({ error: "Adresse e-mail invalide." });
    if (password.length < 8 || password.length > 200) return res.status(400).json({ error: "Le mot de passe doit faire au moins 8 caractères." });
    const result = await acceptInvitation(clean(body.code, 80), email, password);
    if ("error" in result) return res.status(409).json(result);
    res.json(result);
  } catch (error) {
    fail(res, "serveur invitation acceptée", error);
  }
});

router.post("/fidelite/serveur/login", async (req, res) => {
  try {
    const body = (req.body ?? {}) as { email?: unknown; password?: unknown };
    const email = clean(body.email, 120).toLowerCase();
    if (tooMany(`staff-login:${clientIp(req)}`, 20, 15 * 60_000) || tooMany(`staff-login-email:${email}`, 10, 15 * 60_000)) {
      return res.status(429).json({ error: "Trop de tentatives. Réessayez plus tard." });
    }
    const token = typeof body.password === "string" && email ? await staffLogin(email, body.password) : null;
    if (!token) return res.status(401).json({ error: "E-mail ou mot de passe incorrect." });
    res.json({ token });
  } catch (error) {
    fail(res, "serveur login", error);
  }
});

router.get("/fidelite/serveur/moi", async (req, res) => {
  try {
    const staff = await staffSession(req, res);
    if (!staff) return;
    const { data } = await readDoc(staff.orgId);
    res.json({ name: staff.name, business: data?.businesses?.[0]?.name ?? "" });
  } catch (error) {
    fail(res, "serveur moi", error);
  }
});

router.post("/fidelite/serveur/deconnexion", async (req, res) => {
  try {
    const staff = await staffSession(req, res);
    if (!staff) return;
    await endStaffSession(staff.tokenHash);
    res.status(204).end();
  } catch (error) {
    fail(res, "serveur deconnexion", error);
  }
});

router.post("/fidelite/serveur/client", async (req, res) => {
  try {
    const staff = await staffSession(req, res);
    if (!staff) return;
    if (tooMany(`staff-find:${staff.id}`, 120, 60_000)) return res.status(429).json({ error: "Trop de recherches. Patientez un instant." });
    const { data } = await readDoc(staff.orgId);
    const member = data ? findByCode(data, clean((req.body as { code?: unknown } | undefined)?.code, 20)) : null;
    const card = data && member ? cardView(data, member) : null;
    if (!card) return res.status(404).json({ error: "Aucun client avec ce code." });
    res.json({ card });
  } catch (error) {
    fail(res, "serveur client", error);
  }
});

router.post("/fidelite/serveur/action", async (req, res) => {
  try {
    const staff = await staffSession(req, res);
    if (!staff) return;
    const body = (req.body ?? {}) as { memberId?: unknown; action?: ScanAction };
    if (typeof body.memberId !== "string" || !body.action || typeof body.action !== "object") return res.status(400).json({ error: "Données invalides" });
    const memberId = body.memberId;
    const action = body.action;
    let message = "";
    const saved = await updateDoc(staff.orgId, (d) => {
      const result = applyScan(d, memberId, action, staff.name);
      message = result.message;
      return result.data;
    });
    const member = saved.data?.members?.find((m) => m.id === memberId);
    // Apple d'abord : en production le serveur est mis en pause dès la réponse partie.
    await notifyChanges(staff.orgId, saved.data).catch((error) => console.error("❌ fidelite wallet push:", error));
    res.json({ message, card: saved.data && member ? cardView(saved.data, member) : null });
  } catch (error) {
    if (error instanceof ScanRefused) return res.status(409).json({ error: error.message });
    fail(res, "serveur action", error);
  }
});

// ---- Pages publiques (QR code) ----

/** Parrain d'un lien « Parrainez un ami » : un client du même programme. */
function referrerOf(data: FideliteData | null, program: { id: string }, id: string): Member | null {
  return data?.members?.find((m) => m.id === id && (m.programId ?? "p1") === program.id) ?? null;
}
const rewardOf = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(3, Math.round(n))) : 1);

router.get("/fidelite/public/programme/:passId", async (req, res) => {
  try {
    const orgId = await orgOfRef(`p:${req.params.passId}`);
    const data = orgId ? (await readDoc(orgId)).data : null;
    const program = data?.programs?.find((p) => p.passId === req.params.passId);
    if (!program) return res.status(404).json({ error: "Programme introuvable" });
    const business = data?.businesses?.find((b) => b.id === program.businessId);
    // Lien « Parrainez un ami » (?parrain=<id du client>) : prénom du parrain et tampons offerts au filleul.
    const sponsor = program.design?.referral && typeof req.query.parrain === "string" ? referrerOf(data, program, req.query.parrain) : null;
    res.setHeader("Cache-Control", "no-store");
    res.json({
      program: {
        name: program.name,
        type: program.type,
        stampsGoal: program.stampsGoal,
        description: program.description,
        hours: program.hours,
        status: program.status,
        design: program.design ?? null,
      },
      businessName: business?.name ?? null,
      appleWallet: walletReady(),
      // Cashback : `credit` en euros et taux boosté (`boost` %, `boostDays` jours) au lieu de tampons.
      referral: sponsor
        ? program.type === "Cashback"
          ? (() => {
              const ref = cashbackReferral(program.design);
              return { firstName: sponsor.name.split(" ")[0], bonus: 0, credit: ref.referee, ...(ref.boost > program.stampsGoal ? { boost: ref.boost, boostDays: ref.boostDays } : {}) };
            })()
          : program.type === "Réduction"
            ? { firstName: sponsor.name.split(" ")[0], bonus: 0, discount: discountReferral(program).referee }
          : program.type === "Points"
            ? (() => {
                const ref = pointsReferral(program.design);
                return { firstName: sponsor.name.split(" ")[0], bonus: 0, points: ref.referee, ...(ref.double ? { boostDays: ref.boostDays } : {}) };
              })()
            : { firstName: sponsor.name.split(" ")[0], bonus: rewardOf(program.design?.refereeReward) }
        : null,
    });
  } catch (error) {
    fail(res, "programme", error);
  }
});

router.post("/fidelite/public/rejoindre/:passId", async (req, res) => {
  try {
    if (tooMany(`join:${clientIp(req)}`, 20, 60 * 60_000)) {
      return res.status(429).json({ error: "Trop d’inscriptions depuis cet appareil. Réessayez plus tard." });
    }
    const passId = req.params.passId;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const firstName = clean(body.firstName, 40);
    const lastName = clean(body.lastName, 40);
    const email = clean(body.email, 120).toLowerCase();
    if (!firstName || !lastName) return res.status(400).json({ error: "Prénom et nom obligatoires." });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "E-mail invalide." });

    const orgId = await orgOfRef(`p:${passId}`);
    const data = orgId ? (await readDoc(orgId)).data : null;
    const program = data?.programs?.find((p) => p.passId === passId);
    if (!orgId || !program) return res.status(404).json({ error: "Programme introuvable." });
    if (program.status !== "Actif") return res.status(409).json({ error: "Ce programme est en pause." });

    // Même e-mail sur le même programme : on ne crée pas de doublon, et on ne donne pas le lien Wallet.
    const existing = email ? data?.members?.find((m) => m.email === email && (m.programId ?? "p1") === program.id) : undefined;
    if (existing) return res.json({ member: { firstName, name: existing.name, code: memberCode(existing) }, existing: true });

    const sponsor = program.design?.referral && typeof body.parrain === "string" ? referrerOf(data, program, body.parrain) : null;
    const member = { ...buildMember({ firstName, lastName, email, programId: program.id }), ...(sponsor ? { referredBy: sponsor.id } : {}) };
    await updateDoc(orgId, (d) => ({ ...d, members: [...((d.members as Member[]) ?? []), member] }));
    res.json({ member: { firstName, name: member.name, code: memberCode(member), id: member.id, walletToken: member.walletToken } });
  } catch (error) {
    fail(res, "rejoindre", error);
  }
});

/** Carte d'un client retrouvée depuis le QR code de sa fiche (lien avec son jeton secret). */
router.get("/fidelite/public/carte/:memberId", async (req, res) => {
  try {
    if (tooMany(`carte:${clientIp(req)}`, 30, 60 * 60_000)) {
      return res.status(429).json({ error: "Trop de tentatives depuis cet appareil. Réessayez plus tard." });
    }
    const memberId = req.params.memberId;
    const orgId = await orgOfRef(`m:${memberId}`);
    const found = orgId ? findPass((await readDoc(orgId)).data, memberId) : null;
    if (!found || !found.member.walletToken || found.member.walletToken !== req.query.t) return res.status(404).json({ error: "Carte introuvable" });
    const { member, program, events } = found;
    res.setHeader("Cache-Control", "no-store");
    res.json({
      passId: program.passId,
      member: { firstName: member.name.split(" ")[0], name: member.name, code: memberCode(member), id: member.id, walletToken: member.walletToken, stamps: cardOf(member, events, program.stampsGoal).stamps, balance: balanceOf(member.id, events) },
    });
  } catch (error) {
    fail(res, "carte", error);
  }
});

/** Téléchargement de la carte Apple Wallet d'un client (lien avec son jeton secret). */
router.get("/fidelite/public/wallet/:memberId", async (req, res) => {
  try {
    const memberId = req.params.memberId;
    const orgId = await orgOfRef(`m:${memberId}`);
    const found = orgId ? findPass((await readDoc(orgId)).data, memberId) : null;
    if (!found || !found.member.walletToken || found.member.walletToken !== req.query.t) return res.status(404).json({ error: "Carte introuvable" });
    if (!walletReady()) return res.status(503).json({ error: "Apple Wallet n'est pas encore configuré" });
    const pass = await buildPass(found, publicOrigin());
    res.setHeader("Content-Type", "application/vnd.apple.pkpass");
    res.setHeader("Content-Disposition", `attachment; filename="carte-${found.member.id}.pkpass"`);
    res.setHeader("Cache-Control", "no-store");
    res.send(pass);
  } catch (error) {
    fail(res, "wallet download", error);
  }
});

// ---- Service web Apple Wallet (https://developer.apple.com/documentation/walletpasses) ----

/** Carte d'un numéro de série, si le jeton « ApplePass … » de l'iPhone est le bon. */
async function authorizedPass(req: Request, serial: string) {
  const token = req.headers.authorization?.replace(/^ApplePass\s+/i, "");
  const orgId = await orgOfRef(`m:${serial}`);
  if (!orgId || !token) return null;
  const data = (await readDoc(orgId)).data;
  const found = findPass(data, serial);
  return found && found.member.walletToken === token ? { orgId, data, found } : null;
}

router.post("/fidelite/wallet/v1/devices/:device/registrations/:passType/:serial", async (req, res) => {
  try {
    const pass = await authorizedPass(req, req.params.serial);
    if (!pass) return res.status(401).end();
    const pushToken = clean((req.body as { pushToken?: unknown } | undefined)?.pushToken, 200);
    if (!pushToken) return res.status(400).end();
    const isNew = await register(pass.orgId, req.params.device, req.params.serial, pushToken);
    await rememberFingerprint(pass.orgId, pass.data, req.params.serial);
    res.status(isNew ? 201 : 200).end();
  } catch (error) {
    fail(res, "wallet register", error);
  }
});

router.delete("/fidelite/wallet/v1/devices/:device/registrations/:passType/:serial", async (req, res) => {
  try {
    if (!(await authorizedPass(req, req.params.serial))) return res.status(401).end();
    await unregister(req.params.device, req.params.serial);
    res.status(200).end();
  } catch (error) {
    fail(res, "wallet unregister", error);
  }
});

router.get("/fidelite/wallet/v1/devices/:device/registrations/:passType", async (req, res) => {
  try {
    const since = Number(req.query.passesUpdatedSince ?? 0) || 0;
    const { serials, lastUpdated } = await updatedSerials(req.params.device, since);
    if (!serials.length) return res.status(204).end();
    res.json({ serialNumbers: serials, lastUpdated });
  } catch (error) {
    fail(res, "wallet updated", error);
  }
});

router.get("/fidelite/wallet/v1/passes/:passType/:serial", async (req, res) => {
  try {
    const pass = await authorizedPass(req, req.params.serial);
    if (!pass) return res.status(401).end();
    const modified = (await lastModified(req.params.serial)) || Date.now();
    const since = req.headers["if-modified-since"] ? Date.parse(String(req.headers["if-modified-since"])) : NaN;
    if (Number.isFinite(since) && Math.floor(modified / 1000) <= Math.floor(since / 1000)) return res.status(304).end();
    const buffer = await buildPass(pass.found, publicOrigin());
    res.setHeader("Content-Type", "application/vnd.apple.pkpass");
    res.setHeader("Last-Modified", new Date(modified).toUTCString());
    res.send(buffer);
  } catch (error) {
    fail(res, "wallet pass", error);
  }
});

router.post("/fidelite/wallet/v1/log", (req, res) => {
  const logs = (req.body as { logs?: unknown } | undefined)?.logs;
  if (Array.isArray(logs)) console.log("📱 Apple Wallet:", logs.slice(0, 10).join(" | "));
  res.status(200).end();
});

export default router;
