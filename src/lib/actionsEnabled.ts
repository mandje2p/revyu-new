export const ACTIONS_ENABLED_STORAGE_KEY = "revyu.actions.enabled.v1";

export type LoyaltyActionSource = "google" | "instagram" | "tiktok" | "facebook" | "tripadvisor";

const DEFAULT_ENABLED_ACTIONS: LoyaltyActionSource[] = ["google"];

const isValidActionSource = (value: unknown): value is LoyaltyActionSource =>
  value === "google" || value === "instagram" || value === "tiktok" || value === "facebook" || value === "tripadvisor";

/**
 * Lit la liste des actions activées depuis `localStorage`.
 *
 * @returns La liste des actions activées (au moins `["google"]` par défaut).
 * @example
 * const enabled = getEnabledActions(); // ["google", "instagram"]
 */
export const getEnabledActions = (): LoyaltyActionSource[] => {
  if (typeof window === "undefined") return DEFAULT_ENABLED_ACTIONS;
  try {
    const raw = window.localStorage.getItem(ACTIONS_ENABLED_STORAGE_KEY);
    if (!raw) return DEFAULT_ENABLED_ACTIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ENABLED_ACTIONS;
    const filtered = parsed.filter(isValidActionSource);
    return filtered.length > 0 ? filtered : DEFAULT_ENABLED_ACTIONS;
  } catch {
    return DEFAULT_ENABLED_ACTIONS;
  }
};

/**
 * Persiste la liste des actions activées dans `localStorage`.
 *
 * @param actions Liste des actions activées.
 * @returns void
 * @example
 * setEnabledActions(["google", "instagram"]);
 */
export const setEnabledActions = (actions: LoyaltyActionSource[]): void => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(actions));
  } catch {
    // ignore
  }
};

/**
 * Active une action (idempotent) et la persiste dans `localStorage`.
 *
 * @param action Action à activer.
 * @returns La nouvelle liste d'actions activées.
 * @example
 * enableAction("instagram"); // ["google", "instagram"]
 */
export const enableAction = (action: LoyaltyActionSource): LoyaltyActionSource[] => {
  const current = getEnabledActions();
  if (current.includes(action)) return current;
  const next = [...current, action];
  setEnabledActions(next);
  return next;
};
