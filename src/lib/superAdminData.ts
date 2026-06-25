import type { SuperAdminAccountKind, SuperAdminDashboardAccount } from "./superAdmin";

export type ProspectImportRow = {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  company: string | null;
  notes: string | null;
  contacted: boolean;
  merged_user_id: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type ProspectImportDraft = {
  email: string;
  full_name: string | null;
  phone: string | null;
  company: string | null;
  notes: string | null;
  merged_user_id?: string | null;
};

export type SuperAdminAccountSource = "auth_user" | "import_only" | "merged";

export type EnrichedSuperAdminAccount = SuperAdminDashboardAccount & {
  source: SuperAdminAccountSource;
  prospect_import_id: string | null;
  company: string | null;
  notes: string | null;
  contacted: boolean;
};

export type CsvImportSummary = {
  totalRows: number;
  newImports: number;
  updates: number;
  matchedExistingAccounts: number;
};

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeEmail(value: unknown): string | null {
  const trimmed = safeTrim(value);
  if (!trimmed) return null;
  return trimmed.toLowerCase();
}

function isLikelyEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * Déduit le séparateur CSV principal à partir de la ligne d'en-tête.
 *
 * @param {string} headerLine Première ligne brute du CSV.
 * @returns {"," | ";"} Séparateur retenu.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * detectCsvDelimiter("email;full_name;phone"); // ";"
 */
export function detectCsvDelimiter(headerLine: string): "," | ";" {
  const commaCount = headerLine.split(",").length - 1;
  const semicolonCount = headerLine.split(";").length - 1;
  return semicolonCount > commaCount ? ";" : ",";
}

function parseCsvLine(line: string, delimiter: "," | ";"): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const nextChar = line[index + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === delimiter && !inQuotes) {
      result.push(current);
      current = "";
      continue;
    }

    current += char;
  }

  result.push(current);
  return result.map((entry) => entry.trim());
}

function normalizeCsvHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function resolveCell(row: Record<string, string>, keys: string[]): string | null {
  for (const key of keys) {
    const value = safeTrim(row[key]);
    if (value) return value;
  }
  return null;
}

/**
 * Parse un CSV prospects et normalise les colonnes métier attendues.
 *
 * Colonnes reconnues :
 * - `email`
 * - `full_name` / `name` / `nom`
 * - `phone` / `tel` / `telephone`
 * - `company` / `societe` / `entreprise`
 * - `notes` / `commentaire`
 *
 * Les lignes sans email valide sont ignorées.
 *
 * @param {string} csvText Contenu brut du fichier CSV.
 * @returns {ProspectImportDraft[]} Lignes valides prêtes à fusionner/importer.
 * @throws {Error} Si le CSV est vide ou sans en-tête exploitable.
 * @example
 * parseProspectCsv("email;full_name\nlead@ex.com;Lead");
 */
export function parseProspectCsv(csvText: string): ProspectImportDraft[] {
  const normalizedText = csvText.replace(/^\uFEFF/, "").trim();
  if (!normalizedText) {
    throw new Error("Le fichier CSV est vide.");
  }

  const lines = normalizedText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error("Le CSV doit contenir une ligne d’en-tête et au moins une ligne de données.");
  }

  const delimiter = detectCsvDelimiter(lines[0]);
  const headers = parseCsvLine(lines[0], delimiter).map(normalizeCsvHeader);
  if (!headers.includes("email")) {
    throw new Error("Le CSV doit contenir une colonne email.");
  }

  const records: ProspectImportDraft[] = [];
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line, delimiter);
    const row = headers.reduce<Record<string, string>>((accumulator, header, index) => {
      accumulator[header] = cells[index] ?? "";
      return accumulator;
    }, {});

    const email = normalizeEmail(resolveCell(row, ["email"]));
    if (!email || !isLikelyEmail(email)) continue;

    records.push({
      email,
      full_name: resolveCell(row, ["full_name", "name", "nom"]),
      phone: resolveCell(row, ["phone", "tel", "telephone"]),
      company: resolveCell(row, ["company", "societe", "entreprise"]),
      notes: resolveCell(row, ["notes", "commentaire"]),
    });
  }

  if (records.length === 0) {
    throw new Error("Aucune ligne prospect valide n’a été détectée dans le CSV.");
  }

  const deduplicated = new Map<string, ProspectImportDraft>();
  for (const record of records) {
    const current = deduplicated.get(record.email);
    deduplicated.set(record.email, {
      email: record.email,
      full_name: record.full_name ?? current?.full_name ?? null,
      phone: record.phone ?? current?.phone ?? null,
      company: record.company ?? current?.company ?? null,
      notes: record.notes ?? current?.notes ?? null,
      merged_user_id: record.merged_user_id ?? current?.merged_user_id ?? null,
    });
  }

  return [...deduplicated.values()];
}

