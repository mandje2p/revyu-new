import { Router } from "express";
import { LOYALTY_API_BASE, LOYALTY_COOKIE, loyaltyAccessOf, loyaltyAccountOf } from "../lib/loyalty.js";

/**
 * Pont de session de la Fidélité : les écrans de loyalty-kit appellent /api/loyalty avec les cookies du navigateur,
 * alors que Nina envoie son jeton dans l'en-tête Authorization. Cette route recopie le jeton dans un cookie
 * HttpOnly limité à /api/loyalty (vérifié à nouveau à chaque appel) et dit si le compte est bloqué.
 */
const router = Router();
const MAX_AGE = 7 * 24 * 3600;

function cookie(value: string, maxAge: number, secure: boolean): string {
  return `${LOYALTY_COOKIE}=${encodeURIComponent(value)}; Path=${LOYALTY_API_BASE}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

router.post("/loyalty-session", async (req, res) => {
  const token = req.headers.authorization?.split(" ")[1];
  const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
  try {
    const access = await loyaltyAccessOf(token);
    if (!access || !token) {
      res.setHeader("Set-Cookie", cookie("", 0, secure));
      return res.status(401).json({ error: "Session expirée" });
    }
    res.setHeader("Set-Cookie", cookie(token, MAX_AGE, secure));
    if (access.blocked) return res.json({ blocked: true, role: access.role });
    const account = await loyaltyAccountOf(access.orgId);
    res.json({ blocked: false, role: access.role, slug: account.slug, cardPrefix: account.cardPrefix });
  } catch (error) {
    console.error("❌ loyalty-session:", error);
    res.status(500).json({ error: "Fidélité indisponible" });
  }
});

router.delete("/loyalty-session", (req, res) => {
  res.setHeader("Set-Cookie", cookie("", 0, req.secure || req.headers["x-forwarded-proto"] === "https"));
  res.status(204).end();
});

export default router;
