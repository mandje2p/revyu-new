import { Router } from "express";
import { randomUUID } from "crypto";
import { query, queryOne } from "../lib/db.js";
import { verifyToken } from "../middleware/auth.js";

/**
 * Endpoint générique utilisé par le client "supabase-compatible" du frontend
 * (src/lib/apiDbClient.ts). Chaque requête est bornée aux données de
 * l'utilisateur connecté (équivalent des RLS Supabase).
 */

type Scope = "org" | "self" | "membership" | "orgs" | "admin";

type TableSpec = {
  scope: Scope;
  readOnly?: boolean;
  json?: string[];
  bool?: string[];
  /** Colonnes que le client n'a pas le droit d'écrire. */
  protectedColumns?: string[];
};

const TABLES: Record<string, TableSpec> = {
  profiles: { scope: "self", protectedColumns: ["id", "role"] },
  memberships: { scope: "membership", readOnly: true },
  orgs: { scope: "orgs", protectedColumns: ["id", "created_by"] },
  games: { scope: "org", bool: ["is_active"] },
  configs: { scope: "org", json: ["data"] },
  prizes: { scope: "org", bool: ["is_active"] },
  actions: { scope: "org", bool: ["enabled"] },
  players: { scope: "org" },
  spins: { scope: "org", json: ["metadata"] },
  wins: { scope: "org" },
  org_billing_subscriptions: { scope: "org", readOnly: true, bool: ["cancel_at_period_end"] },
  prospect_imports: { scope: "admin", bool: ["contacted"] },
};

type Filter = { column: string; op: string; value: unknown };
type Order = { column: string; ascending?: boolean };
type DbRequest = {
  table: string;
  action: "select" | "insert" | "update" | "upsert" | "delete";
  columns?: string;
  filters?: Filter[];
  order?: Order[];
  limit?: number;
  values?: Record<string, unknown> | Record<string, unknown>[];
  onConflict?: string;
  returning?: string | null;
};

class DbError extends Error {
  constructor(message: string, public status = 400, public code = "PGRST000") {
    super(message);
  }
}

const IDENT = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

function ident(name: string): string {
  if (!IDENT.test(name)) throw new DbError(`Invalid identifier: ${name}`);
  return `\`${name}\``;
}

function parseColumns(columns: string | undefined | null): string {
  const raw = (columns ?? "*").trim();
  if (raw === "" || raw === "*") return "*";
  return raw
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)
    .map(ident)
    .join(", ");
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

function toDbValue(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null) return null;
  if (typeof value === "string" && ISO_DATE.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date;
  }
  if (typeof value === "object" && !(value instanceof Date)) return JSON.stringify(value);
  return value;
}

function fromDbRow(spec: TableSpec, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...row };
  for (const col of spec.json ?? []) {
    if (typeof out[col] === "string") {
      try {
        out[col] = JSON.parse(out[col] as string);
      } catch {
        /* garde la valeur brute */
      }
    }
  }
  for (const col of spec.bool ?? []) {
    if (col in out && out[col] !== null) out[col] = Boolean(Number(out[col]));
  }
  for (const [key, value] of Object.entries(out)) {
    // DECIMAL -> string avec mysql2
    if (typeof value === "string" && (key === "probability" || key === "amount_cents") && value.trim() !== "" && !Number.isNaN(Number(value))) {
      out[key] = Number(value);
    }
  }
  return out;
}

type Ctx = { userId: string; orgIds: string[]; isAdmin: boolean };

async function loadContext(userId: string): Promise<Ctx> {
  const memberships = (await query("SELECT org_id FROM memberships WHERE user_id = ?", [userId])) as { org_id: string }[];
  const profile = (await queryOne("SELECT role FROM profiles WHERE id = ?", [userId])) as { role?: string } | null;
  return {
    userId,
    orgIds: memberships.map((m) => m.org_id),
    isAdmin: profile?.role === "admin" || profile?.role === "super_admin",
  };
}

