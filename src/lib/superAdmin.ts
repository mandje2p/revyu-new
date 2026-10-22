import type { DbClient, AuthUser } from "./dbClient";
import { clearGamesStorage, seedGamesStorage } from "./gamesBootstrap";
import type { ProspectImportDraft, ProspectImportRow } from "./superAdminData";

export const SUPER_ADMIN_EMAIL = "paul@ninaapp.co";
const SUPER_ADMIN_IMPERSONATION_KEY = "revyu.superAdminImpersonation.v1";

export type SuperAdminAccountKind = "saas_user" | "prospect";
export type SuperAdminLifecycleStage = "active" | "onboarding" | "workspace_ready" | "prospect";

export type SuperAdminDashboardAccount = {
  account_id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  role: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  phone_verified_at: string | null;
  onboarding_completed_at: string | null;
  org_id: string | null;
  org_name: string | null;
  org_created_at: string | null;
  membership_role: string | null;
  membership_created_at: string | null;
  primary_game_id: string | null;
  primary_game_name: string | null;
  players_count: number;
  spins_count: number;
  billing_plan_name?: string | null;
  billing_subscription_status?: string | null;
  billing_amount_cents?: number | null;
  billing_interval?: string | null;
  billing_next_billing_at?: string | null;
  account_kind: SuperAdminAccountKind;
  lifecycle_stage: SuperAdminLifecycleStage;
};

export type SuperAdminImpersonationContext = {
  accountId: string;
  accountEmail: string | null;
  accountKind: SuperAdminAccountKind;
  orgId: string;
  orgName: string | null;
  gameId: string;
  gameName: string | null;
  activatedAt: string;
};

export type SuperAdminAccountUpdateInput = {
  accountId: string;
  fullName: string | null;
  phone: string | null;
  role: "user" | "admin";
  orgId: string | null;
  orgName: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * Charge les prospects importés persistés côté la base MySQL.
 *
 * @param {DbClient} client Client de données authentifié.
 * @returns {Promise<ProspectImportRow[]>} Prospects importés visibles par le super-admin.
 * @throws {unknown} Propage l’erreur la base MySQL si la lecture échoue.
 * @example
 * const imports = await loadProspectImports(db);
 */
export async function loadProspectImports(client: DbClient): Promise<ProspectImportRow[]> {
  const { data, error } = await client
    .from("prospect_imports")
    .select("id, email, full_name, phone, company, notes, merged_user_id, created_at, updated_at")
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as ProspectImportRow[];
}

/**
 * Fusionne un lot de prospects CSV dans la table `prospect_imports` via RPC sécurisée.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {ProspectImportDraft[]} rows Lignes normalisées à importer/mettre à jour.
 * @returns {Promise<number>} Nombre de lignes traitées par la RPC.
 * @throws {unknown} Propage l’erreur la base MySQL si la fusion échoue.
 * @example
 * const count = await mergeProspectImports(db, drafts);
 */
export async function mergeProspectImports(client: DbClient, rows: ProspectImportDraft[]): Promise<number> {
  const payload = rows.map((row) => ({
    email: row.email,
    full_name: safeTrim(row.full_name),
    phone: safeTrim(row.phone),
    company: safeTrim(row.company),
    notes: safeTrim(row.notes),
    merged_user_id: safeTrim(row.merged_user_id) ?? null,
  }));

  const { data, error } = await client.rpc("upsert_prospect_imports", {
    p_rows: payload,
  });
  if (error) throw error;

  return typeof data === "number" ? data : payload.length;
}

/**
 * Met à jour les champs éditables d’un compte authentifié depuis le cockpit super-admin.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {SuperAdminAccountUpdateInput} input Valeurs à enregistrer.
 * @returns {Promise<void>}
 * @throws {unknown} Propage l’erreur la base MySQL si la RPC échoue.
 * @example
 * await updateSuperAdminAccount(db, { accountId: "uuid", fullName: "Alice", phone: "+336...", role: "admin", orgId: "org", orgName: "Mon org" });
 */
export async function updateSuperAdminAccount(
  client: DbClient,
  input: SuperAdminAccountUpdateInput,
): Promise<void> {
  const { error } = await client.rpc("super_admin_update_account", {
    p_account_id: input.accountId,
    p_full_name: safeTrim(input.fullName),
    p_phone: safeTrim(input.phone),
    p_role: safeTrim(input.role),
    p_org_id: safeTrim(input.orgId),
    p_org_name: safeTrim(input.orgName),
  });

  if (error) throw error;
}

/**
 * Met à jour un prospect importé directement dans `prospect_imports`.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {string} importId Identifiant du prospect importé.
 * @param {{ full_name?: string | null; phone?: string | null; company?: string | null; notes?: string | null; merged_user_id?: string | null }} patch Patch à persister.
 * @returns {Promise<void>}
 * @throws {unknown} Propage l’erreur la base MySQL si la mise à jour échoue.
 * @example
 * await updateProspectImport(db, "import-id", { company: "Revyu", notes: "Lead chaud" });
 */
export async function updateProspectImport(
  client: DbClient,
  importId: string,
  patch: {
    full_name?: string | null;
    phone?: string | null;
    company?: string | null;
    notes?: string | null;
    contacted?: boolean | null;
    merged_user_id?: string | null;
  },
): Promise<void> {
  const nextPatch = {
    ...(patch.full_name !== undefined ? { full_name: safeTrim(patch.full_name) } : {}),
    ...(patch.phone !== undefined ? { phone: safeTrim(patch.phone) } : {}),
    ...(patch.company !== undefined ? { company: safeTrim(patch.company) } : {}),
    ...(patch.notes !== undefined ? { notes: safeTrim(patch.notes) } : {}),
    ...(patch.contacted !== undefined ? { contacted: Boolean(patch.contacted) } : {}),
    ...(patch.merged_user_id !== undefined ? { merged_user_id: safeTrim(patch.merged_user_id) } : {}),
  };

  const { error } = await client.from("prospect_imports").update(nextPatch).eq("id", importId);
  if (error) throw error;
}

/**
 * Vérifie si un email correspond au compte super-admin réservé.
 *
 * @param {string | null | undefined} email Email à comparer.
 * @returns {boolean} `true` uniquement pour `paul@ninaapp.co`.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * isSuperAdminEmail("paul@ninaapp.co"); // true
 */
export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return safeTrim(email)?.toLowerCase() === SUPER_ADMIN_EMAIL;
}

