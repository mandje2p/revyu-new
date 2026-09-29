import { Router } from "express";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";
import { randomUUID } from "crypto";

const router = Router();

// Record a spin (authenticated or public)
router.post("/:gameId/spins", async (req, res) => {
  try {
    const { gameId } = req.params;
    const { player_id, prize_index, metadata } = req.body;

    if (!player_id) {
      return res.status(400).json({ error: "player_id is required" });
    }

    // Verify game exists
    const game = await queryOne("SELECT id, org_id FROM games WHERE id = ? AND is_active = true", [
      gameId,
    ]) as any;

    if (!game) {
      return res.status(404).json({ error: "Game not found" });
    }

    // Verify player exists in org
    const player = await queryOne("SELECT id FROM players WHERE id = ? AND org_id = ?", [
      player_id,
      game.org_id,
    ]);

    if (!player) {
      return res.status(404).json({ error: "Player not found" });
    }

    const spinId = randomUUID();
    await query(
      "INSERT INTO spins (id, org_id, game_id, player_id, prize_index, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())",
      [spinId, game.org_id, gameId, player_id, prize_index ?? null, JSON.stringify(metadata || {})]
    );

    // If prize_index is provided, create a win record
    if (prize_index !== undefined && prize_index !== null) {
      // Get the prize at this index
      const prizes = (await query(
        "SELECT id FROM prizes WHERE game_id = ? AND is_active = true ORDER BY position ASC, created_at ASC, id ASC",
        [gameId]
      )) as any[];

      if (prizes && prizes[prize_index]) {
        const prizeId = prizes[prize_index].id;
        const winId = randomUUID();
        const redemptionCode = generateRedemptionCode();

        await query(
          "INSERT INTO wins (id, org_id, spin_id, prize_id, status, redemption_code, created_at) VALUES (?, ?, ?, ?, 'won', ?, NOW())",
          [winId, game.org_id, spinId, prizeId, redemptionCode]
        );
      }
    }

    res.status(201).json({
      id: spinId,
      gameId,
      player_id,
      prize_index: prize_index ?? null,
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to record spin" });
  }
});

// List spins for game (authenticated)
router.get("/:gameId/spins", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { gameId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    // Verify user owns this game's org
    const game = await queryOne(
      `SELECT g.* FROM games g
       JOIN memberships m ON g.org_id = m.org_id
       WHERE g.id = ? AND m.user_id = ?`,
      [gameId, user.id]
    );

    if (!game) {
      return res.status(404).json({ error: "Game not found or not authorized" });
    }

    const spins = (await query(
      `SELECT s.*, p.display_name as player_name, p.email, w.id as win_id, w.status as win_status, w.redemption_code
       FROM spins s
       LEFT JOIN players p ON s.player_id = p.id
       LEFT JOIN wins w ON s.id = w.spin_id
       WHERE s.game_id = ?
       ORDER BY s.created_at DESC
       LIMIT ? OFFSET ?`,
      [gameId, parseInt(limit as string) || 50, parseInt(offset as string) || 0]
    )) as any[];

    // Get total count
    const countResult = await queryOne(
      "SELECT COUNT(*) as total FROM spins WHERE game_id = ?",
      [gameId]
    ) as any;

    res.json({
      spins: (spins || []).map((spin: any) => ({
        id: spin.id,
        gameId: spin.game_id,
        playerId: spin.player_id,
        playerName: spin.player_name,
        playerEmail: spin.email,
        prizeIndex: spin.prize_index,
        win: spin.win_id
          ? {
              id: spin.win_id,
              status: spin.win_status,
              redemptionCode: spin.redemption_code,
            }
          : null,
        createdAt: spin.created_at,
      })),
      total: countResult?.total || 0,
      limit: parseInt(limit as string) || 50,
      offset: parseInt(offset as string) || 0,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load spins" });
  }
});

// Helper function to generate redemption codes
function generateRedemptionCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export default router;