function scopeClause(spec: TableSpec, ctx: Ctx): { sql: string; params: unknown[] } {
  switch (spec.scope) {
    case "self":
      return { sql: "`id` = ?", params: [ctx.userId] };
    case "membership":
      return { sql: "`user_id` = ?", params: [ctx.userId] };
    case "orgs":
      return ctx.orgIds.length ? { sql: `\`id\` IN (${ctx.orgIds.map(() => "?").join(",")})`, params: ctx.orgIds } : { sql: "1=0", params: [] };
    case "org":
      return ctx.orgIds.length ? { sql: `\`org_id\` IN (${ctx.orgIds.map(() => "?").join(",")})`, params: ctx.orgIds } : { sql: "1=0", params: [] };
    case "admin":
      return { sql: ctx.isAdmin ? "1=1" : "1=0", params: [] };
  }
}

function filterClause(filters: Filter[] | undefined): { sql: string[]; params: unknown[] } {
  const sql: string[] = [];
  const params: unknown[] = [];
  for (const f of filters ?? []) {
    const col = ident(f.column);
    switch (f.op) {
      case "eq":
        if (f.value === null) sql.push(`${col} IS NULL`);
        else {
          sql.push(`${col} = ?`);
          params.push(toDbValue(f.value));
        }
        break;
      case "neq":
        sql.push(`${col} <> ?`);
        params.push(toDbValue(f.value));
        break;
      case "gt":
      case "gte":
      case "lt":
      case "lte": {
        const op = { gt: ">", gte: ">=", lt: "<", lte: "<=" }[f.op];
        sql.push(`${col} ${op} ?`);
        params.push(toDbValue(f.value));
        break;
      }
      case "like":
      case "ilike":
        sql.push(`${col} LIKE ?`);
        params.push(f.value);
        break;
      case "in": {
        const values = Array.isArray(f.value) ? f.value : [];
        if (values.length === 0) sql.push("1=0");
        else {
          sql.push(`${col} IN (${values.map(() => "?").join(",")})`);
          params.push(...values.map(toDbValue));
        }
        break;
      }
      case "is":
        if (f.value === null) sql.push(`${col} IS NULL`);
        else if (f.value === true) sql.push(`${col} = 1`);
        else if (f.value === false) sql.push(`${col} = 0`);
        else throw new DbError(`Unsupported is() value`);
        break;
      default:
        throw new DbError(`Unsupported filter: ${f.op}`);
    }
  }
  return { sql, params };
}

function assertWritableRow(table: string, spec: TableSpec, ctx: Ctx, row: Record<string, unknown>, isInsert: boolean) {
  for (const col of Object.keys(row)) ident(col);
  if (spec.scope === "org") {
    const orgId = row.org_id;
    if (isInsert && typeof orgId !== "string") throw new DbError(`${table}.org_id is required`);
    if (orgId !== undefined && !ctx.orgIds.includes(String(orgId))) throw new DbError("Forbidden org", 403, "42501");
  }
  if (spec.scope === "self" && isInsert && row.id !== ctx.userId) throw new DbError("Forbidden", 403, "42501");
  if (spec.scope === "admin" && !ctx.isAdmin) throw new DbError("Forbidden", 403, "42501");
}

