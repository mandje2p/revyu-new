import { Router } from "express";
import { randomUUID } from "crypto";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";

const BRONZE_TRIAL_MS = 7 * 24 * 60 * 60 * 1000;
const BLOCKING_STATUSES = new Set(["active", "past_due", "incomplete", "unpaid"]);

const router = Router();

// Démarre l'essai Bronze (7 jours, sans carte bancaire) pour l'org de l'utilisateur.
router.post("/start-bronze-trial", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const membership = (await queryOne("SELECT org_id FROM memberships WHERE user_id = ? ORDER BY created_at ASC LIMIT 1", [user.id])) as
      | { org_id: string }
      | null;
    if (!membership) return res.status(500).json({ error: "Impossible de résoudre l'organisation du compte." });
    const orgId = membership.org_id;

    const existing = (await queryOne(
      "SELECT subscription_status, stripe_subscription_id FROM org_billing_subscriptions WHERE org_id = ?",
      [orgId],
    )) as { subscription_status: string | null; stripe_subscription_id: string | null } | null;
    if (existing?.stripe_subscription_id && BLOCKING_STATUSES.has(existing.subscription_status ?? "")) {
      return res.status(409).json({ error: "Un abonnement Stripe est déjà actif pour ce compte." });
    }

    const endsAt = new Date(Date.now() + BRONZE_TRIAL_MS);
    await query(
      `INSERT INTO org_billing_subscriptions
         (id, org_id, plan_name, subscription_status, billing_interval, cancel_at_period_end, amount_cents, currency, current_period_end, next_billing_at)
       VALUES (?, ?, 'Essai gratuit', 'trialing', 'month', 0, 0, 'aed', ?, NULL)
       ON DUPLICATE KEY UPDATE plan_name = 'Essai gratuit', subscription_status = 'trialing', billing_interval = 'month',
         cancel_at_period_end = 0, amount_cents = 0, currency = 'aed', current_period_end = VALUES(current_period_end), next_billing_at = NULL`,
      [randomUUID(), orgId, endsAt],
    );

    res.json({ ok: true, orgId, bronzeTrialEndsAt: endsAt.toISOString(), currentPeriodEnd: endsAt.toISOString() });
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: "Impossible de démarrer l'essai gratuit." });
  }
});

export default router;
