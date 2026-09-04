/**
 * Nettoie une valeur string potentiellement vide.
 *
 * @param {unknown} value Valeur candidate issue d'un body JSON, d'un header ou d'une variable d'environnement.
 * @returns {string | null} Chaîne trimée ou `null` si la valeur n'est pas exploitable.
 * @throws {never} Ne lève pas d'erreur ; retourne simplement `null` si la valeur est invalide.
 * @example
 * safeTrim("  https://app.revyu.fr/  ");
 */
export function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * Normalise une origine HTTP(S) exploitable dans une allowlist.
 *
 * @param {unknown} value URL ou origine candidate.
 * @returns {string | null} Origine normalisée sans slash final, ou `null` si elle n'est pas sûre.
 * @throws {never} Ne lève pas d'erreur ; retourne `null` si le protocole ou la syntaxe est invalide.
 * @example
 * sanitizeOrigin("https://app.revyu.fr/path");
 */
export function sanitizeOrigin(value: unknown): string | null {
  const trimmed = safeTrim(value);
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Transforme une liste d'origines configurées en tableau dédupliqué.
 *
 * @param {unknown} value Valeur brute de `APP_ORIGINS` ou équivalent.
 * @returns {string[]} Origines HTTP(S) valides, sans doublon.
 * @throws {never} Ne lève pas d'erreur ; ignore les entrées invalides.
 * @example
 * parseConfiguredOrigins("https://app.revyu.fr https://preview.revyu.fr");
 */
export function parseConfiguredOrigins(value: unknown): string[] {
  if (typeof value !== "string") return [];

  return value
    .split(/[,\s]+/)
    .map((entry) => sanitizeOrigin(entry))
    .filter((entry): entry is string => Boolean(entry))
    .filter((entry, index, list) => list.indexOf(entry) === index);
}

/**
 * Ajoute les alias de domaine Revyu `.fr` / `.co` pour éviter de bloquer le frontend
 * quand l'infrastructure a migré d'un TLD à l'autre.
 *
 * Inclut également des domaines Revyu explicitement autorisés (production,
 * preview Vercel legacy) qui doivent toujours être acceptés, indépendamment
 * de l'environnement configuré sur l'edge function.
 *
 * @param {string[]} origins Origines explicitement configurées.
 * @returns {string[]} Liste enrichie avec les alias `.fr` / `.co` et les domaines
 * Revyu de référence (production + legacy Vercel).
 * @throws {never} Ignore toute origine non reconnue ou hors domaine Revyu.
 * @example
 * expandRevyuDomainAliases(["https://app.revyu.fr"]); // inclut "https://app.revyu.co" + legacy
 */
export function expandRevyuDomainAliases(origins: string[]): string[] {
  const expanded = new Set<string>();

  // Domaines Revyu de référence qui doivent toujours être autorisés.
  const revyuReferenceOrigins = [
    "https://app.revyu.co",
    "https://app.revyu.fr",
    "https://revyu-new.vercel.app",
    "https://revyu.vercel.app",
  ];
  for (const reference of revyuReferenceOrigins) {
    const sanitized = sanitizeOrigin(reference);
    if (sanitized) expanded.add(sanitized);
  }

  for (const origin of origins) {
    const sanitized = sanitizeOrigin(origin);
    if (!sanitized) continue;
    expanded.add(sanitized);

    try {
      const url = new URL(sanitized);
      const host = url.hostname;
      if (host.endsWith(".revyu.fr")) {
        expanded.add(`${url.protocol}//${host.replace(/\.fr$/, ".co")}`);
      } else if (host.endsWith(".revyu.co")) {
        expanded.add(`${url.protocol}//${host.replace(/\.co$/, ".fr")}`);
      }
    } catch {
      // ignore malformed origins already filtered by sanitizeOrigin
    }
  }

  return [...expanded];
}

/**
 * Lit les origines frontend autorisées depuis l'environnement.
 *
 * @param {{ get(name: string): string | undefined }} env Lecteur d'environnement compatible Deno/Node.
 * @returns {string[]} Origines autorisées, avec priorité sur `APP_ORIGIN`.
 * @throws {never} Ne lève pas d'erreur ; retourne un tableau vide si rien n'est configuré.
 * @example
 * readAllowedFrontendOrigins(Deno.env);
 */
export function readAllowedFrontendOrigins(env: { get(name: string): string | undefined }): string[] {
  const primary = sanitizeOrigin(env.get("APP_ORIGIN"));
  const configured = parseConfiguredOrigins(env.get("APP_ORIGINS"));
  const baseOrigins = primary ? [primary, ...configured.filter((origin) => origin !== primary)] : configured;
  return expandRevyuDomainAliases(baseOrigins);
}

/**
 * Tente de résoudre l'origine de la requête à partir des headers standards.
 *
 * @param {Request} req Requête HTTP entrante.
 * @returns {string | null} Origine normalisée détectée via `Origin` ou `Referer`.
 * @throws {never} Ne lève pas d'erreur ; retourne `null` si aucune origine fiable n'est disponible.
 * @example
 * resolveRequestOrigin(req);
 */
export function resolveRequestOrigin(req: Request): string | null {
  const headerOrigin = sanitizeOrigin(req.headers.get("origin"));
  if (headerOrigin) return headerOrigin;

  const headerReferer = safeTrim(req.headers.get("referer"));
  if (!headerReferer) return null;

  try {
    return sanitizeOrigin(new URL(headerReferer).origin);
  } catch {
    return null;
  }
}

/**
 * Vérifie qu'une requête provient d'une origine explicitement autorisée.
 *
 * @param {Request} req Requête HTTP entrante.
 * @param {string[]} allowedOrigins Allowlist d'origines frontend.
 * @returns {boolean} `true` si la requête est autorisée ou si aucune allowlist n'est configurée.
 * @throws {never} Ne lève pas d'erreur ; retourne `false` pour toute origine non reconnue.
 * @example
 * isAllowedOrigin(req, ["https://app.revyu.fr"]);
 */
export function isAllowedOrigin(req: Request, allowedOrigins: string[]): boolean {
  if (allowedOrigins.length === 0) return true;

  const requestOrigin = resolveRequestOrigin(req);
  return Boolean(requestOrigin && allowedOrigins.includes(requestOrigin));
}

/**
 * Construit des headers CORS limités à l'origine résolue si elle est autorisée.
 *
 * @param {Request} req Requête HTTP entrante.
 * @param {string[]} allowedOrigins Allowlist d'origines frontend.
 * @returns {HeadersInit} Headers CORS exploitables pour les réponses JSON ou `OPTIONS`.
 * @throws {never} Ne lève pas d'erreur ; retombe sur `*` si aucune allowlist n'est configurée.
 * @example
 * buildCorsHeaders(req, ["https://app.revyu.fr"]);
 */
export function buildCorsHeaders(req: Request, allowedOrigins: string[]): HeadersInit {
  const requestOrigin = resolveRequestOrigin(req);
  const allowOrigin =
    allowedOrigins.length === 0 ? "*" : requestOrigin && allowedOrigins.includes(requestOrigin) ? requestOrigin : allowedOrigins[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-revyu-internal-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

/**
 * Extrait un bearer token depuis le header `Authorization`.
 *
 * @param {Request} req Requête HTTP entrante.
 * @returns {string | null} Token bearer sans préfixe ou `null` si absent/invalide.
 * @throws {never} Ne lève pas d'erreur ; retourne `null` pour tout header non conforme.
 * @example
 * extractBearerToken(req);
 */
export function extractBearerToken(req: Request): string | null {
  const authorization = safeTrim(req.headers.get("authorization"));
  if (!authorization) return null;

  const match = authorization.match(/^Bearer\s+(.+)$/i);
  return match ? safeTrim(match[1]) : null;
}

/**
 * Compare deux secrets en temps constant pour éviter les fuites triviales.
 *
 * @param {string | null} received Secret fourni par le client.
 * @param {string | null} expected Secret attendu côté serveur.
 * @returns {boolean} `true` si les secrets correspondent exactement.
 * @throws {never} Ne lève pas d'erreur ; retourne `false` si un secret est absent.
 * @example
 * constantTimeEqual("abc", "abc");
 */
export function constantTimeEqual(received: string | null, expected: string | null): boolean {
  if (!received || !expected) return false;

  const left = new TextEncoder().encode(received);
  const right = new TextEncoder().encode(expected);
  if (left.length !== right.length) return false;

  let diff = 0;
  for (let index = 0; index < left.length; index += 1) {
    diff |= left[index] ^ right[index];
  }
  return diff === 0;
}

/**
 * Vérifie qu'une requête serveur interne transporte soit le secret partagé attendu,
 * soit une authentification service role valide.
 *
 * @param {Request} req Requête HTTP entrante.
 * @param {{ get(name: string): string | undefined }} env Lecteur d'environnement compatible Deno/Node.
 * @returns {boolean} `true` si le header `x-revyu-internal-secret` correspond au secret serveur configuré
 * ou si les headers `Authorization` / `apikey` portent la clé service role attendue.
 * @throws {never} Ne lève pas d'erreur ; retourne `false` si la configuration ou le header est absent.
 * @example
 * hasExpectedInternalSecret(req, Deno.env);
 */
export function hasExpectedInternalSecret(req: Request, env: { get(name: string): string | undefined }): boolean {
  const expectedSecret = safeTrim(env.get("INTERNAL_FUNCTIONS_SECRET"));
  const expectedServiceRoleKey = safeTrim(env.get("SERVICE_ROLE_KEY") ?? env.get("SUPABASE_SERVICE_ROLE_KEY"));
  const receivedSecret = safeTrim(req.headers.get("x-revyu-internal-secret"));
  const receivedApiKey = safeTrim(req.headers.get("apikey"));
  const receivedBearer = extractBearerToken(req);

  return (
    constantTimeEqual(receivedSecret, expectedSecret) ||
    constantTimeEqual(receivedApiKey, expectedServiceRoleKey) ||
    constantTimeEqual(receivedBearer, expectedServiceRoleKey)
  );
}