/** Empêche de rattacher une ligne au jeu d'une autre org, ou d'écraser (upsert) la ligne d'une autre org. */
async function assertForeignRefs(table: string, spec: TableSpec, ctx: Ctx, rows: Record<string, unknown>[], checkIds: boolean) {
  if (spec.scope !== "org") return;
  const gameIds = [...new Set(rows.map((r) => r.game_id).filter((v): v is string => typeof v === "string"))];
  if (gameIds.length) {
    const found = (await query(`SELECT id, org_id FROM games WHERE id IN (${gameIds.map(() => "?").join(",")})`, gameIds)) as { id: string; org_id: string }[];
    if (found.length !== gameIds.length || found.some((g) => !ctx.orgIds.includes(g.org_id))) throw new DbError("Forbidden game", 403, "42501");
  }
  if (checkIds) {
    const ids = rows.map((r) => r.id).filter((v): v is string => typeof v === "string");
    if (ids.length) {
      const found = (await query(`SELECT org_id FROM ${ident(table)} WHERE id IN (${ids.map(() => "?").join(",")})`, ids)) as { org_id: string }[];
      if (found.some((r) => !ctx.orgIds.includes(r.org_id))) throw new DbError("Forbidden row", 403, "42501");
    }
  }
}

function stripProtected(spec: TableSpec, row: Record<string, unknown>, keep: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value === undefined) continue;
    if (spec.protectedColumns?.includes(key) && !keep.includes(key)) continue;
    out[key] = value;
  }
  return out;
}

async function selectByIds(table: string, spec: TableSpec, columns: string | null | undefined, ids: string[]) {
  if (ids.length === 0) return [];
  const rows = (await query(
    `SELECT ${parseColumns(columns)} FROM ${ident(table)} WHERE \`id\` IN (${ids.map(() => "?").join(",")})`,
    ids,
  )) as Record<string, unknown>[];
  return rows.map((r) => fromDbRow(spec, r));
}

