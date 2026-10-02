import { API_BASE_URL, getStoredToken } from "./apiClient";

const SENT_KEY_PREFIX = "nina.verificationEmailSent.";

/** Envoie le mail de confirmation une seule fois par compte et par navigateur (fin d'onboarding). */
export async function sendVerificationEmailOnce(userId: string): Promise<boolean> {
  const key = `${SENT_KEY_PREFIX}${userId}`;
  try {
    if (window.localStorage.getItem(key)) return false;
  } catch {
    // stockage indisponible : on envoie quand même
  }
  const response = await fetch(`${API_BASE_URL}/api/auth/send-verification-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredToken() ?? ""}` },
    body: JSON.stringify({}),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  try {
    window.localStorage.setItem(key, new Date().toISOString());
  } catch {
    // ignore
  }
  return true;
}
