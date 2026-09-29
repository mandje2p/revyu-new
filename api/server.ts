import type { IncomingMessage, ServerResponse } from "node:http";
import app, { ensureReady } from "../server/src/app.js";

/**
 * Point d'entrée Vercel : toutes les routes `/api/*` sont réécrites vers cette fonction
 * (voir vercel.json) et servies par le backend Express + MySQL de `server/`.
 *
 * Nécessite la variable d'environnement Vercel `NODEJS_HELPERS=0` pour qu'Express lise
 * lui-même le corps des requêtes (indispensable à la signature du webhook Stripe).
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    await ensureReady();
  } catch (error) {
    console.error("❌ MySQL schema check failed:", error instanceof Error ? error.message : error);
  }
  (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
