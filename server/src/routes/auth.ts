import { Router } from "express";
import bcrypt from "bcryptjs";
import { query, queryOne } from "../lib/db.js";
import { generateToken, authMiddleware, AuthRequest } from "../middleware/auth.js";
import { createHash, randomBytes, randomUUID } from "crypto";
import { resolveFrontendOrigin, sendMail } from "../lib/mailer.js";
import { buildResetPasswordEmail, buildVerifyEmail } from "../emails/auth.js";
import { isSuperAdminAccount } from "../lib/superAdmin.js";

const router = Router();

type Headers = Record<string, string | string[] | undefined>;
type TokenType = "verify" | "reset";

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Crée un lien à usage unique (seul le hash est stocké) et invalide les précédents du même type. */
async function createAuthToken(userId: string, type: TokenType, ttlMs: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await query("UPDATE auth_tokens SET used_at = NOW() WHERE user_id = ? AND type = ? AND used_at IS NULL", [userId, type]);
  await query("INSERT INTO auth_tokens (id, user_id, type, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)", [
    randomUUID(),
    userId,
    type,
    hashToken(token),
    new Date(Date.now() + ttlMs),
  ]);
  return token;
}

/** Consomme un lien (une seule fois, avant expiration) et renvoie l'utilisateur concerné. */
async function consumeAuthToken(token: string, type: TokenType): Promise<string | null> {
  const hash = hashToken(token);
  const result = (await query(
    "UPDATE auth_tokens SET used_at = NOW() WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > NOW()",
    [hash, type],
  )) as { affectedRows?: number };
  if (!result?.affectedRows) return null;
  const row = (await queryOne("SELECT user_id FROM auth_tokens WHERE token_hash = ?", [hash])) as { user_id: string } | null;
  return row?.user_id ?? null;
}

async function sendVerificationEmail(userId: string, email: string, headers: Headers): Promise<void> {
  const origin = resolveFrontendOrigin(headers);
  if (!origin) throw new Error("Unable to resolve app origin");
  const token = await createAuthToken(userId, "verify", VERIFY_TTL_MS);
  const mail = buildVerifyEmail(`${origin}/verify-email?token=${token}`);
  await sendMail({ to: email, ...mail });
  console.log(`📧 Verification email sent to ${email}`);
}

function userPayload(
  row: { id: string; email: string; display_name: string | null; email_verified_at?: unknown },
  extra: { isSuperAdmin?: boolean; impersonatedBy?: string | null } = {},
) {
  return {
    id: row.id,
    email: row.email,
    name: row.display_name,
    emailVerified: Boolean(row.email_verified_at),
    isSuperAdmin: Boolean(extra.isSuperAdmin),
    impersonatedBy: extra.impersonatedBy ?? null,
  };
}

