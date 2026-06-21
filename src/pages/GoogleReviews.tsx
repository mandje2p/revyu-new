import { useEffect, useState } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { ToggleSwitch } from "../components/ui/toggle-switch";
import { BrandLogo } from "../components/BrandLogo";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { useTheme } from "../contexts/ThemeContext";
import { useLanguage } from "../contexts/LanguageContext";
import { getSelectedGameId } from "../lib/adminGame";
import { ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";
import { ensureDefaultOrgForUser } from "../lib/org";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { loadGooglePlaceIdForOrg, loadOrgBusinessConfigsForOrg, saveGooglePlaceIdForOrg } from "../lib/orgConfigs";
import { GooglePlaceSearchInput } from "../components/GooglePlaceSearchInput";
import { Link } from "react-router-dom";

type Review = {
  id: string;
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: string | null;
};

type PlacesSyncPayload = {
  averageRating: number | null;
  totalReviewCount: number | null;
  reviews: Review[];
  placeId: string | null;
  placeName: string | null;
  url: string | null;
};

type AutoReplySettings = {
  enabled: boolean;
  minRating: 4 | 5;
  template: string;
};

const STORAGE_KEY = "revyu:autoReplySettings";
const GOOGLE_PLACES_SYNC_STORAGE_KEY = "revyu:googlePlacesSync.v1";
const DEFAULT_GOOGLE_PLACES_SCOPE = "default";

const defaultSettings: AutoReplySettings = {
  enabled: false,
  minRating: 4,
  template:
    "Merci {name} pour votre avis ! Nous sommes ravis que votre expérience ait été positive. À très bientôt.",
};

type StoredPlacesSyncEntry = {
  placeIdInput: string;
  syncPayload: PlacesSyncPayload | null;
};

type StoredPlacesSyncState = Record<string, StoredPlacesSyncEntry>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function safeTrim(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeStoredReview(value: unknown): Review | null {
  if (!isRecord(value)) return null;
  const rating = Number(value.rating);
  if (![1, 2, 3, 4, 5].includes(rating)) return null;

  return {
    id: safeTrim(value.id) || `review-${Date.now()}`,
    author: safeTrim(value.author) || "Google user",
    rating: rating as Review["rating"],
    comment: typeof value.comment === "string" ? value.comment : "",
    createdAt: typeof value.createdAt === "string" ? value.createdAt : null,
  };
}

function normalizeStoredPlacesSyncPayload(value: unknown): PlacesSyncPayload | null {
  if (!isRecord(value)) return null;

  return {
    averageRating: typeof value.averageRating === "number" ? value.averageRating : null,
    totalReviewCount: typeof value.totalReviewCount === "number" ? value.totalReviewCount : null,
    reviews: Array.isArray(value.reviews) ? value.reviews.map(normalizeStoredReview).filter((review): review is Review => Boolean(review)) : [],
    placeId: safeTrim(value.placeId) || null,
    placeName: safeTrim(value.placeName) || null,
    url: safeTrim(value.url) || null,
  };
}

/**
 * Retourne la portée de cache locale associée à la page Google courante.
 *
 * La portée est basée sur le `gameId` sélectionné afin d'éviter de mélanger
 * les synchronisations de plusieurs jeux dans le même navigateur.
 *
 * @param {string | null | undefined} gameId Identifiant du jeu sélectionné.
 * @returns {string} Portée exploitable pour le cache local.
 * @example
 * getGooglePlacesSyncScope("game-1"); // => "game-1"
 */
function getGooglePlacesSyncScope(gameId?: string | null): string {
  const trimmed = safeTrim(gameId);
  return trimmed || DEFAULT_GOOGLE_PLACES_SCOPE;
}

/**
 * Lit l'état de synchronisation Google persisté dans `localStorage`.
 *
 * @returns {StoredPlacesSyncState} Cache indexé par portée (`gameId` ou fallback).
 * @throws {never} Retourne un objet vide si le stockage est absent ou invalide.
 * @example
 * const syncState = readStoredPlacesSyncState();
 */
function readStoredPlacesSyncState(): StoredPlacesSyncState {
  try {
    const raw = window.localStorage.getItem(GOOGLE_PLACES_SYNC_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return {};

    return Object.entries(parsed).reduce<StoredPlacesSyncState>((acc, [scope, value]) => {
      if (!isRecord(value)) return acc;
      acc[scope] = {
        placeIdInput: typeof value.placeIdInput === "string" ? value.placeIdInput : "",
        syncPayload: normalizeStoredPlacesSyncPayload(value.syncPayload),
      };
      return acc;
    }, {});
  } catch {
    return {};
  }
}

/**
 * Persiste localement la dernière page Google synchronisée pour un jeu.
 *
 * @param {string} scope Portée de stockage (`gameId` ou fallback).
 * @param {StoredPlacesSyncEntry} entry Dernier placeId et payload synchronisé.
 * @returns {void}
 * @throws {never} Les erreurs `localStorage` sont ignorées.
 * @example
 * persistStoredPlacesSyncEntry("game-1", { placeIdInput: "ChIJ...", syncPayload: null });
 */
function persistStoredPlacesSyncEntry(scope: string, entry: StoredPlacesSyncEntry): void {
  try {
    const nextState = {
      ...readStoredPlacesSyncState(),
      [scope]: entry,
    };
    window.localStorage.setItem(GOOGLE_PLACES_SYNC_STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // ignore
  }
}

/**
 * Parse les réglages de réponse automatique stockés en localStorage.
 *
 * @param {string | null} value Valeur JSON brute lue depuis le stockage navigateur.
 * @returns {AutoReplySettings | null} Réglages valides ou `null` si le payload est absent/invalide.
 * @throws {never} Ne lève pas d'erreur ; tout JSON invalide ou schéma incomplet retourne `null`.
 * @example
 * parseStoredSettings('{"enabled":true,"minRating":5,"template":"Merci {name}"}');
 */
export const parseStoredSettings = (value: string | null): AutoReplySettings | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<AutoReplySettings>;
    if (typeof parsed !== "object" || parsed === null) return null;
    if (typeof parsed.enabled !== "boolean") return null;
    if (parsed.minRating !== 4 && parsed.minRating !== 5) return null;
    if (typeof parsed.template !== "string") return null;
    return { enabled: parsed.enabled, minRating: parsed.minRating, template: parsed.template };
  } catch {
    return null;
  }
};

/**
 * Gère la synchronisation Google Places et les réglages de réponse automatique premium.
 *
 * @returns {JSX.Element} Page Reviews connectée au cache local et à Supabase.
 * @throws {Error} Si le composant est rendu hors `ThemeProvider` ou `LanguageProvider`.
 * @example
 * <Route path="/google-reviews" element={<GoogleReviews />} />
 */
export const GoogleReviews = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const { t } = useLanguage();
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncPayload, setSyncPayload] = useState<PlacesSyncPayload | null>(null);
  const [placeIdInput, setPlaceIdInput] = useState("");
  const [lockedPlaceId, setLockedPlaceId] = useState<string | null>(null);
  const [isPlaceIdLocked, setIsPlaceIdLocked] = useState(false);
  const [orgContext, setOrgContext] = useState<{ orgId: string; gameId: string } | null>(null);
  const [placeIdSaveError, setPlaceIdSaveError] = useState<string | null>(null);
  const [storageScope, setStorageScope] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_GOOGLE_PLACES_SCOPE;
    return getGooglePlacesSyncScope(getSelectedGameId(window.localStorage));
  });

  const [settings, setSettings] = useState<AutoReplySettings>(defaultSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = parseStoredSettings(localStorage.getItem(STORAGE_KEY));
    if (stored) setSettings(stored);
  }, []);

  useEffect(() => {
    const cached = readStoredPlacesSyncState()[storageScope];
    if (!cached) return;
    setPlaceIdInput(cached.placeIdInput);
    setSyncPayload(cached.syncPayload);
  }, [storageScope]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    (async () => {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData?.user) return;

      const orgId = await ensureDefaultOrgForUser(supabase, authData.user);
      if (!orgId) return;

      const selectedGameId = getSelectedGameId(window.localStorage);
      let gameId: string | null = null;

      if (selectedGameId) {
        const { data, error } = await supabase.from("games").select("org_id").eq("id", selectedGameId).maybeSingle<{ org_id: string }>();
        if (!error && data?.org_id === orgId) {
          gameId = selectedGameId;
        }
      }

      if (!gameId) {
        gameId = await ensureDefaultGameForOrg(supabase, orgId);
      }

      if (!gameId) return;

      seedGamesStorage(window.localStorage, gameId, { orgId, forceSelectedId: true });
      const nextScope = getGooglePlacesSyncScope(gameId);
      setStorageScope(nextScope);
      setOrgContext({ orgId, gameId });

      const storedSyncState = readStoredPlacesSyncState();
      const cachedEntry = storedSyncState[nextScope] ?? storedSyncState[DEFAULT_GOOGLE_PLACES_SCOPE] ?? null;
      const orgConfigs = await loadOrgBusinessConfigsForOrg(supabase, orgId);
      const orgPlaceId = orgConfigs?.placeId ?? null;
      setLockedPlaceId(orgPlaceId);
      setIsPlaceIdLocked(Boolean(orgPlaceId));
      const storedPlaceId = orgPlaceId ? orgPlaceId : await loadGooglePlaceIdForOrg(supabase, orgId);
      if (cachedEntry) {
        const cachedPayload = cachedEntry.syncPayload;
        const shouldDropCachedPayload =
          Boolean(orgPlaceId) && Boolean(cachedPayload?.placeId) && cachedPayload?.placeId !== orgPlaceId;
        const nextEntry: StoredPlacesSyncEntry = {
          placeIdInput: storedPlaceId ?? cachedEntry.placeIdInput,
          syncPayload: shouldDropCachedPayload ? null : cachedEntry.syncPayload,
        };
        setPlaceIdInput(nextEntry.placeIdInput);
        setSyncPayload(nextEntry.syncPayload);
        persistStoredPlacesSyncEntry(nextScope, nextEntry);
        return;
      }

      if (storedPlaceId) {
        setPlaceIdInput(storedPlaceId);
        persistStoredPlacesSyncEntry(nextScope, {
          placeIdInput: storedPlaceId,
          syncPayload: null,
        });
      }
    })().catch(() => null);
  }, []);

  const formatReviewDate = (value: string | null): string => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date);
  };

  /**
   * Déclenche une synchro Google Places via l'API interne.
   *
   * @returns {Promise<void>}
   * @throws {Error} Erreur métier si l'API répond en erreur.
   * @example
   * await syncGooglePlaces();
   */
  const syncGooglePlaces = async (): Promise<void> => {
    const trimmedInput = placeIdInput.trim();
    let placeIdToUse: string | null = lockedPlaceId ? lockedPlaceId : trimmedInput ? trimmedInput : null;

    if (!placeIdToUse && isSupabaseConfigured && supabase && orgContext) {
      placeIdToUse = await loadGooglePlaceIdForOrg(supabase, orgContext.orgId);
      if (placeIdToUse) setPlaceIdInput(placeIdToUse);
    }

    const response = await fetch("/api/google-places-details", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(placeIdToUse ? { placeId: placeIdToUse } : {}),
    });

    if (!response.ok) {
      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      const errorMessage =
        typeof payload === "object" && payload !== null && "error" in payload && typeof (payload as any).error === "string"
          ? (payload as any).error
          : `Erreur lors de la synchronisation Google Places (HTTP ${response.status})`;
      throw new Error(errorMessage);
    }

    const payload = (await response.json()) as PlacesSyncPayload;
    setSyncPayload(payload);
    const persistedPlaceId = payload.placeId ?? placeIdToUse ?? null;
    if (persistedPlaceId) {
      setPlaceIdInput(persistedPlaceId);
    }
    persistStoredPlacesSyncEntry(storageScope, {
      placeIdInput: persistedPlaceId ?? placeIdInput,
      syncPayload: payload,
    });
  };

  /**
   * Met à jour le `placeId` actif et le persiste côté org (configs) si disponible.
   *
   * @param {string} placeId PlaceId Google sélectionné.
   * @returns {Promise<void>}
   * @throws {never} N'émet pas d'exception : en cas d'échec, renseigne `placeIdSaveError`.
   * @example
   * await handlePlaceIdChange("ChIJ...");
   */
  const handlePlaceIdChange = async (placeId: string) => {
    setPlaceIdSaveError(null);
    setPlaceIdInput(placeId);
    persistStoredPlacesSyncEntry(storageScope, {
      placeIdInput: placeId,
      syncPayload,
    });

    if (isSupabaseConfigured && supabase && orgContext) {
      const ok = await saveGooglePlaceIdForOrg(supabase, {
        orgId: orgContext.orgId,
        gameId: orgContext.gameId,
        placeId,
      });
      if (!ok) {
        setPlaceIdSaveError("Impossible de sauvegarder le Google Place ID");
      }
    }
  };

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  return (
    <PremiumPage gradient={currentTheme.colors.backgroundGradient}>
      <PremiumHero
        eyebrow="Réputation premium"
        title="Réputation Google"
        description="Synchronisez la note, les avis récents et votre stratégie de réponse automatique dans une expérience alignée avec l'onboarding premium."
        badge={syncPayload ? "Synchronisé" : "En attente"}
      />

      <div className="rounded-[28px] border border-white/60 bg-white/50 p-4 shadow-[0_24px_80px_rgba(77,46,129,0.08)] backdrop-blur-sm sm:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="rounded-[22px] border-0 lg:col-span-3" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full bg-white border border-gray-100 flex items-center justify-center">
                    <BrandLogo domain="google.com" alt="Google Business" className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-[#2d2d2d] text-[16px] font-semibold">Google Places</h2>
                    <p className="text-[#6b7280] text-[12px]">
                      Synchronisez la note et les derniers avis publics via Google Places Details.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="min-w-0">
                  <div className="w-full sm:w-[360px]">
                    {isPlaceIdLocked ? (
                      <div className="space-y-2">
                        <div className="rounded-[16px] border border-gray-200 bg-white px-3 py-2">
                          <div className="text-[11px] text-[#6b7280]">Établissement configuré dans Business</div>
                          <div className="text-[12px] font-medium text-[#2d2d2d] break-all">{lockedPlaceId}</div>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-[11px] text-[#6b7280]">Pour changer le Google Place ID, modifiez la fiche Business.</div>
                          <Button asChild variant="outline" size="sm" className="shrink-0">
                            <Link to="/business">Ouvrir Business</Link>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <GooglePlaceSearchInput
                          id="google-place-search"
                          label="Rechercher un établissement"
                          placeholder="Tapez un nom, une adresse…"
                          placeId={placeIdInput}
                          onPlaceIdChange={handlePlaceIdChange}
                        />
                        {placeIdSaveError ? <div className="mt-1 text-[11px] text-red-700">{placeIdSaveError}</div> : null}
                      </>
                    )}
                  </div>
                </div>

              <div className="flex items-center gap-3">
                <Button
                  className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-2 h-auto"
                  onClick={() => {
                    setSyncError(null);
                    setIsSyncing(true);
                    syncGooglePlaces()
                      .catch((error) => {
                        setIsSyncing(false);
                        setSyncPayload(null);
                        setSyncError(error instanceof Error ? error.message : "Impossible de synchroniser Google Places");
                      })
                      .finally(() => {
                        setIsSyncing(false);
                      });
                  }}
                  disabled={isSyncing}
                >
                  {isSyncing ? "Synchronisation…" : "Synchroniser"}
                </Button>
              </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[22px] border-0 lg:col-span-2" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-white border border-gray-100 flex items-center justify-center">
                    <BrandLogo domain="google.com" alt="Google" className="w-4 h-4" />
                  </span>
                  <h2 className="text-[#2d2d2d] text-[16px] font-semibold">{t("googleReviews.inbox.title")}</h2>
                </div>
                <p className="text-[#6b7280] text-[12px]">{t("googleReviews.inbox.subtitle")}</p>
              </div>
            </div>

            {syncError ? (
              <div className="rounded-[16px] border border-red-100 bg-red-50 px-4 py-3 text-[12px] text-red-700">
                {syncError}
              </div>
            ) : syncPayload ? (
              <div className="space-y-4">
                <div className="rounded-[18px] border border-gray-100 bg-white px-4 py-3">
                  <div className="text-[10px] uppercase tracking-wide text-[#9ca3af]">Note Google</div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="text-[22px] font-semibold text-[#2d2d2d]">
                      {typeof syncPayload.averageRating === "number" ? syncPayload.averageRating.toFixed(1) : "—"}
                    </div>
                    <div className="text-[12px] text-[#6b7280]">
                      {typeof syncPayload.totalReviewCount === "number"
                        ? `${syncPayload.totalReviewCount} avis`
                        : "Nombre d'avis indisponible"}
                    </div>
                  </div>
                  {syncPayload.placeName || syncPayload.placeId ? (
                    <div className="mt-2 text-[11px] text-[#9ca3af] break-all">
                      {syncPayload.placeName ? syncPayload.placeName : syncPayload.placeId}
                    </div>
                  ) : null}
                </div>

                {syncPayload.reviews.length === 0 ? (
                  <div className="text-[12px] text-[#6b7280]">Aucun avis récupéré.</div>
                ) : (
                  <div className="space-y-3">
                    {syncPayload.reviews.map((review) => (
                      <div key={review.id} className="bg-white rounded-[16px] border border-gray-100 p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[#2d2d2d] text-[13px] font-semibold truncate">{review.author}</span>
                              <span className="rounded-full bg-[#f3f4f6] px-2 py-1 text-[10px] font-medium text-[#6b7280]">
                                Google
                              </span>
                              <span className="text-[#ffac00] text-[12px]">
                                {"★".repeat(review.rating)}
                                <span className="text-[#e5e7eb]">{"★".repeat(5 - review.rating)}</span>
                              </span>
                            </div>
                            <p className="text-[#6b7280] text-[12px] mt-1 whitespace-pre-line">{review.comment || "—"}</p>
                          </div>
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <span className="text-[10px] text-[#9ca3af]">{formatReviewDate(review.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="min-h-[220px] flex items-center justify-center">
                <div className="text-center">
                  <div className="text-[14px] font-semibold text-[#2d2d2d]">Aucune donnée synchronisée</div>
                  <p className="text-[12px] text-[#6b7280] mt-2">
                    Cliquez sur Synchroniser pour récupérer la note et les derniers avis Google.
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <h2 className="text-[#2d2d2d] text-[16px] font-semibold mb-1">{t("googleReviews.autoReply.title")}</h2>
            <p className="text-[#6b7280] text-[12px] mb-5">{t("googleReviews.autoReply.subtitle")}</p>

            <div className="space-y-4">
              <label className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[12px] font-medium text-[#2d2d2d]">
                    {t("googleReviews.autoReply.enable")}
                  </div>
                  <div className="text-[11px] text-[#6b7280]">
                    {t("googleReviews.autoReply.enableHint")}
                  </div>
                </div>
                <ToggleSwitch
                  checked={settings.enabled}
                  onCheckedChange={(checked) => setSettings((s) => ({ ...s, enabled: checked }))}
                />
              </label>

              <div>
                <div className="text-[12px] font-medium text-[#2d2d2d] mb-2">
                  {t("googleReviews.autoReply.minRating")}
                </div>
                <div className="flex gap-2">
                  {[4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, minRating: value as 4 | 5 }))}
                      className={`flex-1 rounded-[16px] px-3 py-2 text-[12px] border transition-colors ${
                        settings.minRating === value
                          ? "bg-[#2a2a2a] text-theme-primary border-[#2a2a2a]"
                          : "bg-white text-[#2d2d2d] border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      {t("googleReviews.autoReply.minRatingValue").replace("{rating}", String(value))}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[12px] font-medium text-[#2d2d2d] mb-2">
                  {t("googleReviews.autoReply.template")}
                </div>
                <textarea
                  value={settings.template}
                  onChange={(e) => setSettings((s) => ({ ...s, template: e.target.value }))}
                  rows={7}
                  className="w-full rounded-[16px] border border-gray-200 bg-white px-3 py-2 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
                <p className="text-[10px] text-[#9ca3af] mt-2">
                  {t("googleReviews.autoReply.variablesHint")}
                </p>
              </div>

              <Button
                onClick={handleSave}
                className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary rounded-[18px] px-4 py-3 h-auto"
              >
                {saved ? t("googleReviews.autoReply.saved") : t("googleReviews.autoReply.save")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      </div>
    </PremiumPage>
  );
};
