import { API_BASE_URL, clearToken, decodeToken, getStoredToken, storeToken } from "./apiClient";

/**
 * Client de données (API `from/select/eq/rpc/auth`) utilisé par l'app,
 * mais qui s'appuie sur le backend Express + MySQL (`server/src/routes/db.ts`).
 *
 * Il permet de conserver le code métier existant (`client.from("games").select(...)`) tout en
 * lisant/écrivant dans MySQL au lieu de la base MySQL.
 */


export type ApiDbError = { message: string; code?: string; details?: string | null; hint?: string | null };
/**
 * Lignes renvoyées par `/api/db` : le schéma vit en base, chaque appel peut préciser son type
 * (`db.from<MaLigne>("table")`). Même rôle que `SqlRow` côté serveur.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- colonnes dynamiques, typées au point d'usage
export type DbData = any;

export type ApiDbResponse<T = DbData> = { data: T | null; error: ApiDbError | null; count?: number | null; status?: number };

type Filter = { column: string; op: string; value: unknown };
type Order = { column: string; ascending?: boolean };
type Action = "select" | "insert" | "update" | "upsert" | "delete";

async function post<T>(path: string, body: unknown): Promise<ApiDbResponse<T>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, { method: "POST", headers, body: JSON.stringify(body ?? {}) });
    let payload: { data?: unknown; error?: unknown } | null = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const err = payload?.error;
      const detail = typeof err === "object" && err !== null ? (err as { message?: unknown; code?: unknown }) : null;
      const error: ApiDbError = detail
        ? { message: String(detail.message ?? `HTTP ${response.status}`), code: detail.code ? String(detail.code) : undefined }
        : { message: typeof err === "string" ? err : `HTTP ${response.status}` };
      return { data: null, error, status: response.status };
    }
    return { data: (payload?.data ?? null) as T, error: null, status: response.status };
  } catch (e) {
    return { data: null, error: { message: e instanceof Error ? e.message : "Network error", code: "NETWORK" } };
  }
}

class QueryBuilder<T = DbData> implements PromiseLike<ApiDbResponse<T>> {
  private action: Action = "select";
  private columns = "*";
  private filters: Filter[] = [];
  private orders: Order[] = [];
  private limitCount: number | null = null;
  private values: unknown = undefined;
  private onConflict: string | undefined;
  private returning: string | null = null;
  private singleMode: "single" | "maybeSingle" | null = null;
  private headOnly = false;

  constructor(private readonly table: string) {}

  select(columns = "*", options?: { count?: string; head?: boolean }) {
    if (this.action === "select") {
      this.columns = columns;
    } else {
      this.returning = columns || "*";
    }
    if (options?.head) this.headOnly = true;
    return this;
  }

  insert(values: unknown) {
    this.action = "insert";
    this.values = values;
    return this;
  }

  upsert(values: unknown, options?: { onConflict?: string }) {
    this.action = "upsert";
    this.values = values;
    this.onConflict = options?.onConflict;
    return this;
  }

  update(values: unknown) {
    this.action = "update";
    this.values = values;
    return this;
  }

  delete() {
    this.action = "delete";
    return this;
  }

  private addFilter(column: string, op: string, value: unknown) {
    this.filters.push({ column, op, value });
    return this;
  }

  eq(column: string, value: unknown) {
    return this.addFilter(column, "eq", value);
  }
  neq(column: string, value: unknown) {
    return this.addFilter(column, "neq", value);
  }
  gt(column: string, value: unknown) {
    return this.addFilter(column, "gt", value);
  }
  gte(column: string, value: unknown) {
    return this.addFilter(column, "gte", value);
  }
  lt(column: string, value: unknown) {
    return this.addFilter(column, "lt", value);
  }
  lte(column: string, value: unknown) {
    return this.addFilter(column, "lte", value);
  }
  like(column: string, value: unknown) {
    return this.addFilter(column, "like", value);
  }
  ilike(column: string, value: unknown) {
    return this.addFilter(column, "ilike", value);
  }
  in(column: string, values: unknown[]) {
    return this.addFilter(column, "in", values);
  }
  is(column: string, value: unknown) {
    return this.addFilter(column, "is", value);
  }
  match(query: Record<string, unknown>) {
    for (const [column, value] of Object.entries(query)) this.addFilter(column, "eq", value);
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push({ column, ascending: options?.ascending !== false });
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  single<R = T>() {
    this.singleMode = "single";
    return this as unknown as QueryBuilder<R>;
  }

  maybeSingle<R = T>() {
    this.singleMode = "maybeSingle";
    return this as unknown as QueryBuilder<R>;
  }

  returns<R>() {
    return this as unknown as QueryBuilder<R>;
  }

  throwOnError() {
    return this;
  }

  private async execute(): Promise<ApiDbResponse<T>> {
    const result = await post<DbData>("/api/db/query", {
      table: this.table,
      action: this.action,
      columns: this.columns,
      filters: this.filters,
      order: this.orders,
      limit: this.limitCount ?? undefined,
      values: this.values,
      onConflict: this.onConflict,
      returning: this.action === "select" ? undefined : this.returning,
    });

    if (result.error) return { data: null, error: result.error, count: null, status: result.status };

    const rows = result.data;
    const count = Array.isArray(rows) ? rows.length : null;

    if (this.headOnly) return { data: null, error: null, count, status: result.status };

    if (this.singleMode) {
      const list = Array.isArray(rows) ? rows : rows ? [rows] : [];
      if (list.length > 1) {
        return { data: null, error: { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116" }, count };
      }
      if (list.length === 0) {
        return this.singleMode === "single"
          ? { data: null, error: { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116" }, count }
          : { data: null, error: null, count };
      }
      return { data: list[0] as T, error: null, count };
    }

    return { data: rows as T, error: null, count, status: result.status };
  }

  then<R1 = ApiDbResponse<T>, R2 = never>(
    onfulfilled?: ((value: ApiDbResponse<T>) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): PromiseLike<R1 | R2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export type ApiUserLike = {
  id: string;
  email: string;
  name?: string;
  user_metadata: Record<string, unknown>;
  app_metadata: Record<string, unknown>;
  aud: string;
  created_at: string;
};

function currentUser(): ApiUserLike | null {
  const token = getStoredToken();
  if (!token) return null;
  const decoded = decodeToken(token) as { id?: string; email?: string; exp?: number } | null;
  if (!decoded?.id) return null;
  if (typeof decoded.exp === "number" && decoded.exp * 1000 < Date.now()) return null;
  return {
    id: decoded.id,
    email: decoded.email ?? "",
    user_metadata: {},
    app_metadata: {},
    aud: "authenticated",
    created_at: new Date().toISOString(),
  };
}

type AuthListener = (event: string, session: unknown) => void;
const authListeners = new Set<AuthListener>();

function currentSession() {
  const user = currentUser();
  const token = getStoredToken();
  return user && token ? { access_token: token, token_type: "bearer", user } : null;
}

const auth = {
  async getUser() {
    const user = currentUser();
    return { data: { user }, error: user ? null : { message: "Not authenticated" } };
  },
  async getSession() {
    return { data: { session: currentSession() }, error: null };
  },
  async updateUser(attributes: { email?: string; password?: string; data?: Record<string, unknown> }) {
    const result = await fetch(`${API_BASE_URL}/api/auth/update`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredToken() ?? ""}` },
      body: JSON.stringify({ email: attributes.email, password: attributes.password }),
    })
      .then(async (response) => ({ ok: response.ok, body: await response.json().catch(() => ({})) }))
      .catch((e) => ({ ok: false, body: { error: e instanceof Error ? e.message : "Network error" } }));

    if (!result.ok) {
      return { data: { user: null }, error: { message: String(result.body?.error ?? "Update failed") } };
    }
    if (typeof result.body?.token === "string") storeToken(result.body.token);
    const session = currentSession();
    authListeners.forEach((listener) => listener("USER_UPDATED", session));
    return { data: { user: currentUser() }, error: null };
  },
  onAuthStateChange(callback: AuthListener) {
    authListeners.add(callback);
    return { data: { subscription: { unsubscribe: () => authListeners.delete(callback) } } };
  },
  async signOut() {
    clearToken();
    authListeners.forEach((listener) => listener("SIGNED_OUT", null));
    return { error: null };
  },
  async refreshSession() {
    return { data: { session: currentSession(), user: currentUser() }, error: null };
  },
};

export function createApiDbClient() {
  return {
    from<T = DbData>(table: string) {
      return new QueryBuilder<T>(table);
    },
    rpc<T = DbData>(fn: string, args?: Record<string, unknown>) {
      return post<T>(`/api/db/rpc/${encodeURIComponent(fn)}`, args ?? {});
    },
    auth,
    functions: {
      // Équivalent de `db.functions.invoke` : POST /api/functions/:name sur le backend.
      async invoke(name: string, options?: { body?: unknown; headers?: Record<string, string> }) {
        const headers: Record<string, string> = { "Content-Type": "application/json", ...(options?.headers ?? {}) };
        const token = getStoredToken();
        if (token && !headers.Authorization) headers.Authorization = `Bearer ${token}`;
        try {
          const response = await fetch(`${API_BASE_URL}/api/functions/${encodeURIComponent(name)}`, {
            method: "POST",
            headers,
            body: JSON.stringify(options?.body ?? {}),
          });
          const text = await response.text();
          if (!response.ok) {
            return {
              data: null,
              error: { message: `HTTP ${response.status}`, context: { text: async () => text, status: response.status } },
            };
          }
          return { data: text ? JSON.parse(text) : null, error: null };
        } catch (e) {
          return { data: null, error: { message: e instanceof Error ? e.message : "Network error" } };
        }
      },
    },
  };
}

export type ApiDbClient = ReturnType<typeof createApiDbClient>;
