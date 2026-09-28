import { Router } from "express";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";
import { randomUUID } from "crypto";

const router = Router();

// Save game config (authenticated)
router.post("/:gameId/config", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { gameId } = req.params;
    const configData = req.body;

    // Verify user owns this game's org
    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ?`,
      [gameId, user.id]
    ) as any;

    if (!game) {
      return res.status(404).json({ error: "Game not found or not authorized" });
    }

    // Get current version
    const latestConfig = await queryOne(
      "SELECT version FROM configs WHERE game_id = ? ORDER BY version DESC LIMIT 1",
      [gameId]
    ) as any;

    const newVersion = (latestConfig?.version || 0) + 1;
    const configId = randomUUID();

    await query(
      "INSERT INTO configs (id, org_id, game_id, version, data, created_at) VALUES (?, ?, ?, ?, ?, NOW())",
      [configId, game.org_id, gameId, newVersion, JSON.stringify(configData)]
    );

    res.status(201).json({
      id: configId,
      gameId,
      version: newVersion,
      data: configData,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save config" });
  }
});

// Get latest config for game (authenticated)
router.get("/:gameId/config", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { gameId } = req.params;

    // Verify user owns this game's org
    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ?`,
      [gameId, user.id]
    ) as any;

    if (!game) {
      return res.status(404).json({ error: "Game not found or not authorized" });
    }

    const config = await queryOne(
      "SELECT id, version, data FROM configs WHERE game_id = ? ORDER BY version DESC LIMIT 1",
      [gameId]
    ) as any;

    if (!config) {
      return res.status(404).json({ error: "No config found" });
    }

    res.json({
      id: config.id,
      gameId,
      version: config.version,
      data: JSON.parse(config.data),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load config" });
  }
});

export default router;
