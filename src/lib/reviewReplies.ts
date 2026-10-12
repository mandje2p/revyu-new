import { API_BASE_URL, getStoredToken } from "./apiClient";
import type { AutoReplySettings } from "./autoReply";

export type SavedReviewReply = { review_id: string; reply: string; source: "ai" | "manual"; created_at: string };

const authHeaders = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${getStoredToken() ?? ""}` });

async function readError(response: Response): Promise<string> {
  const payload = await response.json().catch(() => ({}));
  return typeof payload?.error === "string" ? payload.error : `Erreur ${response.status}`;
}

export async function fetchReviewReplies(): Promise<SavedReviewReply[]> {
  const response = await fetch(`${API_BASE_URL}/api/reviews/replies`, { headers: authHeaders() });
  if (!response.ok) throw new Error(await readError(response));
  const { replies } = (await response.json()) as { replies: SavedReviewReply[] };
  return replies ?? [];
}

export async function saveReviewReply(input: { reviewId: string; reply: string; source: "ai" | "manual" }): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/reviews/replies`, { method: "POST", headers: authHeaders(), body: JSON.stringify(input) });
  if (!response.ok) throw new Error(await readError(response));
}

/** Génère une réponse et transmet le texte au fil de l'eau via `onText`. */
export async function streamReplyDraft(
  input: {
    review: { author: string; rating: number; comment: string };
    settings: Pick<AutoReplySettings, "tone" | "useEmojis" | "length">;
    businessName: string | null;
  },
  onText: (chunk: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/reviews/reply-draft`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(input),
    signal,
  });
  if (!response.ok || !response.body) throw new Error(await readError(response));
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    onText(decoder.decode(value, { stream: true }));
  }
  const rest = decoder.decode();
  if (rest) onText(rest);
}
