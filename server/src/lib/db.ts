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
  connectionLimit: 10,
  queueLimit: 0,
});

pool.on("error", (err) => {
  console.error("❌ MySQL Pool Error:", err.message);
});

export async function query(sql: string, values?: any[]) {
  try {
    const conn = await pool.getConnection();
    try {
      const [results] = await conn.execute(sql, values || []);
      return results;
    } finally {
      conn.release();
    }
  } catch (err: any) {
    console.error("❌ Query Error:", err.message, "SQL:", sql);
    throw err;
  }
}

export async function queryOne(sql: string, values?: any[]) {
  const results = await query(sql, values) as any[];
  return results.length > 0 ? results[0] : null;
}

export { pool };