router.post("/register", async (req, res) => {
  try {
    const { email, password, name, phone } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    const existing = await queryOne("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) {
      return res.status(400).json({ error: "Email already exists" });
    }

    const userId = randomUUID();
    const hashedPassword = await bcrypt.hash(password, 10);

    await query(
      "INSERT INTO users (id, email, password, display_name, created_at) VALUES (?, ?, ?, ?, NOW())",
      [userId, email, hashedPassword, name || email.split("@")[0]]
    );

    // Create default org
    const orgId = randomUUID();
    await query(
      "INSERT INTO orgs (id, name, created_by, created_at) VALUES (?, ?, ?, NOW())",
      [orgId, "Mon organisation", userId]
    );

    // Add membership
    await query(
      "INSERT INTO memberships (id, org_id, user_id, role, created_at) VALUES (?, ?, ?, ?, NOW())",
      [randomUUID(), orgId, userId, "owner"]
    );

    // Update default org in profile
    await query(
      "INSERT INTO profiles (id, role, default_org_id, full_name, phone, phone_verified_at, created_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW()) ON DUPLICATE KEY UPDATE default_org_id = ?",
      [userId, "user", orgId, name || null, typeof phone === "string" && phone.trim() ? phone.trim() : null, orgId]
    );

    // L'adresse doit être confirmée avant d'accéder à l'onboarding : on envoie le lien tout de suite.
    try {
      await sendVerificationEmail(userId, email, req.headers);
    } catch (mailError) {
      console.error("❌ verification email:", mailError);
    }

    const token = generateToken(userId, email);
    res.json({ token, user: { id: userId, email, name: name || email.split("@")[0], emailVerified: false } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    const user = await queryOne("SELECT id, email, password, display_name, email_verified_at FROM users WHERE email = ?", [
      email,
    ]) as any;
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = generateToken(user.id, user.email);
    await query("UPDATE users SET last_login_at = NOW() WHERE id = ?", [user.id]).catch(() => null);
    res.json({ token, user: userPayload(user, { isSuperAdmin: await isSuperAdminAccount(user.id, user.email) }) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

router.get("/validate", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;

    // Fetch full user data
    const userData = await queryOne(
      "SELECT id, email, display_name, email_verified_at FROM users WHERE id = ?",
      [user.id]
    ) as any;

    if (!userData) {
      return res.status(401).json({ error: "User not found" });
    }

    // Session de prise en main : on indique qui l'a ouverte, et elle n'a jamais les droits super admin.
    let impersonatedBy: string | null = null;
    if (user.imp) {
      const admin = (await queryOne("SELECT email FROM users WHERE id = ?", [user.imp])) as { email?: string } | null;
      impersonatedBy = admin?.email ?? "super admin";
    }
    const isSuperAdmin = !user.imp && (await isSuperAdminAccount(userData.id, userData.email));
    res.json(userPayload(userData, { isSuperAdmin, impersonatedBy }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Validation failed" });
  }
});

// Mise à jour de l'e-mail et/ou du mot de passe de l'utilisateur connecté
router.post("/update", authMiddleware, async (req, res) => {
  try {
    if ((req as AuthRequest).user?.imp) {
      return res.status(403).json({ error: "Modification des identifiants impossible pendant une prise en main." });
    }
    const user = (req as AuthRequest).user!;
    const { email, password } = req.body ?? {};

    if (typeof email === "string" && email.trim()) {
      const nextEmail = email.trim().toLowerCase();
      const taken = await queryOne("SELECT id FROM users WHERE email = ? AND id <> ?", [nextEmail, user.id]);
      if (taken) return res.status(400).json({ error: "Email already exists" });
      const current = (await queryOne("SELECT email FROM users WHERE id = ?", [user.id])) as { email: string } | null;
      if (current?.email.toLowerCase() !== nextEmail) {
        // Nouvelle adresse : elle doit être confirmée à son tour.
        await query("UPDATE users SET email = ?, email_verified_at = NULL WHERE id = ?", [nextEmail, user.id]);
        await sendVerificationEmail(user.id, nextEmail, req.headers).catch((e) => console.error("❌ verification email:", e));
      }
    }

    if (typeof password === "string" && password) {
      if (password.length < 6) return res.status(400).json({ error: "Password too short" });
      await query("UPDATE users SET password = ? WHERE id = ?", [await bcrypt.hash(password, 10), user.id]);
    }

    const userData = (await queryOne("SELECT id, email, display_name, email_verified_at FROM users WHERE id = ?", [user.id])) as any;
    const token = generateToken(userData.id, userData.email);
    res.json({ token, user: userPayload(userData, { isSuperAdmin: await isSuperAdminAccount(userData.id, userData.email) }) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Update failed" });
  }
});

// Confirmation de l'adresse e-mail (lien reçu à l'inscription)
router.post("/verify-email", async (req, res) => {
  try {
    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    if (!token) return res.status(400).json({ error: "Lien de confirmation invalide." });
    const userId = await consumeAuthToken(token, "verify");
    if (!userId) return res.status(400).json({ error: "Ce lien de confirmation est invalide ou a expiré." });
    await query("UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?", [userId]);
    const userData = (await queryOne("SELECT id, email, display_name, email_verified_at FROM users WHERE id = ?", [userId])) as any;
    res.json({ token: generateToken(userData.id, userData.email), user: userPayload(userData, { isSuperAdmin: await isSuperAdminAccount(userData.id, userData.email) }) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Verification failed" });
  }
});

// Renvoi du lien de confirmation (utilisateur connecté, non confirmé)
router.post("/resend-verification", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const userData = (await queryOne("SELECT id, email, email_verified_at FROM users WHERE id = ?", [user.id])) as any;
    if (!userData) return res.status(404).json({ error: "User not found" });
    if (userData.email_verified_at) return res.json({ ok: true, alreadyVerified: true });
    const last = (await queryOne(
      "SELECT created_at FROM auth_tokens WHERE user_id = ? AND type = 'verify' ORDER BY created_at DESC LIMIT 1",
      [user.id],
    )) as { created_at: Date } | null;
    if (last && Date.now() - new Date(last.created_at).getTime() < RESEND_COOLDOWN_MS) {
      return res.status(429).json({ error: "Patientez une minute avant de renvoyer l'e-mail." });
    }
    await sendVerificationEmail(userData.id, userData.email, req.headers);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Impossible d'envoyer l'e-mail pour le moment." });
  }
});

// Mot de passe oublié : répond toujours OK (ne révèle pas si le compte existe)
router.post("/forgot-password", async (req, res) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    if (!email) return res.status(400).json({ error: "Email required" });
    const userData = (await queryOne("SELECT id, email FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1", [email])) as
      | { id: string; email: string }
      | null;
    if (userData) {
      const origin = resolveFrontendOrigin(req.headers);
      if (!origin) throw new Error("Unable to resolve app origin");
      const token = await createAuthToken(userData.id, "reset", RESET_TTL_MS);
      await sendMail({ to: userData.email, ...buildResetPasswordEmail(`${origin}/auth/reset-password?token=${token}`) });
      console.log(`📧 Password reset email sent to ${userData.email}`);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Impossible d'envoyer l'e-mail pour le moment." });
  }
});

// Nouveau mot de passe via le lien reçu par e-mail
router.post("/reset-password", async (req, res) => {
  try {
    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
    if (!token) return res.status(400).json({ error: "Lien invalide." });
    if (newPassword.length < 8) return res.status(400).json({ error: "Le mot de passe doit contenir au moins 8 caractères." });
    const userId = await consumeAuthToken(token, "reset");
    if (!userId) return res.status(400).json({ error: "Ce lien est invalide ou a expiré. Refaites une demande." });
    // Cliquer sur le lien prouve aussi l'accès à la boîte mail.
    await query("UPDATE users SET password = ?, email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?", [
      await bcrypt.hash(newPassword, 10),
      userId,
    ]);
    const userData = (await queryOne("SELECT id, email, display_name, email_verified_at FROM users WHERE id = ?", [userId])) as any;
    res.json({ token: generateToken(userData.id, userData.email), user: userPayload(userData, { isSuperAdmin: await isSuperAdminAccount(userData.id, userData.email) }) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Reset failed" });
  }
});

export default router;
