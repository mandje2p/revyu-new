import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { randomBytes, randomUUID } from "crypto";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, type AuthRequest } from "../middleware/auth.js";
import { normalizeOrigin, resolveFrontendOrigin } from "../lib/mailer.js";
import {
  GOOGLE_BUSINESS_SCOPE,
  GoogleBusinessError,
  deleteConnection,
  isGoogleBusinessEnabled,
  listLocations,
  listReviews,
  loadConnection,
  pickDefaultLocation,
  publishReply,
  readClientId,
  readClientSecret,
  saveConnection,
  saveLocation,
} from "../lib/googleBusiness.js";
import { resolveOrgId } from "./reviewReplies.js";

/**
 * Fiche Google Business Profile du commerçant : connexion OAuth, choix de l'établissement,
 * lecture des avis et publication des réponses validées dans Nina.
 */
const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-key-change-me";
const RETURN_PATH = "/google-reviews";

function firstHeader(value: string | string[] | undefined): string | undefined {
  return (Array.isArray(value) ? value[0] : value)?.split(",")[0]?.trim();
}

/** URL de retour déclarée dans la console Google Cloud (« URI de redirection autorisés »). */
function resolveRedirectUri(req: Request): string {
  const configured = process.env.GOOGLE_BUSINESS_REDIRECT_URI?.trim();
  if (configured) return configured;
  const proto = firstHeader(req.headers["x-forwarded-proto"]) ?? req.protocol;
  const host = firstHeader(req.headers["x-forwarded-host"]) ?? req.get("host");
  return `${proto}://${host}/api/google-business/callback`;
}

function sendError(res: Response, error: unknown, fallback: string) {
  if (error instanceof GoogleBusinessError) return res.status(error.status).json({ error: error.message });
  console.error(`❌ google-business: ${fallback}`, error);
  return res.status(500).json({ error: fallback });
}

async function orgIdOf(req: Request): Promise<string | null> {
  return resolveOrgId((req as AuthRequest).user!.id);
}

async function orgPlaceId(orgId: string): Promise<string | null> {
  const row = await queryOne<{ data: unknown }>(
    "SELECT data FROM configs WHERE org_id = ? AND `key` = 'orgConfigs' ORDER BY version DESC, created_at DESC LIMIT 1",
    [orgId],
  );
  let data = row?.data;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      data = null;
    }
  }
  const placeId = data && typeof data === "object" ? (data as { placeId?: unknown }).placeId : null;
  return typeof placeId === "string" && placeId.trim() ? placeId.trim() : null;
}

router.get("/google-business/status", authMiddleware, async (req, res) => {
  if (!isGoogleBusinessEnabled()) return res.json({ enabled: false, connected: false });
  try {
    const orgId = await orgIdOf(req);
    const connection = orgId ? await loadConnection(orgId) : null;
    res.json({
      enabled: true,
      connected: Boolean(connection),
      googleEmail: connection?.googleEmail ?? null,
      location: connection?.locationName ? { name: connection.locationName, title: connection.locationTitle } : null,
    });
  } catch (error) {
    sendError(res, error, "Impossible de lire la connexion Google.");
  }
});

