import { createApiDbClient, type ApiDbClient } from "./apiDbClient";

/**
 * Client de données de l'application : interroge le backend Express + MySQL (`VITE_API_URL`,
 * ou le même domaine en production) avec une API `from().select().eq()` / `rpc()` / `auth`.
 */
export type DbClient = ApiDbClient;

/** Utilisateur authentifié tel que manipulé par les helpers métier. */
export type AuthUser = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
  identities?: Array<{ provider?: string | null } | null>;
};

/** Toujours vrai : conservé pour les pages qui gardent un garde-fou de configuration. */
export const isDbConfigured = true;

export const db: DbClient = createApiDbClient();
