import { Router, type Request } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes } from "crypto";
import { query, queryOne } from "../lib/db.js";
import { generateToken } from "../middleware/auth.js";
import { normalizeOrigin, resolveFrontendOrigin } from "../lib/mailer.js";
import { createUserAccount } from "../lib/accounts.js";

/**
 * Connexion / inscription « Continuer avec Google » (OAuth 2.0, flux « authorization code » côté serveur).
 *
 * 1. Le front redirige vers `GET /api/auth/google/start?origin=<origine du front>`.
 * 2. Google renvoie vers `GET /api/auth/google/callback` : on échange le code, on lit le profil Google,
 *    on retrouve (google_id puis email) ou on crée le compte, puis on redirige vers
 *    `<origine>/auth/callback#token=…` (le jeton passe dans le fragment : jamais envoyé à un serveur).
 *
 * Variables d'environnement : `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` (alias acceptés :
 * `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET`, `VITE_GOOGLE_CLIENT_ID`), et en option
 * `GOOGLE_REDIRECT_URI` (par défaut `<origine de l'API>/api/auth/google/callback`).
 */
const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-key-change-me";
const STATE_TTL = "10m";
const FRONT_CALLBACK_PATH = "/auth/callback";

function env(...names: string[]): string | null {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return null;
}

const readClientId = () => env("GOOGLE_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_ID", "VITE_GOOGLE_CLIENT_ID");
const readClientSecret = () => env("GOOGLE_CLIENT_SECRET", "GOOGLE_OAUTH_CLIENT_SECRET");

function firstHeader(value: string | string[] | undefined): string | undefined {
  return (Array.isArray(value) ? value[0] : value)?.split(",")[0]?.trim();
}

/** URL de retour enregistrée chez Google : doit correspondre exactement à celle de la console Google Cloud. */
function resolveRedirectUri(req: Request): string {
  const configured = env("GOOGLE_REDIRECT_URI");
  if (configured) return configured;
  const proto = firstHeader(req.headers["x-forwarded-proto"]) ?? req.protocol;
  const host = firstHeader(req.headers["x-forwarded-host"]) ?? req.get("host");
  return `${proto}://${host}/api/auth/google/callback`;
}

/** Origine du front où renvoyer l'utilisateur : uniquement une origine autorisée (sinon le domaine de prod). */
function resolveReturnOrigin(req: Request, requested: unknown): string | null {
  const candidate = normalizeOrigin(requested) ?? undefined;
  return resolveFrontendOrigin({ origin: candidate, referer: req.headers.referer });
}

function redirectToFront(res: import("express").Response, origin: string | null, params: Record<string, string>): void {
  const fragment = new URLSearchParams(params).toString();
  res.redirect(302, `${origin ?? ""}${FRONT_CALLBACK_PATH}#${fragment}`);
}

type GoogleProfile = { sub: string; email?: string; email_verified?: boolean; name?: string };

router.get("/start", (req, res) => {
  const origin = resolveReturnOrigin(req, req.query.origin);
  const clientId = readClientId();
  if (!clientId || !readClientSecret()) {
    console.error("❌ Google OAuth : GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET manquants");
    return redirectToFront(res, origin, { error: "google_not_configured" });
  }

  const state = jwt.sign({ origin, nonce: randomBytes(12).toString("hex") }, JWT_SECRET, { expiresIn: STATE_TTL });
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: resolveRedirectUri(req),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  res.redirect(302, `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get("/callback", async (req, res) => {
  let origin: string | null = null;
  try {
    const state = jwt.verify(String(req.query.state ?? ""), JWT_SECRET) as { origin?: string | null };
    origin = state.origin ?? null;
  } catch {
    return redirectToFront(res, resolveReturnOrigin(req, null), { error: "google_state" });
  }

  if (req.query.error || typeof req.query.code !== "string") {
    // L'utilisateur a fermé / refusé la fenêtre Google.
    return redirectToFront(res, origin, { error: "google_cancelled" });
  }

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
    const tokens = (await tokenResponse.json()) as { access_token?: string; error?: string; error_description?: string };
    if (!tokenResponse.ok || !tokens.access_token) {
      console.error("❌ Google OAuth token:", tokens.error, tokens.error_description);
      return redirectToFront(res, origin, { error: "google_failed" });
    }

    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = (await profileResponse.json()) as GoogleProfile;
    const email = profile.email?.trim().toLowerCase();
    if (!profileResponse.ok || !profile.sub || !email || profile.email_verified !== true) {
      return redirectToFront(res, origin, { error: "google_email" });
    }

    let isNew = false;
    let user = (await queryOne("SELECT id, email FROM users WHERE google_id = ?", [profile.sub])) as { id: string; email: string } | null;
    if (!user) {
      user = (await queryOne("SELECT id, email FROM users WHERE LOWER(email) = ?", [email])) as { id: string; email: string } | null;
      if (user) {
        // Compte existant avec la même adresse (vérifiée par Google) : on le relie à Google.
        await query("UPDATE users SET google_id = ?, email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?", [profile.sub, user.id]);
      }
    }
    if (!user) {
      // Mot de passe aléatoire : le compte pourra en définir un via « Mot de passe oublié ».
      const { userId } = await createUserAccount({
        email,
        passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
        name: profile.name ?? null,
        emailVerified: true,
        googleId: profile.sub,
      });
      user = { id: userId, email };
      isNew = true;
    }

    await query("UPDATE users SET last_login_at = NOW() WHERE id = ?", [user.id]).catch(() => null);
    return redirectToFront(res, origin, { token: generateToken(user.id, user.email), ...(isNew ? { new: "1" } : {}) });
  } catch (error) {
    console.error("❌ Google OAuth callback:", error);
    return redirectToFront(res, origin, { error: "google_failed" });
  }
});

export default router;
