/**
 * Support client Nina (réservé aux abonnés Pro).
 * Numéro WhatsApp au format international sans « + » ni espaces ; la variable Vercel
 * `VITE_SUPPORT_WHATSAPP` (lue au build) remplace le numéro par défaut.
 */
const DEFAULT_SUPPORT_WHATSAPP = "33749029044";
export const SUPPORT_WHATSAPP_NUMBER: string =
  String(import.meta.env.VITE_SUPPORT_WHATSAPP ?? "").replace(/[^\d]/g, "") || DEFAULT_SUPPORT_WHATSAPP;
export const SUPPORT_EMAIL = "contact@ninaapp.co";

/** Lien wa.me qui ouvre la conversation avec un premier message pré-rempli. */
export function buildSupportWhatsAppUrl(message: string): string | null {
  if (!SUPPORT_WHATSAPP_NUMBER) return null;
  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
