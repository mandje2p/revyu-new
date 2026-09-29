import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import gamesRoutes from "./routes/games.js";
import configsRoutes from "./routes/configs.js";
import prizesRoutes from "./routes/prizes.js";
import actionsRoutes from "./routes/actions.js";
import spinsRoutes from "./routes/spins.js";
import dbRoutes from "./routes/db.js";
import billingRoutes from "./routes/billing.js";
import playRoutes from "./routes/play.js";
import stripeRoutes, { stripeWebhookRouter } from "./routes/stripe.js";
import googlePlacesSearch from "./routes/vendor/google-places-search.js";
import googlePlacesDetails from "./routes/vendor/google-places-details.js";
import { pool } from "./lib/db.js";
import { ensureSchema } from "./lib/schema.js";

const app = express();
const PORT = process.env.PORT || 3001;

// Le webhook Stripe a besoin du corps brut : monté avant le parseur JSON.
app.use("/api", stripeWebhookRouter);
app.use(express.json({ limit: "10mb" }));
app.use(cors({
  origin: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(",") : ["http://localhost:3000", "http://localhost:5173", "https://app.revyu.co"],
  credentials: true,
}));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/games", gamesRoutes);
app.use("/api/games", configsRoutes);
app.use("/api/games", prizesRoutes);
app.use("/api/games", spinsRoutes);
app.use("/api/orgs", actionsRoutes);
app.use("/api/db", dbRoutes);
app.use("/api", billingRoutes);
app.use("/api", stripeRoutes);
app.use("/api", playRoutes);
app.post("/api/google-places-search", (req, res) => googlePlacesSearch(req as any, res as any));
app.post("/api/google-places-details", (req, res) => googlePlacesDetails(req as any, res as any));

// Health check
app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "connected" });
  } catch (err: any) {
    res.status(503).json({ status: "error", db: "disconnected", error: err?.code || err?.message });
  }
});

app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  try {
    await pool.query("SELECT 1");
    console.log(`✅ MySQL connected (${process.env.DB_HOST}/${process.env.DB_NAME})`);
    await ensureSchema();
    console.log("✅ Schema up to date");
  } catch (err: any) {
    console.error(`❌ MySQL connection failed (${process.env.DB_HOST}):`, err?.code || err?.message);
  }
});
