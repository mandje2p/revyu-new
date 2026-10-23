import { Router, type NextFunction, type Response } from "express";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, generateImpersonationToken, type AuthRequest } from "../middleware/auth.js";
import { isSuperAdminAccount } from "../lib/superAdmin.js";
import { refreshSubscriptionFromStripe } from "./vendor/stripe/stripeBilling.js";
import { randomUUID } from "crypto";
import { isSmtpConfigured, resolveFrontendOrigin, sendMail } from "../lib/mailer.js";
import { buildReminderEmail } from "../emails/reminder.js";
import { buildInvitationEmail } from "../emails/auth.js";
import { createAuthToken } from "../lib/authTokens.js";
import { createUserAccount } from "../lib/accounts.js";
import bcrypt from "bcryptjs";

const DAY_MS = 24 * 60 * 60 * 1000;
const INVITE_TTL_MS = 7 * DAY_MS;
const MAX_TEST_DAYS = 365;

/** Durée de test valide (1 à 365 jours) ou null. */
function parseTestDays(value: unknown): number | null {
  const days = Math.round(Number(value));
  return Number.isFinite(days) && days >= 1 && days <= MAX_TEST_DAYS ? days : null;
}

/**
 * Formule « Test » : accès complet sans Stripe pendant `days` jours (statut `trialing`).
 * À l'échéance, le compte passe en « essai expiré » : l'app se bloque et invite à payer.
 */
async function applyTestPlan(orgId: string, days: number): Promise<Date> {
  const endsAt = new Date(Date.now() + days * DAY_MS);
  await query(
    `INSERT INTO org_billing_subscriptions
       (id, org_id, plan_name, subscription_status, billing_interval, cancel_at_period_end, amount_cents, currency, current_period_end, next_billing_at, created_at)
     VALUES (?, ?, 'Test', 'trialing', 'month', 0, 0, 'aed', ?, NULL, NOW())
     ON DUPLICATE KEY UPDATE plan_name = 'Test', subscription_status = 'trialing', billing_interval = 'month',
       cancel_at_period_end = 0, amount_cents = 0, current_period_end = VALUES(current_period_end), next_billing_at = NULL`,
    [randomUUID(), orgId, endsAt],
  );
  return endsAt;
}

/**
 * Espace super admin : liste de tous les comptes clients du SaaS (infos, établissement,
 * abonnement Stripe, activité) et prise en main d'un compte pour le débogage.
 */
const router = Router();

/** Réservé aux super admins, et jamais depuis une session de prise en main. */
async function requireSuperAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  const user = req.user;
  if (!user || user.imp) return res.status(403).json({ error: "Accès réservé au super admin" });
  try {
    if (!(await isSuperAdminAccount(user.id, user.email))) {
      return res.status(403).json({ error: "Accès réservé au super admin" });
    }
    next();
  } catch (error) {
    next(error);
  }
}

router.use("/admin", authMiddleware, (req, res, next) => void requireSuperAdmin(req as AuthRequest, res, next));

type AccountRow = Record<string, unknown> & { id: string; org_id: string | null };

// Une ligne par compte : son organisation principale (première adhésion), l'abonnement
// de cette organisation et quelques compteurs d'activité.
const ACCOUNTS_SQL = `
  SELECT
    u.id, u.email, u.display_name, u.created_at, u.email_verified_at, u.last_login_at,
    p.role, p.full_name, p.phone, p.phone_verified_at, p.onboarding_completed_at,
    m.org_id, o.name AS org_name, o.created_at AS org_created_at,
    b.plan_name, b.subscription_status, b.billing_interval, b.amount_cents, b.currency,
    b.current_period_end, b.next_billing_at, b.cancel_at_period_end, b.stripe_customer_id,
    b.stripe_subscription_id, b.latest_invoice_status, b.last_webhook_received_at,
    (SELECT COUNT(*) FROM games g WHERE g.org_id = m.org_id) AS games_count,
    (SELECT COUNT(*) FROM players pl WHERE pl.org_id = m.org_id) AS players_count,
    (SELECT COUNT(*) FROM spins s WHERE s.org_id = m.org_id) AS spins_count,
    (SELECT COUNT(*) FROM wins w WHERE w.org_id = m.org_id) AS wins_count,
    (SELECT COUNT(*) FROM wins w WHERE w.org_id = m.org_id AND w.redeemed_at IS NOT NULL) AS redeemed_count,
    (SELECT MAX(s.created_at) FROM spins s WHERE s.org_id = m.org_id) AS last_spin_at,
    (SELECT MAX(r.sent_at) FROM account_reminders r WHERE r.user_id = u.id) AS last_reminder_at
  FROM users u
  LEFT JOIN profiles p ON p.id = u.id
  LEFT JOIN memberships m ON m.id = (
    SELECT m2.id FROM memberships m2 WHERE m2.user_id = u.id ORDER BY m2.created_at ASC, m2.id ASC LIMIT 1
  )
  LEFT JOIN orgs o ON o.id = m.org_id
  LEFT JOIN org_billing_subscriptions b ON b.org_id = m.org_id
`;

