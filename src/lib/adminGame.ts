import type { DbClient } from "./dbClient";
import { buildPlayLink } from "./playLink";
import type { LoyaltyActionSource } from "./actionsEnabled";
import { getDefaultActionTarget } from "./orgConfigs";

export const GAMES_STORAGE_KEY = "revyu.games.v1";
export const SELECTED_GAME_ID_KEY = "revyu.games.selectedId";
export const WHEEL_THEME_STORAGE_KEY = "revyu.wheelTheme.v1";
export const WHEEL_BRANDING_STORAGE_KEY = "revyu.wheelBranding.v1";
export const WHEEL_PRIZES_STORAGE_KEY = "revyu.wheelPrizes.v1";
export const WHEEL_ACTIONS_STORAGE_KEY = "revyu.wheelActions.v1";

const ACTION_LABELS: Record<LoyaltyActionSource, string> = {
  google: "Avis Google",
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  tripadvisor: "Tripadvisor",
};

const ALL_ACTION_SOURCES = Object.keys(ACTION_LABELS) as LoyaltyActionSource[];

const DEFAULT_THEME = {
  wheel: "#000000",
  segment: "#ff0000",
  lossSegment: "#ffffff",
  page: "#3d5afe",
  bulbs: "#ffca4f",
  outline: "#3d5afe",
};

const DEFAULT_DISPLAY = {
  subLabel: "Premier Berliner — Hauts de France",
  gameTitle: "SPIN & WIN",
  gameSubtitle: "100% Gratuit — Tente ta chance !",
  btnInstagramText: "SUIVEZ-NOUS SUR INSTAGRAM",
  btnInstagramSub: "pour débloquer l'arrêt de la roue",
  btnStopText: "J'ARRÊTE LA ROUE",
  winTitle: "Félicitations !",
  winSub: "Montre cet écran à la caisse",
  winBtnText: "REJOUER",
  lossTitleText: "DOMMAGE !",
  lossBoxTitle: "RETENTE TA CHANCE !",
  lossBoxSub: "Laisse tes coordonnées pour un 2e spin 🎰",
  lossSubmitText: "RETENTER MA CHANCE 🎰",
  formLegal:
    "En cliquant sur « Retenter ma chance », j'accepte que mes informations soient collectées et utilisées pour m'envoyer mon lot par email. Je pourrai me désinscrire à tout moment.",
  bannerIcon: "🏆",
  bannerTitle: "#1 SPIN & WIN",
  bannerSubtitle: "Reviens chaque jour pour gagner",
};

const DEFAULT_WHEEL = {
  lossProbabilityPct: 10,
};

type JsonObject = Record<string, unknown>;

type GameRow = {
  id: string;
  org_id: string;
  name: string;
  is_active: boolean;
};

type ConfigRow = {
  id: string;
  version: number;
  data: JsonObject | null;
  created_at?: string;
};

type PrizeRow = {
  id: string;
  label: string;
  value: string | null;
  probability: number | null;
  quantity: number | null;
  is_active: boolean;
};

type ActionRow = {
  id: string;
  key: string;
  label: string;
  enabled: boolean;
  points: number;
};

type PlayerRow = {
  id: string;
  email: string | null;
  phone?: string | null;
  tel?: string | null;
};

type SpinRow = {
  id: string;
  player_id: string;
};

type WinRow = {
  id: string;
  status: "won" | "redeemed" | "canceled";
  prize_id: string | null;
};

