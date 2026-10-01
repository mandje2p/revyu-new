/**
 * Support client Nina (réservé aux abonnés Pro).
 * Numéro WhatsApp au format international sans « + » ni espaces (ex. 971501234567),
 * défini par la variable Vercel `VITE_SUPPORT_WHATSAPP` (lue au build).
 */
export const SUPPORT_WHATSAPP_NUMBER: string = String(import.meta.env.VITE_SUPPORT_WHATSAPP ?? "").replace(/[^\d]/g, "");
export const SUPPORT_EMAIL = "contact@revyu.co";

/** Lien wa.me qui ouvre la conversation avec un premier message pré-rempli. */
export function buildSupportWhatsAppUrl(message: string): string | null {
  if (!SUPPORT_WHATSAPP_NUMBER) return null;
  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