function normalizeAccount(row: AccountRow) {
  const numbers = ["amount_cents", "games_count", "players_count", "spins_count", "wins_count", "redeemed_count"];
  const next: Record<string, unknown> = { ...row };
  for (const key of numbers) next[key] = row[key] == null ? null : Number(row[key]);
  next.cancel_at_period_end = Boolean(row.cancel_at_period_end);
  return next;
}

const STRIPE_SUBSCRIPTION_STATUSES = new Set(["trialing", "active", "past_due", "unpaid", "canceled", "incomplete", "incomplete_expired", "paused"]);

/** Resynchronise depuis Stripe les abonnements dont l'état local est incomplet (webhook manqué ou mal lu). */
async function refreshStaleSubscriptions(rows: AccountRow[]): Promise<boolean> {
  const stale = rows.filter(
    (row) =>
      row.org_id &&
      typeof row.stripe_subscription_id === "string" &&
      row.stripe_subscription_id &&
      (!STRIPE_SUBSCRIPTION_STATUSES.has(String(row.subscription_status ?? "")) || !row.current_period_end),
  );
  if (stale.length === 0) return false;
  const results = await Promise.allSettled(
    stale.map((row) => refreshSubscriptionFromStripe(row.org_id!, row.stripe_subscription_id as string)),
  );
  results.forEach((r) => r.status === "rejected" && console.error("admin: stripe refresh failed", r.reason));
  return results.some((r) => r.status === "fulfilled");
}

/** Lit la fiche établissement (clé `orgConfigs` la plus récente) d'une organisation. */
async function loadBusinessConfig(orgId: string | null) {
  if (!orgId) return null;
  const row = (await queryOne(
    "SELECT data FROM configs WHERE org_id = ? AND `key` = 'orgConfigs' ORDER BY version DESC, created_at DESC LIMIT 1",
    [orgId],
  )) as { data?: unknown } | null;
  if (!row?.data) return null;
  try {
    return typeof row.data === "string" ? JSON.parse(row.data) : row.data;
  } catch {
    return null;
  }
}

router.get("/admin/accounts", async (_req, res) => {
  try {
    let rows = (await query(`${ACCOUNTS_SQL} ORDER BY u.created_at DESC`)) as AccountRow[];
    if (await refreshStaleSubscriptions(rows)) {
      rows = (await query(`${ACCOUNTS_SQL} ORDER BY u.created_at DESC`)) as AccountRow[];
    }
    const accounts = await Promise.all(
      rows.map(async (row) => {
        const business = await loadBusinessConfig(row.org_id);
        return { ...normalizeAccount(row), business_name: business?.name ?? null };
      }),
    );
    res.json({ accounts });
  } catch (error) {
    console.error("admin/accounts", error);
    res.status(500).json({ error: "Impossible de charger les comptes" });
  }
});

router.get("/admin/accounts/:id", async (req, res) => {
  try {
    let row = (await queryOne(`${ACCOUNTS_SQL} WHERE u.id = ?`, [req.params.id])) as AccountRow | null;
    if (!row) return res.status(404).json({ error: "Compte introuvable" });
    if (await refreshStaleSubscriptions([row])) {
      row = ((await queryOne(`${ACCOUNTS_SQL} WHERE u.id = ?`, [req.params.id])) as AccountRow | null) ?? row;
    }
    const [business, games] = await Promise.all([
      loadBusinessConfig(row.org_id),
      row.org_id
        ? query("SELECT id, name, is_active, created_at FROM games WHERE org_id = ? ORDER BY created_at ASC", [row.org_id])
        : Promise.resolve([]),
    ]);
    res.json({ account: { ...normalizeAccount(row), business_name: business?.name ?? null }, business, games });
  } catch (error) {
    console.error("admin/accounts/:id", error);
    res.status(500).json({ error: "Impossible de charger le compte" });
  }
});

