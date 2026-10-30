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
import whatsappRoutes from "./routes/whatsapp.js";
import adminRoutes from "./routes/admin.js";
import chatRoutes from "./routes/chat.js";
import flyerRoutes from "./routes/flyers.js";
import reviewReplyRoutes from "./routes/reviewReplies.js";
import googleBusinessRoutes from "./routes/googleBusiness.js";
import cronRoutes from "./routes/cron.js";
import addressAutocompleteRoutes from "./routes/addressAutocomplete.js";
import loyaltySessionRoutes from "./routes/loyalty.js";
import { loyaltyApi } from "./lib/loyalty.js";
import stripeRoutes, { stripeWebhookRouter } from "./routes/stripe.js";
import googlePlacesSearch from "./routes/vendor/google-places-search.js";
import googlePlacesDetails from "./routes/vendor/google-places-details.js";
import { pool } from "./lib/db.js";
import { ensureSchema } from "./lib/schema.js";

const app = express();

// Le webhook Stripe a besoin du corps brut : monté avant le parseur JSON.
app.use("/api", stripeWebhookRouter);
// Fidélité (loyalty-kit) : lit elle-même le corps de ses requêtes, donc montée avant le parseur JSON.
app.use(loyaltyApi);
app.use(express.json({ limit: "10mb" }));
app.use(cors({
  origin: [
    ...new Set([
      "https://ninaapp.co",
      "https://www.ninaapp.co",
      ...(process.env.CORS_ORIGINS
        ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)
        : ["http://localhost:3000", "http://localhost:5173", "https://app.revyu.co"]),
    ]),
  ],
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
app.use("/api", adminRoutes);
app.use("/api", billingRoutes);
app.use("/api", stripeRoutes);
app.use("/api", playRoutes);
app.use("/api", whatsappRoutes);
app.use("/api", chatRoutes);
app.use("/api", flyerRoutes);
app.use("/api", reviewReplyRoutes);
app.use("/api", googleBusinessRoutes);
app.use("/api", cronRoutes);
app.use("/api", addressAutocompleteRoutes);
app.use("/api", loyaltySessionRoutes);
app.post("/api/google-places-search", (req, res) =>
  googlePlacesSearch(req as unknown as Parameters<typeof googlePlacesSearch>[0], res as unknown as Parameters<typeof googlePlacesSearch>[1]),
);
app.post("/api/google-places-details", (req, res) =>
  googlePlacesDetails(req as unknown as Parameters<typeof googlePlacesDetails>[0], res as unknown as Parameters<typeof googlePlacesDetails>[1]),
);

// Health check (aussi exposé sous /api/health pour Vercel)
app.get(["/health", "/api/health"], async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "connected" });
  } catch (err) {
    const e = err as { code?: string; message?: string };
    res.status(503).json({ status: "error", db: "disconnected", error: e?.code || e?.message });
  }
});

let schemaReady: Promise<void> | null = null;

/** Met à niveau le schéma MySQL une seule fois par instance (démarrage local ou cold start Vercel). */
export function ensureReady(): Promise<void> {
  if (!schemaReady) {
    schemaReady = ensureSchema().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

export default app;