async function runDbRequest(req: DbRequest, ctx: Ctx): Promise<unknown> {
  const spec = TABLES[req.table];
  if (!spec) throw new DbError(`Table not available: ${req.table}`, 404, "42P01");
  const table = ident(req.table);
  if (req.action !== "select" && spec.readOnly) throw new DbError("Read-only table", 403, "42501");

  const scope = scopeClause(spec, ctx);
  const filters = filterClause(req.filters);
  const where = [scope.sql, ...filters.sql].join(" AND ");
  const whereParams = [...scope.params, ...filters.params];

  if (req.action === "select") {
    const order = (req.order ?? []).map((o) => `${ident(o.column)} ${o.ascending === false ? "DESC" : "ASC"}`);
    const limit = Number.isInteger(req.limit) && (req.limit as number) > 0 ? ` LIMIT ${req.limit}` : "";
    const rows = (await query(
      `SELECT ${parseColumns(req.columns)} FROM ${table} WHERE ${where}${order.length ? ` ORDER BY ${order.join(", ")}` : ""}${limit}`,
      whereParams,
    )) as Record<string, unknown>[];
    return rows.map((r) => fromDbRow(spec, r));
  }

  if (req.action === "insert" || req.action === "upsert") {
    const input = Array.isArray(req.values) ? req.values : req.values ? [req.values] : [];
    if (input.length === 0) return [];
    const rows = input.map((raw) => {
      const row = stripProtected(spec, raw, spec.scope === "self" ? ["id"] : []);
      if (spec.scope !== "self" && typeof row.id !== "string") row.id = randomUUID();
      assertWritableRow(req.table, spec, ctx, row, true);
      return row;
    });
    await assertForeignRefs(req.table, spec, ctx, rows, req.action === "upsert");
    const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const placeholders = rows.map(() => `(${columns.map(() => "?").join(",")})`).join(",");
    const params = rows.flatMap((r) => columns.map((c) => toDbValue(r[c])));
    let sql = `INSERT INTO ${table} (${columns.map(ident).join(",")}) VALUES ${placeholders}`;
    if (req.action === "upsert") {
      const conflict = (req.onConflict ?? "id").split(",").map((c) => c.trim());
      const updatable = columns.filter((c) => c !== "id" && !conflict.includes(c));
      sql += updatable.length
        ? ` ON DUPLICATE KEY UPDATE ${updatable.map((c) => `${ident(c)} = VALUES(${ident(c)})`).join(", ")}`
        : ` ON DUPLICATE KEY UPDATE \`id\` = \`id\``;
    }
    await query(sql, params);
    if (req.returning === null || req.returning === undefined) return null;
    if (req.action === "upsert" && req.onConflict && req.onConflict !== "id") {
      // Les lignes existantes gardent leur id : on les relit par clé de conflit.
      const conflict = req.onConflict.split(",").map((c) => c.trim());
      const out: Record<string, unknown>[] = [];
      for (const row of rows) {
        const found = (await query(
          `SELECT ${parseColumns(req.returning)} FROM ${table} WHERE ${conflict.map((c) => `${ident(c)} = ?`).join(" AND ")} LIMIT 1`,
          conflict.map((c) => toDbValue(row[c])),
        )) as Record<string, unknown>[];
        out.push(...found.map((r) => fromDbRow(spec, r)));
      }
      return out;
    }
    return selectByIds(req.table, spec, req.returning, rows.map((r) => String(r.id)));
  }

  if (req.action === "update") {
    if (!req.filters?.length) throw new DbError("update requires a filter");
    const values = stripProtected(spec, (req.values ?? {}) as Record<string, unknown>);
    assertWritableRow(req.table, spec, ctx, values, false);
    await assertForeignRefs(req.table, spec, ctx, [values], false);
    const cols = Object.keys(values);
    if (cols.length === 0) return req.returning === undefined || req.returning === null ? null : [];
    let ids: string[] = [];
    if (req.returning !== null && req.returning !== undefined) {
      const matched = (await query(`SELECT \`id\` FROM ${table} WHERE ${where}`, whereParams)) as { id: string }[];
      ids = matched.map((m) => m.id);
    }
    await query(
      `UPDATE ${table} SET ${cols.map((c) => `${ident(c)} = ?`).join(", ")} WHERE ${where}`,
      [...cols.map((c) => toDbValue(values[c])), ...whereParams],
    );
    if (req.returning === null || req.returning === undefined) return null;
    return selectByIds(req.table, spec, req.returning, ids);
  }

  if (req.action === "delete") {
    if (!req.filters?.length) throw new DbError("delete requires a filter");
    let deleted: Record<string, unknown>[] | null = null;
    if (req.returning !== null && req.returning !== undefined) {
      deleted = ((await query(`SELECT ${parseColumns(req.returning)} FROM ${table} WHERE ${where}`, whereParams)) as Record<string, unknown>[]).map((r) =>
        fromDbRow(spec, r),
      );
    }
    await query(`DELETE FROM ${table} WHERE ${where}`, whereParams);
    return deleted;
  }

  throw new DbError(`Unsupported action: ${req.action}`);
}

// ---------------------------------------------------------------------------
// RPC (équivalents des fonctions Postgres Supabase)
// ---------------------------------------------------------------------------

async function createOrgForUser(ctx: Ctx, name: string): Promise<string> {
  if (ctx.orgIds.length > 0) return ctx.orgIds[0];
  const orgId = randomUUID();
  await query("INSERT INTO orgs (id, name, created_by) VALUES (?, ?, ?)", [orgId, name || "Mon organisation", ctx.userId]);
  await query("INSERT INTO memberships (id, org_id, user_id, role) VALUES (?, ?, ?, 'owner')", [randomUUID(), orgId, ctx.userId]);
  await query(
    "INSERT INTO profiles (id, role, default_org_id) VALUES (?, 'user', ?) ON DUPLICATE KEY UPDATE default_org_id = COALESCE(default_org_id, VALUES(default_org_id))",
    [ctx.userId, orgId],
  );
  return orgId;
}

async function ensureDefaultGame(ctx: Ctx, orgId: string): Promise<string> {
  if (!ctx.orgIds.includes(orgId)) throw new DbError("Forbidden org", 403, "42501");
  const existing = (await queryOne("SELECT id FROM games WHERE org_id = ? ORDER BY created_at ASC LIMIT 1", [orgId])) as { id: string } | null;
  if (existing) return existing.id;
  const gameId = randomUUID();
  await query("INSERT INTO games (id, org_id, name) VALUES (?, ?, ?)", [gameId, orgId, "Roue premium"]);
  return gameId;
}