/**
 * Vérifie si l'utilisateur authentifié courant est le super-admin autorisé.
 *
 * @param {Pick<AuthUser, "email"> | null | undefined} user Utilisateur la base MySQL minimal.
 * @returns {boolean} `true` si l'utilisateur courant est `paul@ninaapp.co`.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const allowed = isSuperAdminUser(user);
 */
export function isSuperAdminUser(
  user: (Pick<AuthUser, "email"> & { isSuperAdmin?: boolean; impersonatedBy?: string | null }) | null | undefined,
): boolean {
  // Le serveur décide (profiles.role = 'admin') ; une session de prise en main n'est jamais admin.
  if (!user || user.impersonatedBy) return false;
  return user.isSuperAdmin === true || isSuperAdminEmail(user.email);
}

/**
 * Lit le contexte d'impersonation super-admin stocké dans le navigateur.
 *
 * @param {Storage} storage Web Storage à interroger.
 * @returns {SuperAdminImpersonationContext | null} Contexte valide ou `null` si absent/invalide.
 * @throws {never} Ne lève pas d'erreur ; ignore les JSON corrompus.
 * @example
 * const current = readSuperAdminImpersonation(localStorage);
 */
export function readSuperAdminImpersonation(storage: Storage): SuperAdminImpersonationContext | null {
  try {
    const raw = storage.getItem(SUPER_ADMIN_IMPERSONATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return null;

    const accountId = safeTrim(parsed.accountId);
    const orgId = safeTrim(parsed.orgId);
    const gameId = safeTrim(parsed.gameId);
    if (!accountId || !orgId || !gameId) return null;

    const accountKind = parsed.accountKind === "prospect" ? "prospect" : "saas_user";

    return {
      accountId,
      accountEmail: safeTrim(parsed.accountEmail),
      accountKind,
      orgId,
      orgName: safeTrim(parsed.orgName),
      gameId,
      gameName: safeTrim(parsed.gameName),
      activatedAt: safeTrim(parsed.activatedAt) ?? new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Retourne l'organisation actuellement impersonée par le super-admin.
 *
 * @param {Storage} storage Web Storage à interroger.
 * @returns {string | null} UUID d'organisation impersonée, ou `null` si aucune.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const orgId = getSuperAdminImpersonatedOrgId(localStorage);
 */
export function getSuperAdminImpersonatedOrgId(storage: Storage): string | null {
  return readSuperAdminImpersonation(storage)?.orgId ?? null;
}

/**
 * Active une impersonation locale en fixant le contexte org/jeu de la cible.
 *
 * @param {Storage} storage Web Storage à mettre à jour.
 * @param {Pick<SuperAdminDashboardAccount, "account_id" | "email" | "account_kind" | "org_id" | "org_name" | "primary_game_id" | "primary_game_name">} account Ligne dashboard ciblée.
 * @returns {SuperAdminImpersonationContext} Contexte effectivement enregistré.
 * @throws {Error} Si la cible n'a pas encore d'organisation ou de jeu exploitable.
 * @example
 * beginSuperAdminImpersonation(localStorage, account);
 */
export function beginSuperAdminImpersonation(
  storage: Storage,
  account: Pick<
    SuperAdminDashboardAccount,
    "account_id" | "email" | "account_kind" | "org_id" | "org_name" | "primary_game_id" | "primary_game_name"
  >,
): SuperAdminImpersonationContext {
  const orgId = safeTrim(account.org_id);
  const gameId = safeTrim(account.primary_game_id);
  if (!orgId || !gameId) {
    throw new Error("Impossible d’ouvrir une impersonation sans organisation ni jeu principal.");
  }

  const context: SuperAdminImpersonationContext = {
    accountId: account.account_id,
    accountEmail: safeTrim(account.email),
    accountKind: account.account_kind,
    orgId,
    orgName: safeTrim(account.org_name),
    gameId,
    gameName: safeTrim(account.primary_game_name),
    activatedAt: new Date().toISOString(),
  };

  storage.setItem(SUPER_ADMIN_IMPERSONATION_KEY, JSON.stringify(context));
  seedGamesStorage(storage, gameId, { orgId, forceSelectedId: true });
  return context;
}

/**
 * Coupe l'impersonation active et nettoie le contexte org/jeu navigateur associé.
 *
 * @param {Storage} storage Web Storage à nettoyer.
 * @returns {void}
 * @throws {never} Ne lève pas d'erreur ; les accès storage sont best-effort.
 * @example
 * clearSuperAdminImpersonation(localStorage);
 */
export function clearSuperAdminImpersonation(storage: Storage): void {
  try {
    storage.removeItem(SUPER_ADMIN_IMPERSONATION_KEY);
  } catch {
    // ignore
  }
  clearGamesStorage(storage);
}
