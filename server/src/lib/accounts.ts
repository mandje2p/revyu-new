import { randomUUID } from "crypto";
import { query } from "./db.js";

type NewAccount = {
  email: string;
  /** Mot de passe déjà haché (bcrypt). */
  passwordHash: string;
  name?: string | null;
  phone?: string | null;
  /** Adresse déjà vérifiée par un fournisseur (Google) : pas d'email de confirmation à envoyer. */
  emailVerified?: boolean;
  googleId?: string | null;
};

/**
 * Crée un compte établissement complet : utilisateur, organisation par défaut, adhésion « owner » et profil.
 *
 * @returns {Promise<{ userId: string; displayName: string }>} Identifiant et nom affiché du nouvel utilisateur.
 */
export async function createUserAccount(account: NewAccount): Promise<{ userId: string; displayName: string }> {
  const userId = randomUUID();
  const displayName = account.name?.trim() || account.email.split("@")[0];

  await query(
    `INSERT INTO users (id, email, password, display_name, email_verified_at, google_id, created_at)
     VALUES (?, ?, ?, ?, ${account.emailVerified ? "NOW()" : "NULL"}, ?, NOW())`,
    [userId, account.email, account.passwordHash, displayName, account.googleId ?? null],
  );

  const orgId = randomUUID();
  await query("INSERT INTO orgs (id, name, created_by, created_at) VALUES (?, ?, ?, NOW())", [orgId, "Mon organisation", userId]);
  await query("INSERT INTO memberships (id, org_id, user_id, role, created_at) VALUES (?, ?, ?, ?, NOW())", [randomUUID(), orgId, userId, "owner"]);

  const phone = typeof account.phone === "string" && account.phone.trim() ? account.phone.trim() : null;
  await query(
    "INSERT INTO profiles (id, role, default_org_id, full_name, phone, phone_verified_at, created_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW()) ON DUPLICATE KEY UPDATE default_org_id = ?",
    [userId, "user", orgId, account.name?.trim() || null, phone, orgId],
  );

  return { userId, displayName };
}
