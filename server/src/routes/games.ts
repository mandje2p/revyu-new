import { Router } from "express";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";
import { randomUUID } from "crypto";

const router = Router();

// Get public game payload (no auth needed - for game links)
router.get("/public/:gameId", async (req, res) => {
  try {
    const { gameId } = req.params;

    const game = await queryOne(
      "SELECT g.*, c.data as config FROM games g LEFT JOIN configs c ON g.id = c.game_id WHERE g.id = ? AND g.is_active = true ORDER BY c.version DESC LIMIT 1",
      [gameId]
    ) as any;

    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }

    const prizes = await query(
      "SELECT id, CAST(label AS CHAR) as name, value, probability, quantity as stockInitial FROM prizes WHERE game_id = ? AND is_active = true ORDER BY created_at ASC",
      [gameId]
    );

    const actions = await query(
      "SELECT id, `key` as source, '' as target FROM actions WHERE org_id = ? AND enabled = true AND `key` IN ('google', 'instagram', 'tiktok', 'facebook', 'tripadvisor') ORDER BY created_at ASC",
      [game.org_id]
    );

    const config = game.config ? JSON.parse(game.config) : {};

    res.json({
      gameId: game.id,
      name: game.name,
      theme: config.theme || {},
      branding: config.branding || {},
      display: config.display || {},
      wheel: config.wheel || {},
      prizes,
      actions,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load game" });
  }
});

// Get all games for user's org (authenticated)
router.get("/", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const games = await query(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE m.user_id = ? ORDER BY g.created_at DESC`,
      [user.id]
    );
    res.json(games);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load games" });
  }
});

// Create game (authenticated)
router.post("/", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { name, orgId } = req.body;

    // Verify user is member of org
    const membership = await queryOne(
      "SELECT * FROM memberships WHERE org_id = ? AND user_id = ?",
      [orgId, user.id]
    );
    if (!membership) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const gameId = randomUUID();
    await query(
      "INSERT INTO games (id, org_id, name, kind, is_active, created_at) VALUES (?, ?, ?, 'fortune_wheel', true, NOW())",
      [gameId, orgId, name || "New Game"]
    );

    res.json({ id: gameId, name: name || "New Game" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create game" });
  }
});

export default router;
