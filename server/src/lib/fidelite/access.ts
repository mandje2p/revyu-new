import { queryOne } from "../db.js";
import { isSuperAdminAccount } from "../superAdmin.js";
import { verifyToken } from "../../middleware/auth.js";

// Accès au tableau de bord de Nina Fidélité : la session Nina (jeton Bearer), le compte (organisation)
// de l'utilisateur, et le même blocage que le reste de Nina quand l'essai est terminé.

type BillingRow = { subscription_status: string | null; current_period_end: Date | string | null };

/** Même règle que le reste de Nina (essai expiré), plus les abonnements arrêtés ou impayés. */
export function isAccessBlocked(row: BillingRow | null, now = Date.now()): boolean {
  const status = row?.subscription_status?.trim() ?? "";
  const end = row?.current_period_end ? new Date(row.current_period_end).getTime() : NaN;
  const trialExpired = status === "trialing" && Number.isFinite(end) && end <= now;
  return trialExpired || ["canceled", "unpaid", "incomplete_expired"].includes(status);
}

export type FideliteAccess = { orgId: string; blocked: boolean; owner: { firstName: string; email: string } };

/** Compte et blocage d'un jeton Nina ; null si le jeton n'est pas valide. */
export async function accessOf(token: string | null | undefined): Promise<FideliteAccess | null> {
  const user = token ? verifyToken(token) : null;
  if (!user) return null;
  const membership = (await queryOne(
    `SELECT m.org_id, u.display_name, u.email FROM memberships m
       JOIN users u ON u.id = m.user_id
       LEFT JOIN profiles p ON p.id = m.user_id
      WHERE m.user_id = ?
      ORDER BY (m.org_id = p.default_org_id) DESC, (m.role = 'owner') DESC, m.created_at ASC
      LIMIT 1`,
    [user.id],
  )) as { org_id: string; display_name: string | null; email: string } | null;
  if (!membership) return null;
  const billing = (await queryOne("SELECT subscription_status, current_period_end FROM org_billing_subscriptions WHERE org_id = ?", [membership.org_id])) as BillingRow | null;
  // Comme dans l'app : un super admin (hors prise en main) n'est jamais bloqué.
  const exempt = !user.imp && (await isSuperAdminAccount(user.id, user.email));
  const firstName = (membership.display_name ?? "").trim().split(/\s+/)[0] || membership.email.split("@")[0];
  return { orgId: membership.org_id, blocked: !exempt && isAccessBlocked(billing), owner: { firstName, email: membership.email } };
}