/** Ouvre une session de 2 h sur le compte client ; le jeton garde la trace du super admin (`imp`). */
router.post("/admin/impersonate", async (req, res) => {
  try {
    const admin = (req as AuthRequest).user!;
    const userId = typeof req.body?.userId === "string" ? req.body.userId : "";
    const target = (await queryOne("SELECT id, email FROM users WHERE id = ?", [userId])) as { id: string; email: string } | null;
    if (!target) return res.status(404).json({ error: "Compte introuvable" });
    if (target.id === admin.id) return res.status(400).json({ error: "Vous êtes déjà connecté à ce compte" });

    console.log(`[admin] ${admin.email} prend la main sur ${target.email}`);
    res.json({ token: generateImpersonationToken(target.id, target.email, admin.id), user: { id: target.id, email: target.email } });
  } catch (error) {
    console.error("admin/impersonate", error);
    res.status(500).json({ error: "Impossible de prendre la main sur ce compte" });
  }
});

const REMINDER_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** Relance un client par e-mail : fin d'inscription, ou lancement du jeu si l'onboarding est terminé. */
/**
 * Crée un compte client depuis l'admin : e-mail confirmé d'office, formule « Test » optionnelle
 * (durée en jours) et lien d'invitation pour que le client choisisse son mot de passe.
 */
router.post("/admin/accounts", async (req, res) => {
  try {
    const admin = (req as AuthRequest).user!;
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const fullName = typeof req.body?.fullName === "string" ? req.body.fullName.trim() : "";
    const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
    const sendInvite = req.body?.sendInvite !== false;
    const hasTest = req.body?.testDays != null && req.body?.testDays !== "";
    const testDays = hasTest ? parseTestDays(req.body.testDays) : null;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Adresse e-mail invalide" });
    if (hasTest && !testDays) return res.status(400).json({ error: `Durée du test invalide (1 à ${MAX_TEST_DAYS} jours)` });
    if (await queryOne("SELECT id FROM users WHERE LOWER(email) = ?", [email])) {
      return res.status(409).json({ error: "Un compte existe déjà avec cette adresse e-mail" });
    }

    // Mot de passe aléatoire jamais communiqué : le client choisit le sien via le lien d'invitation.
    const { userId } = await createUserAccount({
      email,
      passwordHash: await bcrypt.hash(randomUUID(), 10),
      name: fullName || null,
      phone: phone || null,
      emailVerified: true,
    });

    let currentPeriodEnd: string | null = null;
    if (testDays) {
      const membership = (await queryOne("SELECT org_id FROM memberships WHERE user_id = ? LIMIT 1", [userId])) as { org_id: string } | null;
      if (membership) currentPeriodEnd = (await applyTestPlan(membership.org_id, testDays)).toISOString();
    }

    const origin = resolveFrontendOrigin(req.headers);
    const inviteUrl = origin ? `${origin}/auth/reset-password?token=${await createAuthToken(userId, "reset", INVITE_TTL_MS)}` : null;
    let inviteSent = false;
    if (sendInvite && inviteUrl && isSmtpConfigured()) {
      try {
        await sendMail({ to: email, ...buildInvitationEmail(inviteUrl, { name: fullName, testDays }) });
        inviteSent = true;
      } catch (error) {
        console.error("admin/accounts invitation", error);
      }
    }

    console.log(`[admin] ${admin.email} a créé le compte ${email}${testDays ? ` (test ${testDays} j)` : ""}`);
    res.status(201).json({ ok: true, userId, currentPeriodEnd, inviteUrl, inviteSent });
  } catch (error) {
    console.error("admin/accounts create", error);
    res.status(500).json({ error: "Impossible de créer le compte" });
  }
});

router.post("/admin/accounts/:id/reminder", async (req, res) => {
  try {
    const admin = (req as AuthRequest).user!;
    const row = (await queryOne(`${ACCOUNTS_SQL} WHERE u.id = ?`, [req.params.id])) as AccountRow | null;
    if (!row) return res.status(404).json({ error: "Compte introuvable" });
    if (Number(row.spins_count ?? 0) > 0) return res.status(400).json({ error: "Ce client est déjà actif." });
    if (!isSmtpConfigured()) return res.status(500).json({ error: "L'envoi d'e-mails n'est pas configuré." });

    const last = row.last_reminder_at ? new Date(String(row.last_reminder_at)).getTime() : 0;
    if (Date.now() - last < REMINDER_COOLDOWN_MS) {
      return res.status(429).json({ error: "Ce client a déjà été relancé il y a moins de 24 h." });
    }

    const subscribed = ["active", "trialing", "past_due", "unpaid"].includes(String(row.subscription_status ?? ""));
    const kind = !row.onboarding_completed_at ? "onboarding" : !subscribed ? "payment" : "launch";
    const origin = resolveFrontendOrigin(req.headers);
    const business = await loadBusinessConfig(row.org_id);
    const email = buildReminderEmail({
      kind,
      // display_name vaut le début de l'e-mail par défaut : seul le vrai nom est utilisé.
      name: (row.full_name as string | null) || null,
      businessName: business?.name ?? null,
      url: `${origin ?? ""}${kind === "onboarding" ? "/onboarding" : kind === "payment" ? "/settings?abonnement=1" : "/loyalty/preview"}`,
      origin,
    });
    await sendMail({ to: String(row.email), subject: email.subject, html: email.html, text: email.text });
    await query("INSERT INTO account_reminders (id, user_id, kind, sent_by) VALUES (?, ?, ?, ?)", [randomUUID(), row.id, kind, admin.email]);
    console.log(`[admin] ${admin.email} a relancé ${row.email} (${kind})`);
    res.json({ ok: true, kind, sentAt: new Date().toISOString() });
  } catch (error) {
    console.error("admin/accounts/:id/reminder", error);
    res.status(500).json({ error: "Impossible d'envoyer la relance" });
  }
});

