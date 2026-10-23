import { Router } from "express";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";
import { randomUUID } from "crypto";

const router = Router();

// Add action to org (authenticated)
router.post("/:orgId/actions", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { orgId } = req.params;
    const { action_key, label, url, points, enabled } = req.body;

    if (!action_key || !label) {
      return res.status(400).json({ error: "action_key and label are required" });
    }

    // Verify user is member of org with appropriate role
    const membership = await queryOne(
      "SELECT * FROM memberships WHERE org_id = ? AND user_id = ?",
      [orgId, user.id]
    );

    if (!membership || !["owner", "admin"].includes(membership.role)) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const actionId = randomUUID();
    await query(
      "INSERT INTO actions (id, org_id, action_key, label, url, points, enabled, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())",
      [
        actionId,
        orgId,
        action_key,
        label,
        url || null,
        points || 0,
        enabled !== false ? 1 : 0,
      ]
    );

    res.status(201).json({
      id: actionId,
      orgId,
      action_key,
      label,
      url: url || null,
      points: points || 0,
      enabled: enabled !== false,
    });
  } catch (err) {
    console.error(err);
    // Handle duplicate key error
    if ((err as { code?: string }).code === "ER_DUP_ENTRY") {
      return res
        .status(400)
        .json({ error: "Action key already exists for this org" });
    }
    res.status(500).json({ error: "Failed to create action" });
  }
});

// List actions for org (authenticated)
router.get("/:orgId/actions", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { orgId } = req.params;

    // Verify user is member of org
    const membership = await queryOne(
      "SELECT * FROM memberships WHERE org_id = ? AND user_id = ?",
      [orgId, user.id]
    );

    if (!membership) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const actions = await query(
      "SELECT id, action_key, label, url, points, enabled FROM actions WHERE org_id = ? ORDER BY created_at ASC",
      [orgId]
    );

    res.json(actions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load actions" });
  }
});

// Update action (authenticated)
router.put("/:actionId", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const { actionId } = req.params;
    const { label, url, points, enabled } = req.body;

    // Verify user owns this action's org
    const action = await queryOne(
      `SELECT a.* FROM actions a
       JOIN memberships m ON a.org_id = m.org_id
       WHERE a.id = ? AND m.user_id = ?`,
      [actionId, user.id]
    );

    if (!action) {
      return res.status(404).json({ error: "Action not found or not authorized" });
    }

    // Build dynamic update query
    const updates = [];
    const values = [];

    if (label !== undefined) {
      updates.push("label = ?");
      values.push(label);
    }
    if (url !== undefined) {
      updates.push("url = ?");
      values.push(url);
    }
    if (points !== undefined) {
      updates.push("points = ?");
      values.push(points);
    }
    if (enabled !== undefined) {
      updates.push("enabled = ?");
      values.push(enabled ? 1 : 0);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    updates.push("updated_at = NOW()");
    values.push(actionId);

    await query(`UPDATE actions SET ${updates.join(", ")} WHERE id = ?`, values);

    res.json({
      id: actionId,
      action_key: action.action_key,
      label: label !== undefined ? label : action.label,
      url: url !== undefined ? url : action.url,
      points: points !== undefined ? points : action.points,
      enabled: enabled !== undefined ? enabled : action.enabled,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update action" });
  }
});

export default router;