/**
 * Fusionne les comptes RPC et les imports prospects persistés par email.
 *
 * @param {SuperAdminDashboardAccount[]} accounts Comptes issus de `super_admin_dashboard_accounts()`.
 * @param {ProspectImportRow[]} imports Prospects importés depuis `prospect_imports`.
 * @returns {EnrichedSuperAdminAccount[]} Liste homogène enrichie pour l’UI.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const rows = mergeSuperAdminAccounts(accounts, prospectImports);
 */
export function mergeSuperAdminAccounts(
  accounts: SuperAdminDashboardAccount[],
  imports: ProspectImportRow[],
): EnrichedSuperAdminAccount[] {
  const importsByEmail = new Map<string, ProspectImportRow>();
  for (const row of imports) {
    const email = normalizeEmail(row.email);
    if (!email) continue;
    importsByEmail.set(email, row);
  }

  const mergedAccounts = accounts.map<EnrichedSuperAdminAccount>((account) => {
    const imported = account.email ? importsByEmail.get(account.email.toLowerCase()) ?? null : null;
    if (imported && account.email) {
      importsByEmail.delete(account.email.toLowerCase());
    }

    return {
      ...account,
      full_name: account.full_name ?? imported?.full_name ?? null,
      phone: account.phone ?? imported?.phone ?? null,
      source: imported ? "merged" : "auth_user",
      prospect_import_id: imported?.id ?? null,
      company: imported?.company ?? null,
      notes: imported?.notes ?? null,
      contacted: imported?.contacted ?? false,
    };
  });

  const importOnlyAccounts = [...importsByEmail.values()].map<EnrichedSuperAdminAccount>((row) => ({
    account_id: row.id,
    email: row.email,
    full_name: row.full_name ?? row.email,
    phone: row.phone,
    role: null,
    created_at: row.created_at,
    last_sign_in_at: null,
    phone_verified_at: null,
    onboarding_completed_at: null,
    org_id: null,
    org_name: row.company,
    org_created_at: null,
    membership_role: null,
    membership_created_at: null,
    primary_game_id: null,
    primary_game_name: null,
    players_count: 0,
    spins_count: 0,
    account_kind: "prospect",
    lifecycle_stage: "prospect",
    source: "import_only",
    prospect_import_id: row.id,
    company: row.company,
    notes: row.notes,
    contacted: row.contacted,
  }));

  return [...mergedAccounts, ...importOnlyAccounts].sort((left, right) => {
    const leftKindScore = left.account_kind === "saas_user" ? 0 : 1;
    const rightKindScore = right.account_kind === "saas_user" ? 0 : 1;
    if (leftKindScore !== rightKindScore) return leftKindScore - rightKindScore;

    const leftDate = safeTrim(left.created_at) ?? "";
    const rightDate = safeTrim(right.created_at) ?? "";
    return rightDate.localeCompare(leftDate);
  });
}

/**
 * Résume l'impact attendu d'un import CSV par rapport aux comptes/imports existants.
 *
 * @param {ProspectImportDraft[]} drafts Lignes CSV normalisées.
 * @param {ProspectImportRow[]} imports Prospects déjà importés en base.
 * @param {SuperAdminDashboardAccount[]} accounts Comptes existants côté dashboard.
 * @returns {CsvImportSummary} Totaux exploitables par l’UI.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const summary = summarizeCsvImport(drafts, imports, accounts);
 */
export function summarizeCsvImport(
  drafts: ProspectImportDraft[],
  imports: ProspectImportRow[],
  accounts: SuperAdminDashboardAccount[],
): CsvImportSummary {
  const importedEmails = new Set(imports.map((row) => normalizeEmail(row.email)).filter((value): value is string => Boolean(value)));
  const accountEmails = new Set(accounts.map((row) => normalizeEmail(row.email)).filter((value): value is string => Boolean(value)));

  let updates = 0;
  let newImports = 0;
  let matchedExistingAccounts = 0;

  for (const draft of drafts) {
    if (importedEmails.has(draft.email)) {
      updates += 1;
    } else {
      newImports += 1;
    }
    if (accountEmails.has(draft.email)) {
      matchedExistingAccounts += 1;
    }
  }

  return {
    totalRows: drafts.length,
    newImports,
    updates,
    matchedExistingAccounts,
  };
}

/**
 * Détermine si un compte enrichi relève du segment métier demandé.
 *
 * @param {EnrichedSuperAdminAccount} account Compte enrichi à tester.
 * @param {SuperAdminAccountKind} kind Segment ciblé.
 * @returns {boolean} `true` si le compte appartient au segment.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * isAccountInKind(account, "prospect");
 */
export function isAccountInKind(account: EnrichedSuperAdminAccount, kind: SuperAdminAccountKind): boolean {
  return account.account_kind === kind;
}