/** Edite l'abonnement d'un client (plan, statut, montant). */
router.post("/admin/accounts/:id/subscription", async (req, res) => {
  try {
    const admin = (req as AuthRequest).user!;
    const userId = req.params.id;
    const { planName, subscriptionStatus, amountCents, billingInterval } = req.body;

    // Valider les inputs
    if (!["Essai", "Starter", "Pro", "Test"].includes(planName)) {
      return res.status(400).json({ error: "Plan invalide" });
    }
    const testDays = planName === "Test" ? parseTestDays(req.body.testDays) : null;
    if (planName === "Test" && !testDays) {
      return res.status(400).json({ error: `Durée du test invalide (1 à ${MAX_TEST_DAYS} jours)` });
    }
    if (planName !== "Test" && !["trialing", "active", "inactive", "canceled"].includes(subscriptionStatus)) {
      return res.status(400).json({ error: "Statut invalide" });
    }

    // Récupérer l'org_id du client
    const orgId = (await queryOne(
      "SELECT org_id FROM memberships WHERE user_id = ? ORDER BY created_at ASC LIMIT 1",
      [userId],
    )) as { org_id: string | null } | null;

    if (!orgId?.org_id) {
      return res.status(404).json({ error: "Organisation client introuvable" });
    }

    if (testDays) {
      const endsAt = await applyTestPlan(orgId.org_id, testDays);
      console.log(`[admin] ${admin.email} a ouvert un test de ${testDays} j pour ${userId} (fin ${endsAt.toISOString()})`);
      return res.json({ ok: true, currentPeriodEnd: endsAt.toISOString() });
    }

    // Updater org_billing_subscriptions
    const billingExists = await queryOne(
      "SELECT id FROM org_billing_subscriptions WHERE org_id = ?",
      [orgId.org_id],
    );

    if (billingExists) {
      await query(
        "UPDATE org_billing_subscriptions SET plan_name = ?, subscription_status = ?, amount_cents = ?, billing_interval = ? WHERE org_id = ?",
        [planName, subscriptionStatus, amountCents || null, billingInterval || "month", orgId.org_id],
      );
    } else {
      const { randomUUID } = await import("crypto");
      await query(
        "INSERT INTO org_billing_subscriptions (id, org_id, plan_name, subscription_status, amount_cents, billing_interval, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())",
        [randomUUID(), orgId.org_id, planName, subscriptionStatus, amountCents || null, billingInterval || "month"],
      );
    }

    console.log(`[admin] ${admin.email} a modifié l'abonnement de ${userId}: ${planName} (${subscriptionStatus})`);
    res.json({ ok: true });
  } catch (error) {
    console.error("admin/accounts/:id/subscription", error);
    res.status(500).json({ error: "Impossible de mettre à jour l'abonnement" });
  }
});

const FLYER_STATUSES = new Set(["pending", "shipped", "delivered"]);

/** Toutes les commandes de supports (sans le logo, téléchargeable à part). */
router.get("/admin/flyer-orders", async (_req, res) => {
  try {
    const rows = (await query(
      `SELECT f.id, f.org_id, f.user_id, f.support, f.design, f.quantity, f.free_quantity, f.delivery_address, f.contact_phone, f.play_url,
              (f.logo_data_url IS NOT NULL) AS has_logo, f.status, f.created_at, f.seen_by_admin_at, f.status_updated_at,
              u.email, o.name AS org_name
       FROM flyer_orders f
       LEFT JOIN users u ON u.id = f.user_id
       LEFT JOIN orgs o ON o.id = f.org_id
       ORDER BY f.created_at DESC`,
    )) as Array<Record<string, unknown> & { org_id: string }>;
    const names = new Map<string, string | null>();
    for (const orgId of new Set(rows.map((row) => row.org_id))) {
      names.set(orgId, (await loadBusinessConfig(orgId))?.name ?? null);
    }
    res.json({
      orders: rows.map((row) => ({ ...row, has_logo: Boolean(Number(row.has_logo)), business_name: names.get(row.org_id) ?? null })),
    });
  } catch (error) {
    console.error("admin/flyer-orders", error);
    res.status(500).json({ error: "Impossible de charger les commandes" });
  }
});

