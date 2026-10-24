import { API_BASE_URL, getStoredToken } from "./apiClient";

/** Fiche Google Business Profile reliée : connexion, établissement, avis et publication des réponses. */

export type GoogleBusinessStatus = {
  enabled: boolean;
  connected: boolean;
  googleEmail?: string | null;
  location?: { name: string; title: string | null } | null;
};

export type GoogleBusinessLocation = { accountName: string; locationName: string; title: string | null; address: string | null; placeId: string | null };

export type GoogleBusinessReview = {
  id: string;
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: string | null;
  reply: string | null;
};

export type GoogleBusinessReviews = { reviews: GoogleBusinessReview[]; averageRating: number | null; totalReviewCount: number | null };

const authHeaders = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${getStoredToken() ?? ""}` });

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/api/google-business${path}`, { ...init, headers: authHeaders() });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof payload?.error === "string" ? payload.error : `Erreur ${response.status}`);
  return payload as T;
}

export const fetchGoogleBusinessStatus = () => request<GoogleBusinessStatus>("/status");

/** Ouvre l'écran d'autorisation Google ; le retour se fait sur /google-reviews?gbp=… */
export async function connectGoogleBusiness(): Promise<void> {
  const { url } = await request<{ url: string }>("/connect", { method: "POST", body: JSON.stringify({ origin: window.location.origin }) });
  window.location.assign(url);
}

export const fetchGoogleBusinessLocations = async () => (await request<{ locations: GoogleBusinessLocation[] }>("/locations")).locations;

export const selectGoogleBusinessLocation = (locationName: string) =>
  request<{ ok: true; location: { name: string; title: string | null } }>("/location", { method: "POST", body: JSON.stringify({ locationName }) });

export const fetchGoogleBusinessReviews = () => request<GoogleBusinessReviews>("/reviews");

export const publishGoogleReviewReply = (input: { reviewId: string; comment: string; source: "ai" | "manual" }) =>
  request<{ ok: true }>(`/reviews/${encodeURIComponent(input.reviewId)}/reply`, {
    method: "POST",
    body: JSON.stringify({ comment: input.comment, source: input.source }),
  });

export const disconnectGoogleBusiness = () => request<{ ok: true }>("/connection", { method: "DELETE" });

/** Message affiché au retour de l'écran Google (`?gbp=…`). */
export function googleBusinessReturnMessage(status: string | null): { tone: "success" | "error"; message: string } | null {
  switch (status) {
    case "connected":
      return { tone: "success", message: "Fiche Google connectée." };
    case "scope":
      return { tone: "error", message: "Cochez « Gérer vos fiches d'établissement » sur l'écran Google pour que Nina puisse répondre aux avis." };
    case "cancelled":
      return { tone: "error", message: "Connexion à Google annulée." };
    case "error":
      return { tone: "error", message: "La connexion à Google a échoué. Réessayez." };
    default:
      return null;
  }
}
