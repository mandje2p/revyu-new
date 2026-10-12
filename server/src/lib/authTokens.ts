import { createHash, randomBytes, randomUUID } from "crypto";
import { query, queryOne } from "./db.js";

export type AuthTokenType = "verify" | "reset";

export const hashAuthToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Crée un lien à usage unique (seul le hash est stocké) et invalide les précédents du même type. */
export async function createAuthToken(userId: string, type: AuthTokenType, ttlMs: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await query("UPDATE auth_tokens SET used_at = NOW() WHERE user_id = ? AND type = ? AND used_at IS NULL", [userId, type]);
  await query("INSERT INTO auth_tokens (id, user_id, type, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)", [
    randomUUID(),
    userId,
    type,
    hashAuthToken(token),
    new Date(Date.now() + ttlMs),
  ]);
  return token;
}

/** Consomme un lien (une seule fois, avant expiration) et renvoie l'utilisateur concerné. */
export async function consumeAuthToken(token: string, type: AuthTokenType): Promise<string | null> {
  const hash = hashAuthToken(token);
  const result = (await query(
    "UPDATE auth_tokens SET used_at = NOW() WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > NOW()",
    [hash, type],
  )) as { affectedRows?: number };
  if (!result?.affectedRows) return null;
  const row = (await queryOne("SELECT user_id FROM auth_tokens WHERE token_hash = ?", [hash])) as { user_id: string } | null;
  return row?.user_id ?? null;
}
