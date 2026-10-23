import "dotenv/config";
import app, { ensureReady } from "./app.js";
import { pool } from "./lib/db.js";

const PORT = process.env.PORT || 3001;

app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  try {
    await pool.query("SELECT 1");
    console.log(`✅ MySQL connected (${process.env.DB_HOST}/${process.env.DB_NAME})`);
    await ensureReady();
    console.log("✅ Schema up to date");
  } catch (err) {
    const e = err as { code?: string; message?: string };
    console.error(`❌ MySQL connection failed (${process.env.DB_HOST}):`, e?.code || e?.message);
  }
});
