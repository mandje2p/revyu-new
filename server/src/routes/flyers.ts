import { Router } from "express";
import { randomUUID } from "crypto";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, type AuthRequest } from "../middleware/auth.js";
import { isSmtpConfigured, sendMail } from "../lib/mailer.js";

/** Commandes de supports physiques (flyers intérieurs sur support bois, plaques aluminium gravées). */
const router = Router();

const DESIGNS: Record<string, string[]> = {
  interior: ["interior_landscape", "interior_portrait"],
  exterior: ["exterior_centered", "exterior_landscape"],
};
const SUPPORT_LABELS: Record<string, string> = {
  interior: "Intérieur · socle bois + carte",
  exterior: "Extérieur · plaque aluminium gravée",
};
const MAX_QUANTITY = 1000;
const MAX_LOGO_CHARS = 3_000_000;

const escapeHtml = (value: string) => value.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
const clean = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

async function resolveOrgId(userId: string): Promise<string | null> {
  const row = (await queryOne("SELECT org_id FROM memberships WHERE user_id = ? ORDER BY created_at ASC LIMIT 1", [userId])) as
    | { org_id: string }
    | null;
  return row?.org_id ?? null;
}

router.get("/flyer-orders", authMiddleware, async (req, res) => {
  try {
    const orgId = await resolveOrgId((req as AuthRequest).user!.id);
    if (!orgId) return res.json({ orders: [] });
    const orders = await query(
      "SELECT id, support, design, quantity, free_quantity, delivery_address, status, created_at, status_updated_at FROM flyer_orders WHERE org_id = ? ORDER BY created_at DESC LIMIT 20",
      [orgId],
    );
    res.json({ orders });
  } catch (error) {
    console.error("flyer-orders GET", error);
    res.status(500).json({ error: "Impossible de charger vos commandes." });
  }
});

router.post("/flyer-orders", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    if (user.imp) return res.status(403).json({ error: "Commande impossible pendant une prise en main." });
    const body = (req.body ?? {}) as Record<string, unknown>;
    const support = typeof body.support === "string" ? body.support : "";
    const design = typeof body.design === "string" ? body.design : "";
    const quantity = Number(body.quantity);
    const deliveryAddress = clean(body.deliveryAddress, 500);
    const contactPhone = clean(body.contactPhone, 50);
    const playUrl = clean(body.playUrl, 500);
    const logoDataUrl = typeof body.logoDataUrl === "string" && body.logoDataUrl.startsWith("data:image/") ? body.logoDataUrl : null;

    if (!DESIGNS[support]) return res.status(400).json({ error: "Support invalide." });
    if (!DESIGNS[support].includes(design)) return res.status(400).json({ error: "Design invalide pour ce support." });
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      return res.status(400).json({ error: `La quantité doit être comprise entre 1 et ${MAX_QUANTITY}.` });
    }
    if (!deliveryAddress) return res.status(400).json({ error: "L'adresse de livraison est obligatoire." });
    if (logoDataUrl && logoDataUrl.length > MAX_LOGO_CHARS) return res.status(400).json({ error: "Logo trop volumineux." });

    const orgId = await resolveOrgId(user.id);
    if (!orgId) return res.status(400).json({ error: "Établissement introuvable." });
    const billing = (await queryOne("SELECT plan_name, subscription_status FROM org_billing_subscriptions WHERE org_id = ?", [orgId])) as
      | { plan_name: string | null; subscription_status: string | null }
      | null;
    if (billing?.subscription_status !== "active" || !/\bpro\b/i.test(billing.plan_name ?? "")) {
      return res.status(403).json({ error: "La commande de supports est réservée aux abonnés Pro." });
    }

    const freeQuantity = support === "interior" ? Math.min(30, quantity) : 0;
    const id = randomUUID();
    await query(
      `INSERT INTO flyer_orders (id, org_id, user_id, support, design, quantity, free_quantity, delivery_address, contact_phone, play_url, logo_data_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [id, orgId, user.id, support, design, quantity, freeQuantity, deliveryAddress, contactPhone, playUrl, logoDataUrl],
    );

    const notify = (process.env.ORDERS_NOTIFY_EMAIL || process.env.SUPER_ADMIN_EMAILS || "").split(",")[0]?.trim();
    if (notify && isSmtpConfigured()) {
      const rows: Array<[string, string]> = [
        ["Client", user.email],
        ["Support", SUPPORT_LABELS[support]],
        ["Design", design],
        ["Quantité", `${quantity}${freeQuantity ? ` (dont ${freeQuantity} offerts)` : ""}`],
        ["Adresse de livraison", deliveryAddress],
        ["Téléphone", contactPhone ?? "—"],
        ["Lien du QR code", playUrl ?? "—"],
        ["Logo", logoDataUrl ? "fourni (voir la commande en base)" : "aucun"],
        ["Commande", id],
      ];
      await sendMail({
        to: notify,
        subject: `🖨️ Nouvelle commande de supports : ${SUPPORT_LABELS[support]} × ${quantity}`,
        text: rows.map(([k, v]) => `${k} : ${v}`).join("\n"),
        html: `<table>${rows.map(([k, v]) => `<tr><td><b>${escapeHtml(k)}</b></td><td>${escapeHtml(v)}</td></tr>`).join("")}</table>`,
      }).catch((error) => console.error("❌ flyer order notification:", error));
    }

    console.log(`🖨️ Commande de supports ${id} (${support}/${design} × ${quantity}) pour ${user.email}`);
    res.json({ ok: true, order: { id, support, design, quantity, free_quantity: freeQuantity, delivery_address: deliveryAddress, status: "pending" } });
  } catch (error) {
    console.error("flyer-orders POST", error);
    res.status(500).json({ error: "Impossible d'envoyer la commande. Réessayez." });
  }
});

export default router;