async function publicGamePayload(gameId: string): Promise<unknown> {
  const game = (await queryOne("SELECT id, org_id, name, is_active FROM games WHERE id = ?", [gameId])) as
    | { id: string; org_id: string; name: string; is_active: number }
    | null;
  if (!game) return null;
  const config = (await queryOne(
    "SELECT data FROM configs WHERE game_id = ? AND `key` IS NULL ORDER BY version DESC, created_at DESC LIMIT 1",
    [gameId],
  )) as { data: unknown } | null;
  let data: Record<string, unknown> = {};
  if (config?.data) {
    data = typeof config.data === "string" ? JSON.parse(config.data) : (config.data as Record<string, unknown>);
  }
  const prizes = ((await query(
    "SELECT id, label, value, probability, quantity, is_active FROM prizes WHERE game_id = ? AND is_active = 1 ORDER BY created_at ASC",
    [gameId],
  )) as Record<string, unknown>[]).map((p) => fromDbRow(TABLES.prizes, p));
  const actions = ((await query("SELECT id, `key`, label, enabled, points FROM actions WHERE org_id = ? AND enabled = 1 ORDER BY created_at ASC", [
    game.org_id,
  ])) as Record<string, unknown>[]).map((a) => fromDbRow(TABLES.actions, a));
  return {
    game_id: game.id,
    gameId: game.id,
    org_id: game.org_id,
    name: game.name,
    is_active: Boolean(game.is_active),
    config: data,
    ...data,
    prizes,
    actions,
  };
}

async function runRpc(fn: string, args: Record<string, unknown>, ctx: Ctx | null): Promise<unknown> {
  if (fn === "get_public_game_payload") {
    return publicGamePayload(String(args.p_game_id ?? ""));
  }
  if (!ctx) throw new DbError("Not authenticated", 401, "401");
  switch (fn) {
    case "create_org":
      return createOrgForUser(ctx, String(args.p_name ?? ""));
    case "ensure_default_game":
      return ensureDefaultGame(ctx, String(args.p_org_id ?? ""));
    default:
      // Le frontend a des fallbacks quand la fonction n'existe pas (code Postgres 42883).
      throw new DbError(`Function ${fn} is not available`, 404, "42883");
  }
}

// ---------------------------------------------------------------------------

function getUserId(authorization: string | undefined): string | null {
  const token = authorization?.split(" ")[1];
  if (!token) return null;
  return verifyToken(token)?.id ?? null;
}

function sendError(res: any, err: unknown) {
  if (err instanceof DbError) {
    return res.status(err.status).json({ error: { message: err.message, code: err.code } });
  }
  const e = err as { message?: string; code?: string; sqlMessage?: string };
  console.error("❌ /api/db:", e?.sqlMessage || e?.message);
  return res.status(400).json({ error: { message: e?.sqlMessage || e?.message || "Database error", code: e?.code || "DB_ERROR" } });
}

const router = Router();

router.post("/query", async (req, res) => {
  const userId = getUserId(req.headers.authorization);
  if (!userId) return res.status(401).json({ error: { message: "Not authenticated", code: "401" } });
  try {
    const ctx = await loadContext(userId);
    const data = await runDbRequest(req.body as DbRequest, ctx);
    res.json({ data });
  } catch (err) {
    sendError(res, err);
  }
});

router.post("/rpc/:fn", async (req, res) => {
  const userId = getUserId(req.headers.authorization);
  try {
    const ctx = userId ? await loadContext(userId) : null;
    const data = await runRpc(req.params.fn, (req.body ?? {}) as Record<string, unknown>, ctx);
    res.json({ data });
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
