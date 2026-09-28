import { Router } from "express";
import bcrypt from "bcryptjs";
import { query, queryOne } from "../lib/db.js";
import { generateToken, authMiddleware, AuthRequest } from "../middleware/auth.js";
import { randomUUID } from "crypto";

const router = Router();

router.post("/register", async (req, res) => {
  try {
    const { email, password, name } = req.body;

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
      "INSERT INTO profiles (id, role, default_org_id, created_at) VALUES (?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE default_org_id = ?",
      [userId, "user", orgId, orgId]
    );

    const token = generateToken(userId, email);
    res.json({ token, user: { id: userId, email, name: name || email.split("@")[0] } });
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

    const user = await queryOne("SELECT id, password, display_name FROM users WHERE email = ?", [
      email,
    ]) as any;
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = generateToken(user.id, email);
    res.json({ token, user: { id: user.id, email, name: user.display_name } });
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
      "SELECT id, email, display_name FROM users WHERE id = ?",
      [user.id]
    ) as any;

    if (!userData) {
      return res.status(401).json({ error: "User not found" });
    }

    res.json({
      id: userData.id,
      email: userData.email,
      name: userData.display_name,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Validation failed" });
  }
});

export default router;
