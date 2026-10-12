import { Router } from "express";
import { runWeeklyRecap } from "../lib/weeklyRecap.js";

/** Tâches planifiées (Vercel Cron). Vercel envoie `Authorization: Bearer $CRON_SECRET`. */
const router = Router();

/** Récap hebdo des avis. `?email=...` : test, n'envoie que le récap de ce compte. */
router.get("/cron/weekly-recap", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: "Unauthorized" });
  const onlyEmail = typeof req.query.email === "string" && req.query.email.trim() ? req.query.email.trim() : undefined;
  try {
    res.json(await runWeeklyRecap({ onlyEmail }));
  } catch (error) {
    console.error("❌ cron/weekly-recap:", error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Échec" });
  }
});

export default router;
