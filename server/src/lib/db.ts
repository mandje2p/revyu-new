import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: parseInt(process.env.DB_PORT || "3306"),
  waitForConnections: true,
  // Vercel lance de nombreuses instances, chacune avec son pool : peu de connexions par instance,
  // fermées quand elles ne servent plus, pour ne pas saturer (ni faire bloquer) le MySQL Hostinger.
  connectionLimit: 3,
  maxIdle: 1,
  idleTimeout: 10_000,
  connectTimeout: 10_000,
  enableKeepAlive: true,
  queueLimit: 0,
  timezone: "Z",
  charset: "utf8mb4",
});

(pool as unknown as { on(event: "error", listener: (err: unknown) => void): void }).on("error", (err) => {
  console.error("❌ MySQL Pool Error:", err instanceof Error ? err.message : err);
});

/**
 * Ligne SQL : colonnes lues dynamiquement (le schéma est en base, pas dans le code).
 * Les routes typent les colonnes qu'elles utilisent au point d'usage quand c'est utile.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- valeurs de colonnes MySQL hétérogènes
export type SqlRow = Record<string, any>;

/** Résultat d'un INSERT / UPDATE / DELETE. */
export type SqlWriteResult = { affectedRows: number; insertId: number; changedRows?: number };

/**
 * Exécute une requête préparée. `T` vaut par défaut des lignes (`SELECT`) ;
 * pour une écriture, utiliser `query<SqlWriteResult>(…)`.
 */
export async function query<T = SqlRow[]>(sql: string, values?: readonly unknown[]): Promise<T> {
  try {
    const conn = await pool.getConnection();
    try {
      const [results] = await conn.execute(sql, (values || []) as never);
      return results as T;
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error("❌ Query Error:", err instanceof Error ? err.message : err, "SQL:", sql);
    throw err;
  }
}

/** Première ligne d'un `SELECT`, ou `null`. */
export async function queryOne<T = SqlRow>(sql: string, values?: readonly unknown[]): Promise<T | null> {
  const results = await query<T[]>(sql, values);
  return results.length > 0 ? results[0] : null;
}

export { pool };
