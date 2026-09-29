import { Router } from "express";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";
import { randomUUID } from "crypto";

const router = Router();

// Add prize to game (authenticated)
router.post("/:gameId/prizes", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { gameId } = req.params;
    const { label, value, emoji, probability, quantity } = req.body;

    if (!label) {
      return res.status(400).json({ error: "Prize label is required" });
    }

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

    const prizeId = randomUUID();
    await query(
      // Ajouté en fin de liste (position = max + 1).
      `INSERT INTO prizes (id, org_id, game_id, label, value, emoji, probability, quantity, position, is_active, created_at)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(MAX(position) + 1, 0), true, NOW() FROM prizes WHERE game_id = ?`,
      [
        prizeId,
        game.org_id,
        gameId,
        label,
        value || null,
        emoji || null,
        probability || null,
        quantity || null,
        gameId,
      ]
    );

    res.status(201).json({
      id: prizeId,
      gameId,
      label,
      value: value || null,
      emoji: emoji || null,
      probability: probability || null,
      quantity: quantity || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create prize" });
  }
});

// List prizes for game (authenticated)
router.get("/:gameId/prizes", authMiddleware, async (req, res) => {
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

    const prizes = await query(
      "SELECT id, label, value, emoji, probability, quantity FROM prizes WHERE game_id = ? AND is_active = true ORDER BY position ASC, created_at ASC, id ASC",
      [gameId]
    );

    res.json(prizes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load prizes" });
  }
});

// Update prize (authenticated)
router.put("/:prizeId", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { prizeId } = req.params;
    const { label, value, emoji, probability, quantity } = req.body;

    // Verify user owns this prize's org
    const prize = await queryOne(
      `SELECT p.* FROM prizes p
       JOIN memberships m ON p.org_id = m.org_id
       WHERE p.id = ? AND m.user_id = ?`,
      [prizeId, user.id]
    ) as any;

    if (!prize) {
      return res.status(404).json({ error: "Prize not found or not authorized" });
    }

    // Build dynamic update query
    const updates = [];
    const values = [];

    if (label !== undefined) {
      updates.push("label = ?");
      values.push(label);
    }
    if (value !== undefined) {
      updates.push("value = ?");
      values.push(value);
    }
    if (emoji !== undefined) {
      updates.push("emoji = ?");
      values.push(emoji);
    }
    if (probability !== undefined) {
      updates.push("probability = ?");
      values.push(probability);
    }
    if (quantity !== undefined) {
      updates.push("quantity = ?");
      values.push(quantity);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    updates.push("updated_at = NOW()");
    values.push(prizeId);

    await query(`UPDATE prizes SET ${updates.join(", ")} WHERE id = ?`, values);

    res.json({
      id: prizeId,
      label: label !== undefined ? label : prize.label,
      value: value !== undefined ? value : prize.value,
      emoji: emoji !== undefined ? emoji : prize.emoji,
      probability: probability !== undefined ? probability : prize.probability,
      quantity: quantity !== undefined ? quantity : prize.quantity,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update prize" });
  }
});

// Delete prize (authenticated)
router.delete("/:prizeId", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { prizeId } = req.params;

    // Verify user owns this prize's org
    const prize = await queryOne(
      `SELECT p.* FROM prizes p
       JOIN memberships m ON p.org_id = m.org_id
       WHERE p.id = ? AND m.user_id = ?`,
      [prizeId, user.id]
    ) as any;

    if (!prize) {
      return res.status(404).json({ error: "Prize not found or not authorized" });
    }

    // Soft delete
    await query("UPDATE prizes SET is_active = false WHERE id = ?", [prizeId]);

    res.json({ success: true, message: "Prize deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete prize" });
  }
});

export default router;
