import mysql from "mysql2/promise";

const pool = mysql.createPool({
  host: process.env.DB_HOST || "srv331.hstgr.io",
  user: process.env.DB_USER || "u520314665_nina",
  password: process.env.DB_PASSWORD || "3kAcp$i#@p!",
  database: process.env.DB_NAME || "u520314665_nina",
  port: parseInt(process.env.DB_PORT || "3306"),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export async function query(sql: string, values?: any[]) {
  const conn = await pool.getConnection();
  try {
    const [results] = await conn.execute(sql, values || []);
    return results;
  } finally {
    conn.release();
  }
}

export async function queryOne(sql: string, values?: any[]) {
  const results = await query(sql, values) as any[];
  return results.length > 0 ? results[0] : null;
}

export { pool };