/** URL d'autorisation Google : le front y redirige le navigateur. */
router.post("/google-business/connect", authMiddleware, async (req, res) => {
  if (!isGoogleBusinessEnabled()) return res.status(503).json({ error: "La connexion à Google Business Profile n'est pas encore disponible." });
  const orgId = await orgIdOf(req);
  if (!orgId) return res.status(400).json({ error: "Établissement introuvable." });
  const origin = resolveFrontendOrigin({ origin: normalizeOrigin((req.body ?? {}).origin) ?? undefined, referer: req.headers.referer });
  const state = jwt.sign({ orgId, userId: (req as AuthRequest).user!.id, origin, nonce: randomBytes(12).toString("hex") }, JWT_SECRET, {
    expiresIn: "10m",
  });
  const params = new URLSearchParams({
    client_id: readClientId() ?? "",
    redirect_uri: resolveRedirectUri(req),
    response_type: "code",
    scope: `openid email ${GOOGLE_BUSINESS_SCOPE}`,
    // offline + consent : Google renvoie un jeton de rafraîchissement, nécessaire aux réponses automatiques.
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
});

router.get("/google-business/callback", async (req, res) => {
  let state: { orgId: string; userId: string; origin: string | null };
  try {
    state = jwt.verify(String(req.query.state ?? ""), JWT_SECRET) as typeof state;
  } catch {
    return res.redirect(302, `${resolveFrontendOrigin({ referer: req.headers.referer }) ?? ""}${RETURN_PATH}?gbp=error`);
  }
  const back = (status: string) => res.redirect(302, `${state.origin ?? ""}${RETURN_PATH}?gbp=${status}`);
  if (req.query.error || typeof req.query.code !== "string") return back("cancelled");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: req.query.code,
        client_id: readClientId() ?? "",
        client_secret: readClientSecret() ?? "",
        redirect_uri: resolveRedirectUri(req),
        grant_type: "authorization_code",
      }),
    });
    const tokens = (await tokenResponse.json()) as { access_token?: string; refresh_token?: string; scope?: string; error?: string };
    if (!tokenResponse.ok || !tokens.access_token) {
      console.error("❌ google-business token:", tokens.error);
      return back("error");
    }
    // Case « Gérer vos fiches d'établissement » décochée sur l'écran Google.
    if (!tokens.scope?.split(" ").includes(GOOGLE_BUSINESS_SCOPE)) return back("scope");
    if (!tokens.refresh_token) return back("error");

    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = (await profileResponse.json().catch(() => ({}))) as { email?: string };

    await saveConnection({ orgId: state.orgId, userId: state.userId, googleEmail: profile.email ?? null, refreshToken: tokens.refresh_token });

    // Relie directement l'établissement quand il n'y a pas d'ambiguïté.
    const connection = await loadConnection(state.orgId);
    if (connection) {
      const locations = await listLocations(connection).catch(() => []);
      const location = pickDefaultLocation(locations, await orgPlaceId(state.orgId));
      if (location) await saveLocation(state.orgId, location);
    }
    return back("connected");
  } catch (error) {
    console.error("❌ google-business callback:", error);
    return back("error");
  }
});

router.get("/google-business/locations", authMiddleware, async (req, res) => {
  try {
    const orgId = await orgIdOf(req);
    const connection = orgId ? await loadConnection(orgId) : null;
    if (!connection) return res.status(404).json({ error: "Aucune fiche Google connectée." });
    res.json({ locations: await listLocations(connection) });
  } catch (error) {
    sendError(res, error, "Impossible de lister vos établissements Google.");
  }
});

router.post("/google-business/location", authMiddleware, async (req, res) => {
  try {
    const orgId = await orgIdOf(req);
    const connection = orgId ? await loadConnection(orgId) : null;
    if (!orgId || !connection) return res.status(404).json({ error: "Aucune fiche Google connectée." });
    const locationName = String((req.body ?? {}).locationName ?? "");
    // Seul un établissement auquel ce compte Google a accès peut être relié.
    const location = (await listLocations(connection)).find((item) => item.locationName === locationName);
    if (!location) return res.status(400).json({ error: "Établissement introuvable sur ce compte Google." });
    await saveLocation(orgId, location);
    res.json({ ok: true, location: { name: location.locationName, title: location.title } });
  } catch (error) {
    sendError(res, error, "Impossible de relier l'établissement.");
  }
});

router.get("/google-business/reviews", authMiddleware, async (req, res) => {
  try {
    const orgId = await orgIdOf(req);
    const connection = orgId ? await loadConnection(orgId) : null;
    if (!connection) return res.status(404).json({ error: "Aucune fiche Google connectée." });
    res.json(await listReviews(connection));
  } catch (error) {
    sendError(res, error, "Impossible de charger les avis Google.");
  }
});

router.post("/google-business/reviews/:reviewId/reply", authMiddleware, async (req, res) => {
  try {
    const orgId = await orgIdOf(req);
    const connection = orgId ? await loadConnection(orgId) : null;
    if (!orgId || !connection) return res.status(404).json({ error: "Aucune fiche Google connectée." });
    const body = (req.body ?? {}) as Record<string, unknown>;
    const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 4000) : "";
    if (!comment) return res.status(400).json({ error: "La réponse est vide." });
    const reviewId = req.params.reviewId;
    await publishReply(connection, reviewId, comment);
    await query(
      `INSERT INTO review_replies (id, org_id, review_id, reply, source) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE reply = VALUES(reply), source = VALUES(source), created_at = CURRENT_TIMESTAMP`,
      [randomUUID(), orgId, reviewId, comment, body.source === "ai" ? "ai" : "manual"],
    );
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, "Impossible de publier la réponse sur Google.");
  }
});

router.delete("/google-business/connection", authMiddleware, async (req, res) => {
  try {
    const orgId = await orgIdOf(req);
    if (orgId) await deleteConnection(orgId);
    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, "Impossible de déconnecter la fiche Google.");
  }
});

export default router;
