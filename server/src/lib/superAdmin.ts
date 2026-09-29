import { queryOne } from "./db.js";

/**
 * Un compte est super admin si `profiles.role = 'admin'` (rôle plateforme du schéma)
 * ou si son e-mail figure dans la variable d'environnement SUPER_ADMIN_EMAILS (liste séparée par des virgules).
 */
export function superAdminEmailsFromEnv(): string[] {
  return (process.env.SUPER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export async function isSuperAdminAccount(userId: string, email: string | null | undefined): Promise<boolean> {
  if (email && superAdminEmailsFromEnv().includes(email.trim().toLowerCase())) return true;
  const profile = (await queryOne("SELECT role FROM profiles WHERE id = ?", [userId])) as { role?: string } | null;
  return profile?.role === "admin" || profile?.role === "super_admin";
}