router.get("/admin/flyer-orders/unseen-count", async (_req, res) => {
  try {
    const row = (await queryOne("SELECT COUNT(*) AS count FROM flyer_orders WHERE seen_by_admin_at IS NULL")) as { count: number } | null;
    res.json({ count: Number(row?.count ?? 0) });
  } catch (error) {
    console.error("admin/flyer-orders/unseen-count", error);
    res.status(500).json({ error: "Indisponible" });
  }
});

router.post("/admin/flyer-orders/mark-seen", async (_req, res) => {
  try {
    await query("UPDATE flyer_orders SET seen_by_admin_at = NOW() WHERE seen_by_admin_at IS NULL");
    res.json({ ok: true });
  } catch (error) {
    console.error("admin/flyer-orders/mark-seen", error);
    res.status(500).json({ error: "Indisponible" });
  }
});

router.get("/admin/flyer-orders/:id/logo", async (req, res) => {
  try {
    const row = (await queryOne("SELECT logo_data_url FROM flyer_orders WHERE id = ?", [req.params.id])) as { logo_data_url: string | null } | null;
    if (!row?.logo_data_url) return res.status(404).json({ error: "Aucun logo" });
    res.json({ logoDataUrl: row.logo_data_url });
  } catch (error) {
    console.error("admin/flyer-orders/:id/logo", error);
    res.status(500).json({ error: "Indisponible" });
  }
});

router.patch("/admin/flyer-orders/:id", async (req, res) => {
  try {
    const status = typeof req.body?.status === "string" ? req.body.status : "";
    if (!FLYER_STATUSES.has(status)) return res.status(400).json({ error: "Statut invalide" });
    await query("UPDATE flyer_orders SET status = ?, status_updated_at = NOW(), seen_by_admin_at = COALESCE(seen_by_admin_at, NOW()) WHERE id = ?", [
      status,
      req.params.id,
    ]);
    console.log(`[admin] ${(req as AuthRequest).user!.email} a passé la commande ${req.params.id} en ${status}`);
    res.json({ ok: true, status });
  } catch (error) {
    console.error("admin/flyer-orders/:id PATCH", error);
    res.status(500).json({ error: "Impossible de mettre à jour la commande" });
  }
});

/** Supprime un compte client et toutes ses données associées. */
router.delete("/admin/accounts/:id", async (req, res) => {
  try {
    const admin = (req as AuthRequest).user!;
    const userId = req.params.id;

    const user = (await queryOne("SELECT id, email FROM users WHERE id = ?", [userId])) as { id: string; email: string } | null;
    if (!user) {
      return res.status(404).json({ error: "Compte introuvable" });
    }

    // Supprimer toutes les données associées au compte
    // 1. Memberships et organisations si pas d'autres membres
    const memberships = (await query("SELECT org_id FROM memberships WHERE user_id = ?", [userId])) as { org_id: string }[];
    for (const membership of memberships) {
      const memberCount = await queryOne<{ count: number }>("SELECT COUNT(*) as count FROM memberships WHERE org_id = ?", [membership.org_id]);
      if (Number(memberCount?.count) === 1) {
        // Seul membre de cette org, supprimer tout
        await query("DELETE FROM org_billing_subscriptions WHERE org_id = ?", [membership.org_id]);
        await query("DELETE FROM orgs WHERE id = ?", [membership.org_id]);
      }
      await query("DELETE FROM memberships WHERE user_id = ? AND org_id = ?", [userId, membership.org_id]);
    }

    // 2. Profil
    await query("DELETE FROM profiles WHERE id = ?", [userId]);

    // 3. Utilisateur
    await query("DELETE FROM users WHERE id = ?", [userId]);

    console.log(`[admin] ${admin.email} a supprimé le compte de ${user.email}`);
    res.json({ ok: true });
  } catch (error) {
    console.error("admin/accounts/:id DELETE", error);
    res.status(500).json({ error: "Impossible de supprimer le compte" });
  }
});

export default router;
