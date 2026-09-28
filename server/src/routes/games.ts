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

    if (!orgId) {
      return res.status(400).json({ error: "orgId is required" });
    }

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

    res.status(201).json({ id: gameId, name: name || "New Game", orgId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create game" });
  }
});

// Get single game (authenticated)
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { id } = req.params;

    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ?`,
      [id, user.id]
    ) as any;

    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }

    // Fetch latest config
    const config = await queryOne(
      "SELECT data FROM configs WHERE game_id = ? ORDER BY version DESC LIMIT 1",
      [id]
    ) as any;

    // Fetch prizes
    const prizes = await query(
      "SELECT id, label, value, emoji, probability, quantity FROM prizes WHERE game_id = ? AND is_active = true ORDER BY created_at ASC",
      [id]
    );

    res.json({
      ...game,
      config: config ? JSON.parse(config.data) : null,
      prizes,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load game" });
  }
});

// Delete game (authenticated)
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { id } = req.params;

    // Verify user owns this game's org
    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ? AND m.role = 'owner'`,
      [id, user.id]
    ) as any;

    if (!game) {
      return res.status(403).json({ error: "Not authorized to delete this game" });
    }

    // Soft delete by marking inactive
    await query("UPDATE games SET is_active = false WHERE id = ?", [id]);

    res.json({ success: true, message: "Game deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete game" });
  }
});

// Save game configuration (authenticated)
router.post("/:id/config", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { id } = req.params;
    const { data } = req.body;

    if (!data) {
      return res.status(400).json({ error: "config data is required" });
    }

    // Verify user has access to this game
    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ?`,
      [id, user.id]
    ) as any;

    if (!game) {
      return res.status(403).json({ error: "Not authorized" });
    }

    // Get latest version
    const latestVersion = await queryOne(
      "SELECT version FROM configs WHERE game_id = ? ORDER BY version DESC LIMIT 1",
      [id]
    ) as any;

    const nextVersion = (latestVersion?.version || 0) + 1;

    // Insert new config
    await query(
      "INSERT INTO configs (id, game_id, version, data, created_at) VALUES (?, ?, ?, ?, NOW())",
      [randomUUID(), id, nextVersion, JSON.stringify(data)]
    );

    res.json({ success: true, version: nextVersion });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save config" });
  }
});

// Get game prizes (authenticated)
router.get("/:id/prizes", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { id } = req.params;

    // Verify user has access to this game
    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ?`,
      [id, user.id]
    ) as any;

    if (!game) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const prizes = await query(
      "SELECT id, label, value, emoji, probability, quantity FROM prizes WHERE game_id = ? AND is_active = true ORDER BY created_at ASC",
      [id]
    );

    res.json(prizes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load prizes" });
  }
});

// Save game prizes (authenticated)
router.post("/:id/prizes", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { id } = req.params;
    const { prizes } = req.body;

    if (!Array.isArray(prizes)) {
      return res.status(400).json({ error: "prizes must be an array" });
    }

    // Verify user has access to this game
    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ?`,
      [id, user.id]
    ) as any;

    if (!game) {
      return res.status(403).json({ error: "Not authorized" });
    }

    // Mark all existing prizes as inactive
    await query("UPDATE prizes SET is_active = false WHERE game_id = ?", [id]);

    // Insert new prizes
    for (const prize of prizes) {
      await query(
        "INSERT INTO prizes (id, game_id, label, value, emoji, probability, quantity, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, true, NOW())",
        [randomUUID(), id, prize.label, prize.value, prize.emoji, prize.probability, prize.quantity]
      );
    }

    res.json({ success: true, count: prizes.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save prizes" });
  }
});

// Get game actions (authenticated)
router.get("/:id/actions", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { id } = req.params;

    // Verify user has access to this game
    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ?`,
      [id, user.id]
    ) as any;

    if (!game) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const actions = await query(
      "SELECT id, `key` as source, url as target FROM actions WHERE org_id = ? AND enabled = true ORDER BY created_at ASC",
      [game.org_id]
    );

    res.json(actions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load actions" });
  }
});

// Save game actions (authenticated)
router.post("/:id/actions", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { id } = req.params;
    const { actions } = req.body;

    if (!Array.isArray(actions)) {
      return res.status(400).json({ error: "actions must be an array" });
    }

    // Verify user has access to this game
    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ?`,
      [id, user.id]
    ) as any;

    if (!game) {
      return res.status(403).json({ error: "Not authorized" });
    }

    // Disable all existing actions for this org
    await query("UPDATE actions SET enabled = false WHERE org_id = ?", [game.org_id]);

    // Insert new actions
    for (const action of actions) {
      const existing = await queryOne(
        "SELECT id FROM actions WHERE org_id = ? AND `key` = ?",
        [game.org_id, action.source]
      );

      if (existing) {
        await query(
          "UPDATE actions SET url = ?, enabled = true WHERE org_id = ? AND `key` = ?",
          [action.target, game.org_id, action.source]
        );
      } else {
        await query(
          "INSERT INTO actions (id, org_id, `key`, url, enabled, created_at) VALUES (?, ?, ?, ?, true, NOW())",
          [randomUUID(), game.org_id, action.source, action.target]
        );
      }
    }

    res.json({ success: true, count: actions.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save actions" });
  }
});

export default router;