function emitAdminGameDebug(type: string, detail: Record<string, unknown>): void {
  try {
    if (typeof window === "undefined" || typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") return;
    window.dispatchEvent(
      new CustomEvent("revyu:admin-game-debug", {
        detail: {
          type,
          detail,
        },
      }),
    );
  } catch {
    // ignore
  }
}

export type GameThemeSettings = {
  wheel: string;
  segment: string;
  /**
   * Couleur du segment "Perdu" (hex `#RRGGBB`).
   */
  lossSegment: string;
  page: string;
  /**
   * Couleur des ampoules autour de la roue (hex `#RRGGBB`).
   */
  bulbs: string;
  /**
   * Couleur du contour fin de la roue (hex `#RRGGBB`).
   */
  outline: string;
};

export type GameBrandingSettings = {
  logoDataUrl: string | null;
};

export type GameWheelSettings = {
  /**
   * Probabilité de tomber sur "PERDU", en pourcentage (0-100).
   */
  lossProbabilityPct: number;
};

export type GamePrizeSettings = {
  id: string;
  name: string;
  category: string;
  probability: number;
  stockInitial: string;
  stockUnlimited: boolean;
};

export type GameActionSettings = {
  id: string;
  source: LoyaltyActionSource;
  target: string;
};

export type GameDisplaySettings = typeof DEFAULT_DISPLAY;

export type GamePerformanceSummary = {
  plays: number;
  contacts: number;
  gainsDistributed: number;
  giftsRedeemed: number;
  follows: number;
};

export type AdminGameSnapshot = {
  gameId: string;
  orgId: string;
  name: string;
  isActive: boolean;
  configId: string | null;
  configVersion: number;
  theme: GameThemeSettings;
  branding: GameBrandingSettings;
  wheel: GameWheelSettings;
  prizes: GamePrizeSettings[];
  actions: GameActionSettings[];
  enabledActions: LoyaltyActionSource[];
  display: GameDisplaySettings;
  performance: GamePerformanceSummary;
};

function isRecord(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function trimString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

function isActionSource(value: unknown): value is LoyaltyActionSource {
  return value === "google" || value === "instagram" || value === "tiktok" || value === "facebook" || value === "tripadvisor";
}

function toSafeArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function getThemeFromConfig(data: JsonObject): GameThemeSettings {
  const theme = isRecord(data.theme) ? data.theme : {};
  const wheel = trimString(theme.wheel) ?? trimString(theme.primary) ?? DEFAULT_THEME.wheel;
  const segment = trimString(theme.segment) ?? trimString(theme.secondary) ?? DEFAULT_THEME.segment;
  const lossSegment = trimString(theme.lossSegment) ?? DEFAULT_THEME.lossSegment;
  const page = trimString(theme.page) ?? wheel ?? DEFAULT_THEME.page;
  const bulbs = trimString(theme.bulbs) ?? DEFAULT_THEME.bulbs;
  const outline = trimString(theme.outline) ?? DEFAULT_THEME.outline;

  return {
    wheel,
    segment,
    lossSegment: isHexColor(lossSegment) ? lossSegment : DEFAULT_THEME.lossSegment,
    page,
    bulbs: isHexColor(bulbs) ? bulbs : DEFAULT_THEME.bulbs,
    outline: isHexColor(outline) ? outline : DEFAULT_THEME.outline,
  };
}

function getBrandingFromConfig(data: JsonObject): GameBrandingSettings {
  const branding = isRecord(data.branding) ? data.branding : {};
  return {
    logoDataUrl: trimString(branding.logoDataUrl),
  };
}

function getDisplayFromConfig(data: JsonObject): GameDisplaySettings {
  const display = isRecord(data.display) ? data.display : {};
  return {
    subLabel: trimString(display.subLabel) ?? DEFAULT_DISPLAY.subLabel,
    gameTitle: trimString(display.gameTitle) ?? DEFAULT_DISPLAY.gameTitle,
    gameSubtitle: trimString(display.gameSubtitle) ?? DEFAULT_DISPLAY.gameSubtitle,
    btnInstagramText: trimString(display.btnInstagramText) ?? DEFAULT_DISPLAY.btnInstagramText,
    btnInstagramSub: trimString(display.btnInstagramSub) ?? DEFAULT_DISPLAY.btnInstagramSub,
    btnStopText: trimString(display.btnStopText) ?? DEFAULT_DISPLAY.btnStopText,
    winTitle: trimString(display.winTitle) ?? DEFAULT_DISPLAY.winTitle,
    winSub: trimString(display.winSub) ?? DEFAULT_DISPLAY.winSub,
    winBtnText: trimString(display.winBtnText) ?? DEFAULT_DISPLAY.winBtnText,
    lossTitleText: trimString(display.lossTitleText) ?? DEFAULT_DISPLAY.lossTitleText,
    lossBoxTitle: trimString(display.lossBoxTitle) ?? DEFAULT_DISPLAY.lossBoxTitle,
    lossBoxSub: trimString(display.lossBoxSub) ?? DEFAULT_DISPLAY.lossBoxSub,
    lossSubmitText: trimString(display.lossSubmitText) ?? DEFAULT_DISPLAY.lossSubmitText,
    formLegal: trimString(display.formLegal) ?? DEFAULT_DISPLAY.formLegal,
    bannerIcon: trimString(display.bannerIcon) ?? DEFAULT_DISPLAY.bannerIcon,
    bannerTitle: trimString(display.bannerTitle) ?? DEFAULT_DISPLAY.bannerTitle,
    bannerSubtitle: trimString(display.bannerSubtitle) ?? DEFAULT_DISPLAY.bannerSubtitle,
  };
}

function clampLossProbabilityPct(value: unknown): number {
  const parsed = typeof value === "string" ? Number(value) : typeof value === "number" ? value : Number.NaN;
  if (!Number.isFinite(parsed)) return DEFAULT_WHEEL.lossProbabilityPct;
  return Math.max(0, Math.min(100, Math.round(parsed)));
}

function getWheelFromConfig(data: JsonObject): GameWheelSettings {
  const wheel = isRecord(data.wheel) ? data.wheel : {};
  return {
    lossProbabilityPct:
      "lossProbabilityPct" in wheel ? clampLossProbabilityPct(wheel.lossProbabilityPct) : clampLossProbabilityPct(data.lossProbabilityPct),
  };
}

function getActionsFromConfig(data: JsonObject): GameActionSettings[] {
  return toSafeArray(data.actions)
    .map((entry, index) => {
      if (!isRecord(entry)) return null;
      const source = entry.source;
      if (!isActionSource(source)) return null;
      return {
        id: trimString(entry.id) ?? `cfg-action-${index + 1}`,
        source,
        target: trimString(entry.target) ?? "",
      } satisfies GameActionSettings;
    })
    .filter((value): value is GameActionSettings => Boolean(value));
}

function getPrizesFromConfig(data: JsonObject): GamePrizeSettings[] {
  return toSafeArray(data.prizes)
    .map((entry, index) => {
      if (!isRecord(entry)) return null;
      const name = trimString(entry.name);
      if (!name) return null;
      const probability = Number(entry.probability);
      return {
        id: trimString(entry.id) ?? `cfg-prize-${index + 1}`,
        name,
        category: trimString(entry.category) ?? "Autre",
        probability: Number.isFinite(probability) ? probability : 0,
        stockInitial: trimString(entry.stockInitial) ?? "-",
        stockUnlimited: entry.stockUnlimited !== false,
      } satisfies GamePrizeSettings;
    })
    .filter((value): value is GamePrizeSettings => Boolean(value));
}

function normalizePrizeRows(rows: PrizeRow[], fallback: GamePrizeSettings[]): GamePrizeSettings[] {
  if (!rows.length) return fallback;
  return rows.map((row) => ({
    id: row.id,
    name: trimString(row.label) ?? "Gain",
    category: "Autre",
    probability: Number.isFinite(Number(row.probability)) ? Math.round(Number(row.probability) * 100) : 0,
    stockInitial: row.quantity === null ? "-" : String(row.quantity),
    stockUnlimited: row.quantity === null,
  }));
}

function normalizeEnabledActions(rows: ActionRow[]): LoyaltyActionSource[] {
  const enabled = rows
    .map((row) => row.key)
    .filter((key): key is LoyaltyActionSource => isActionSource(key))
    .filter((key, index, values) => values.indexOf(key) === index);
  return enabled.length > 0 ? enabled : ["google"];
}

function normalizeConfiguredActions(configActions: GameActionSettings[], enabled: LoyaltyActionSource[]): GameActionSettings[] {
  if (configActions.length > 0) return configActions;
  return enabled.map((source, index) => ({
    id: `enabled-${source}-${index + 1}`,
    source,
    target: getDefaultActionTarget(source, null),
  }));
}

function getOrigin(): string | null {
  try {
    return window.location.origin;
  } catch {
    return null;
  }
}

function buildGameStoragePayload(snapshot: AdminGameSnapshot): JsonObject {
  return {
    theme: snapshot.theme,
    branding: snapshot.branding,
    actions: snapshot.actions,
    prizes: snapshot.prizes,
    display: snapshot.display,
    wheel: snapshot.wheel,
  };
}

function mergeStoredGamesWithSnapshot(storage: Storage, snapshot: AdminGameSnapshot): void {
  try {
    const raw = storage.getItem(GAMES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const games = Array.isArray(parsed) ? parsed.filter((entry) => isRecord(entry)) : [];
    const nextGame = {
      id: snapshot.gameId,
      name: snapshot.name,
      orgId: snapshot.orgId,
      config: buildGameStoragePayload(snapshot),
    };
    const existingIndex = games.findIndex((entry) => trimString(entry.id) === snapshot.gameId);
    const nextGames = [...games];
    if (existingIndex >= 0) {
      nextGames[existingIndex] = {
        ...nextGames[existingIndex],
        ...nextGame,
      };
    } else {
      nextGames.push(nextGame);
    }
    storage.setItem(GAMES_STORAGE_KEY, JSON.stringify(nextGames));
    storage.setItem(SELECTED_GAME_ID_KEY, snapshot.gameId);
  } catch {
    // ignore
  }
}

function buildNextConfigData(
  snapshot: AdminGameSnapshot,
  patch: Partial<Pick<AdminGameSnapshot, "theme" | "branding" | "actions" | "prizes" | "display" | "wheel">>,
): JsonObject {
  return {
    theme: patch.theme ?? snapshot.theme,
    branding: patch.branding ?? snapshot.branding,
    actions: patch.actions ?? snapshot.actions,
    prizes: patch.prizes ?? snapshot.prizes,
    display: patch.display ?? snapshot.display,
    wheel: patch.wheel ?? snapshot.wheel,
  };
}

async function readLatestConfig(client: DbClient, gameId: string): Promise<ConfigRow | null> {
  const { data, error } = await client
    .from("configs")
    .select("id, version, data, created_at")
    .eq("game_id", gameId)
    // `configs` peut aussi contenir des entrées "key/value" (ex: configs org).
    // Le snapshot admin ne doit charger que la config "jeu" (clé nulle).
    .is("key", null)
    .order("version", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<ConfigRow>();

  if (error) return null;
  return data ?? null;
}

async function fetchPerformanceSummary(client: DbClient, gameId: string): Promise<GamePerformanceSummary> {
  const empty: GamePerformanceSummary = {
    plays: 0,
    contacts: 0,
    gainsDistributed: 0,
    giftsRedeemed: 0,
    follows: 0,
  };

  const spinsResponse = await client.from("spins").select("id, player_id").eq("game_id", gameId);
  if (spinsResponse.error || !spinsResponse.data) return empty;

  const spins = spinsResponse.data as SpinRow[];
  if (spins.length === 0) return empty;

  const playerIds = [...new Set(spins.map((spin) => trimString(spin.player_id)).filter((value): value is string => Boolean(value)))];
  const spinIds = spins.map((spin) => spin.id);

  const [playersResponse, winsResponse] = await Promise.all([
    playerIds.length > 0 ? client.from("players").select("id, email, tel").in("id", playerIds) : { data: [], error: null },
    spinIds.length > 0 ? client.from("wins").select("id, status, prize_id").in("spin_id", spinIds) : { data: [], error: null },
  ]);

  const players = (playersResponse.data ?? []) as PlayerRow[];
  const wins = (winsResponse.data ?? []) as WinRow[];
  const gainsDistributed = wins.filter((win) => win.status !== "canceled" && Boolean(win.prize_id)).length;

  return {
    plays: spins.length,
    contacts: gainsDistributed,
    gainsDistributed,
    giftsRedeemed: wins.filter((win) => win.status === "redeemed").length,
    follows: 0,
  };
}

/**
 * Lit l'identifiant du jeu sélectionné depuis le storage navigateur.
 *
 * @param {Storage} storage Stockage Web à interroger.
 * @returns {string | null} L'id du jeu sélectionné, ou `null` si absent/invalide.
 * @example
 * const gameId = getSelectedGameId(window.localStorage);
 */
export function getSelectedGameId(storage: Storage): string | null {
  try {
    return trimString(storage.getItem(SELECTED_GAME_ID_KEY));
  } catch {
    return null;
  }
}

/**
 * Hydrate les clés `localStorage` utilisées par les pages admin et `fortune-wheel.html`.
 *
 * @param {Storage} storage Stockage Web cible.
 * @param {AdminGameSnapshot} snapshot Snapshot applicatif courant du jeu.
 * @returns {void}
 * @example
 * syncSnapshotToLocalStorage(localStorage, snapshot);
 */
export function syncSnapshotToLocalStorage(storage: Storage, snapshot: AdminGameSnapshot): void {
  try {
    storage.setItem(WHEEL_THEME_STORAGE_KEY, JSON.stringify(snapshot.theme));
    storage.setItem(WHEEL_BRANDING_STORAGE_KEY, JSON.stringify(snapshot.branding));
    storage.setItem(WHEEL_PRIZES_STORAGE_KEY, JSON.stringify({ prizes: snapshot.prizes, lossProbabilityPct: snapshot.wheel.lossProbabilityPct }));
    storage.setItem(WHEEL_ACTIONS_STORAGE_KEY, JSON.stringify(snapshot.actions));
    mergeStoredGamesWithSnapshot(storage, snapshot);
  } catch {
    // ignore
  }
}

/**
 * Charge le snapshot la base MySQL complet du jeu sélectionné courant.
 *
 * Le snapshot agrège :
 * - `games` pour les métadonnées du jeu,
 * - `configs` (dernière version) pour le branding et les réglages `/play`,
 * - `prizes` pour les gains,
 * - `actions` pour les plateformes activées,
 * - `spins` / `wins` / `players` pour les indicateurs de performance.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {Storage} storage Stockage Web contenant `revyu.games.selectedId`.
 * @returns {Promise<AdminGameSnapshot | null>} Snapshot courant, ou `null` si le jeu est introuvable.
 * @example
 * const snapshot = await loadSelectedGameSnapshot(db, localStorage);
 */
export async function loadSelectedGameSnapshot(client: DbClient, storage: Storage): Promise<AdminGameSnapshot | null> {
  const selectedGameId = getSelectedGameId(storage);
  // #region debug-point admin-load-snapshot
  emitAdminGameDebug("load-selected-snapshot:start", {
    selectedGameId,
  });
  // #endregion
  if (!selectedGameId) return null;

  const { data: game, error: gameError } = await client
    .from("games")
    .select("id, org_id, name, is_active")
    .eq("id", selectedGameId)
    .maybeSingle<GameRow>();

  if (gameError || !game) {
    // #region debug-point admin-load-snapshot
    emitAdminGameDebug("load-selected-snapshot:game-missing", {
      selectedGameId,
      error:
        gameError && typeof gameError === "object" && "message" in gameError ? String((gameError as { message?: unknown }).message ?? "") : null,
    });
    // #endregion
    return null;
  }

  // Requêtes indépendantes lancées en parallèle (chaque aller-retour réseau compte).
  const [latestConfig, prizesResponse, actionsResponse, performance] = await Promise.all([
    readLatestConfig(client, game.id),
    client
      .from("prizes")
      .select("id, label, value, probability, quantity, is_active")
      .eq("game_id", game.id)
      // Les gains sont réinsérés en un seul lot (même created_at) : `position` fixe l'ordre affiché.
      .order("position", { ascending: true })
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
    client
      .from("actions")
      .select("id, key, label, enabled, points")
      .eq("org_id", game.org_id)
      .eq("enabled", true)
      .order("created_at", { ascending: true }),
    fetchPerformanceSummary(client, game.id),
  ]);
  const configData = isRecord(latestConfig?.data) ? latestConfig.data : {};

  const enabledActions = normalizeEnabledActions((actionsResponse.data ?? []) as ActionRow[]);
  const configActions = getActionsFromConfig(configData);
  const configPrizes = getPrizesFromConfig(configData);

  const snapshot = {
    gameId: game.id,
    orgId: game.org_id,
    name: game.name,
    isActive: game.is_active,
    configId: latestConfig?.id ?? null,
    configVersion: latestConfig?.version ?? 0,
    theme: getThemeFromConfig(configData),
    branding: getBrandingFromConfig(configData),
    wheel: getWheelFromConfig(configData),
    prizes: normalizePrizeRows((prizesResponse.data ?? []) as PrizeRow[], configPrizes),
    actions: normalizeConfiguredActions(configActions, enabledActions),
    enabledActions,
    display: getDisplayFromConfig(configData),
    performance,
  };
  // #region debug-point admin-load-snapshot
  emitAdminGameDebug("load-selected-snapshot:success", {
    selectedGameId,
    gameId: snapshot.gameId,
    orgId: snapshot.orgId,
    configVersion: snapshot.configVersion,
    prizesCount: snapshot.prizes.length,
    actionsCount: snapshot.actions.length,
    enabledActionsCount: snapshot.enabledActions.length,
  });
  // #endregion
  return snapshot;
}

async function insertNextConfig(
  client: DbClient,
  snapshot: AdminGameSnapshot,
  patch: Partial<Pick<AdminGameSnapshot, "theme" | "branding" | "actions" | "prizes" | "display" | "wheel">>,
): Promise<ConfigRow | null> {
  const { data, error } = await client
    .from("configs")
    .insert({
      org_id: snapshot.orgId,
      game_id: snapshot.gameId,
      version: snapshot.configVersion + 1,
      data: buildNextConfigData(snapshot, patch),
    })
    .select("id, version, data, created_at")
    .single<ConfigRow>();

  if (error) {
    // #region debug-point admin-save-config
    emitAdminGameDebug("insert-next-config:error", {
      gameId: snapshot.gameId,
      orgId: snapshot.orgId,
      configVersion: snapshot.configVersion + 1,
      error: typeof error === "object" && error !== null && "message" in error ? String((error as { message?: unknown }).message ?? "") : null,
      hasActions: Array.isArray(patch.actions),
      hasPrizes: Array.isArray(patch.prizes),
      hasWheel: Boolean(patch.wheel),
    });
    // #endregion
    return null;
  }
  // #region debug-point admin-save-config
  emitAdminGameDebug("insert-next-config:success", {
    gameId: snapshot.gameId,
    orgId: snapshot.orgId,
    version: data?.version ?? null,
    hasActions: Array.isArray(patch.actions),
    hasPrizes: Array.isArray(patch.prizes),
    hasWheel: Boolean(patch.wheel),
  });
  // #endregion
  return data ?? null;
}

async function refreshSnapshotAfterConfigWrite(
  client: DbClient,
  storage: Storage,
  snapshot: AdminGameSnapshot,
  patch: Partial<Pick<AdminGameSnapshot, "theme" | "branding" | "actions" | "prizes" | "display" | "wheel">>,
): Promise<AdminGameSnapshot | null> {
  const insertedConfig = await insertNextConfig(client, snapshot, patch);
  if (!insertedConfig) return null;

  const nextSnapshot = await loadSelectedGameSnapshot(client, storage);
  if (!nextSnapshot) return null;

  syncSnapshotToLocalStorage(storage, nextSnapshot);
  return nextSnapshot;
}

/**
 * Sauvegarde le branding et/ou le thème du jeu dans `configs.data`, puis resynchronise le storage local.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {Storage} storage Stockage navigateur utilisé par les pages admin.
 * @param {AdminGameSnapshot} snapshot Snapshot courant.
 * @param {{ theme?: GameThemeSettings; branding?: GameBrandingSettings; display?: Partial<GameDisplaySettings> }} patch Mise à jour à appliquer.
 * @returns {Promise<AdminGameSnapshot | null>} Snapshot rafraîchi après sauvegarde.
 * @example
 * await saveThemeAndBranding(db, localStorage, snapshot, {
 *   theme: { wheel: "#111111", segment: "#ff0000", lossSegment: "#ffffff", page: "#3d5afe", bulbs: "#ffca4f", outline: "#3d5afe" },
 * });
 */
export async function saveThemeAndBranding(
  client: DbClient,
  storage: Storage,
  snapshot: AdminGameSnapshot,
  patch: {
    theme?: GameThemeSettings;
    branding?: GameBrandingSettings;
    display?: Partial<GameDisplaySettings>;
  },
): Promise<AdminGameSnapshot | null> {
  const nextDisplay = patch.display ? { ...snapshot.display, ...patch.display } : snapshot.display;
  return refreshSnapshotAfterConfigWrite(client, storage, snapshot, {
    theme: patch.theme ?? snapshot.theme,
    branding: patch.branding ?? snapshot.branding,
    display: nextDisplay,
  });
}

/**
 * Sauvegarde l'ordre/cible des actions dans `configs.data.actions` et met à jour la table `actions`.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {Storage} storage Stockage navigateur utilisé par les pages admin.
 * @param {AdminGameSnapshot} snapshot Snapshot courant.
 * @param {GameActionSettings[]} actions Liste des actions configurées pour le jeu.
 * @param {LoyaltyActionSource[]} enabledSources Liste des plateformes activées pour l'organisation.
 * @returns {Promise<AdminGameSnapshot | null>} Snapshot rafraîchi après sauvegarde.
 * @example
 * await saveActionsConfiguration(db, localStorage, snapshot, rows, ["google", "instagram"]);
 */
export async function saveActionsConfiguration(
  client: DbClient,
  storage: Storage,
  snapshot: AdminGameSnapshot,
  actions: GameActionSettings[],
  enabledSources: LoyaltyActionSource[],
): Promise<AdminGameSnapshot | null> {
  const nextEnabled = enabledSources.length > 0 ? [...new Set(enabledSources)] : ["google"];
  const allSources = [...new Set([...ALL_ACTION_SOURCES, ...nextEnabled, ...actions.map((action) => action.source)])];

  const upsertRows = allSources.map((source) => ({
    org_id: snapshot.orgId,
    key: source,
    label: ACTION_LABELS[source],
    enabled: nextEnabled.includes(source),
    points: 0,
  }));

  const { error } = await client.from("actions").upsert(upsertRows, { onConflict: "org_id,key" });
  if (error) {
    // #region debug-point admin-save-actions
    emitAdminGameDebug("save-actions:error", {
      gameId: snapshot.gameId,
      orgId: snapshot.orgId,
      actionsCount: actions.length,
      enabledSources: nextEnabled,
      error: typeof error === "object" && error !== null && "message" in error ? String((error as { message?: unknown }).message ?? "") : null,
    });
    // #endregion
    return null;
  }
  // #region debug-point admin-save-actions
  emitAdminGameDebug("save-actions:upsert-success", {
    gameId: snapshot.gameId,
    orgId: snapshot.orgId,
    actionsCount: actions.length,
    enabledSources: nextEnabled,
  });
  // #endregion

  return refreshSnapshotAfterConfigWrite(client, storage, snapshot, { actions });
}

/**
 * Met à jour uniquement la liste des plateformes activées dans la table `actions`.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {Storage} storage Stockage navigateur utilisé par les pages admin.
 * @param {AdminGameSnapshot} snapshot Snapshot courant.
 * @param {LoyaltyActionSource[]} enabledSources Plateformes actives.
 * @returns {Promise<AdminGameSnapshot | null>} Snapshot rafraîchi après sauvegarde.
 * @example
 * await saveEnabledActions(db, localStorage, snapshot, ["google", "instagram"]);
 */
export async function saveEnabledActions(
  client: DbClient,
  storage: Storage,
  snapshot: AdminGameSnapshot,
  enabledSources: LoyaltyActionSource[],
): Promise<AdminGameSnapshot | null> {
  return saveActionsConfiguration(client, storage, snapshot, snapshot.actions, enabledSources);
}

/**
 * Sauvegarde les gains dans `prizes` puis duplique une représentation UI dans `configs.data.prizes`.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {Storage} storage Stockage navigateur utilisé par les pages admin.
 * @param {AdminGameSnapshot} snapshot Snapshot courant.
 * @param {GamePrizeSettings[]} prizes Liste des gains à persister.
 * @returns {Promise<AdminGameSnapshot | null>} Snapshot rafraîchi après sauvegarde.
 * @example
 * await savePrizesConfiguration(db, localStorage, snapshot, gains);
 */
export async function savePrizesConfiguration(
  client: DbClient,
  storage: Storage,
  snapshot: AdminGameSnapshot,
  prizes: GamePrizeSettings[],
  wheelPatch?: Partial<GameWheelSettings>,
): Promise<AdminGameSnapshot | null> {
  const { error: deleteError } = await client.from("prizes").delete().eq("game_id", snapshot.gameId);
  if (deleteError) {
    // #region debug-point admin-save-prizes
    emitAdminGameDebug("save-prizes:delete-error", {
      gameId: snapshot.gameId,
      orgId: snapshot.orgId,
      prizesCount: prizes.length,
      error:
        typeof deleteError === "object" && deleteError !== null && "message" in deleteError
          ? String((deleteError as { message?: unknown }).message ?? "")
          : null,
    });
    // #endregion
    return null;
  }

  if (prizes.length > 0) {
    const insertRows = prizes.map((prize, index) => {
      const quantity = Number(prize.stockInitial);
      return {
        org_id: snapshot.orgId,
        game_id: snapshot.gameId,
        position: index,
        label: prize.name,
        value: prize.name,
        probability: Math.max(0, Math.min(1, prize.probability / 100)),
        quantity: prize.stockUnlimited ? null : Number.isFinite(quantity) ? Math.max(0, Math.floor(quantity)) : 0,
        is_active: true,
      };
    });

    const { error: insertError } = await client.from("prizes").insert(insertRows);
    if (insertError) {
      // #region debug-point admin-save-prizes
      emitAdminGameDebug("save-prizes:insert-error", {
        gameId: snapshot.gameId,
        orgId: snapshot.orgId,
        prizesCount: prizes.length,
        error:
          typeof insertError === "object" && insertError !== null && "message" in insertError
            ? String((insertError as { message?: unknown }).message ?? "")
            : null,
      });
      // #endregion
      return null;
    }
  }

  // #region debug-point admin-save-prizes
  emitAdminGameDebug("save-prizes:db-success", {
    gameId: snapshot.gameId,
    orgId: snapshot.orgId,
    prizesCount: prizes.length,
    lossProbabilityPct: wheelPatch?.lossProbabilityPct ?? snapshot.wheel.lossProbabilityPct,
  });
  // #endregion

  const nextWheel = wheelPatch ? { ...snapshot.wheel, ...wheelPatch } : snapshot.wheel;
  return refreshSnapshotAfterConfigWrite(client, storage, snapshot, { prizes, wheel: nextWheel });
}

/**
 * Persiste uniquement le snapshot de config roue/gains après une écriture SQL déjà effectuée.
 *
 * Utile pour les flux onboarding qui délèguent la mise à jour de `games`/`prizes` à une RPC
 * sécurisée mais doivent toujours versionner `configs.data`.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {Storage} storage Stockage navigateur utilisé par les pages admin.
 * @param {AdminGameSnapshot} snapshot Snapshot courant.
 * @param {GamePrizeSettings[]} prizes Gains à refléter dans `configs.data.prizes`.
 * @param {Partial<GameWheelSettings>} wheelPatch Patch roue à refléter dans `configs.data.wheel`.
 * @returns {Promise<AdminGameSnapshot | null>} Snapshot rafraîchi après écriture de config.
 * @example
 * await saveWheelConfigurationSnapshot(db, localStorage, snapshot, gains, { lossProbabilityPct: 15 });
 */
export async function saveWheelConfigurationSnapshot(
  client: DbClient,
  storage: Storage,
  snapshot: AdminGameSnapshot,
  prizes: GamePrizeSettings[],
  wheelPatch?: Partial<GameWheelSettings>,
): Promise<AdminGameSnapshot | null> {
  const nextWheel = wheelPatch ? { ...snapshot.wheel, ...wheelPatch } : snapshot.wheel;
  return refreshSnapshotAfterConfigWrite(client, storage, snapshot, { prizes, wheel: nextWheel });
}

/**
 * Met à jour les métadonnées de base du jeu (`games.name`, `games.is_active`).
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {Storage} storage Stockage navigateur utilisé par les pages admin.
 * @param {AdminGameSnapshot} snapshot Snapshot courant.
 * @param {{ name?: string; isActive?: boolean }} patch Mise à jour à appliquer.
 * @returns {Promise<AdminGameSnapshot | null>} Snapshot rafraîchi après sauvegarde.
 * @example
 * await saveGameBasics(db, localStorage, snapshot, { name: "Roue Été", isActive: true });
 */
export async function saveGameBasics(
  client: DbClient,
  storage: Storage,
  snapshot: AdminGameSnapshot,
  patch: { name?: string; isActive?: boolean },
): Promise<AdminGameSnapshot | null> {
  const nextName = trimString(patch.name) ?? snapshot.name;
  const nextIsActive = typeof patch.isActive === "boolean" ? patch.isActive : snapshot.isActive;
  const { error } = await client
    .from("games")
    .update({
      name: nextName,
      is_active: nextIsActive,
    })
    .eq("id", snapshot.gameId);

  if (error) return null;
  const nextSnapshot = await loadSelectedGameSnapshot(client, storage);
  if (!nextSnapshot) return null;
  syncSnapshotToLocalStorage(storage, nextSnapshot);
  return nextSnapshot;
}

/**
 * Construit le lien public `/play` pour le snapshot courant.
 *
 * @param {AdminGameSnapshot} snapshot Snapshot courant.
 * @returns {string} URL absolue si `window.location.origin` est disponible, sinon `"/play"`.
 * @example
 * const playLink = buildSnapshotPlayLink(snapshot);
 */
export function buildSnapshotPlayLink(snapshot: AdminGameSnapshot): string {
  const origin = getOrigin();
  if (!origin) return "/play";

  try {
    return buildPlayLink({
      origin,
      gameId: snapshot.gameId,
    });
  } catch {
    return "/play";
  }
}
