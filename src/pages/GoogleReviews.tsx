import { useEffect, useMemo, useRef, useState } from "react";
import { BrandLogo } from "../components/BrandLogo";
import { Button, Card, CardTitle, EmptyState, NinaPage, PageHeader, Stars, ninaButtonClasses } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { ExternalLinkIcon, RefreshCwIcon, StarIcon } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { getSelectedGameId } from "../lib/adminGame";
import { ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";
import { ensureDefaultOrgForUser } from "../lib/org";
import { isDbConfigured, db } from "../lib/dbClient";
import { loadGooglePlaceIdForOrg, loadOrgBusinessConfigsForOrg, saveGooglePlaceIdForOrg } from "../lib/orgConfigs";
import { GooglePlaceSearchInput } from "../components/GooglePlaceSearchInput";
import { AutoReplySettingsCard } from "../components/AutoReplySettingsCard";
import { ReviewApprovalCard } from "../components/ReviewApprovalCard";
import { DEFAULT_AUTO_REPLY_SETTINGS, loadAutoReplySettings, type AutoReplySettings } from "../lib/autoReply";
import { fetchReviewReplies } from "../lib/reviewReplies";
import { Link, useSearchParams } from "react-router-dom";
import { GoogleBusinessConnectCard } from "../components/GoogleBusinessConnectCard";
import { useToast } from "../components/Toast";
import {
  fetchGoogleBusinessReviews,
  fetchGoogleBusinessStatus,
  googleBusinessReturnMessage,
  type GoogleBusinessReviews,
  type GoogleBusinessStatus,
} from "../lib/googleBusiness";
import { API_BASE_URL } from "../lib/apiClient";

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

const GOOGLE_PLACES_SYNC_STORAGE_KEY = "revyu:googlePlacesSync.v1";
const DEFAULT_GOOGLE_PLACES_SCOPE = "default";

type StoredPlacesSyncEntry = {
  placeIdInput: string;
  syncPayload: PlacesSyncPayload | null;
  /** Date de la dernière synchro réussie (ISO). */
  syncedAt?: string | null;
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
        syncedAt: typeof value.syncedAt === "string" ? value.syncedAt : null,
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
 * Gère la synchronisation Google Places et les réglages de réponse automatique premium.
 *
 * @returns {JSX.Element} Page Reviews connectée au cache local et à la base MySQL.
 * @throws {Error} Si le composant est rendu hors `ThemeProvider` ou `LanguageProvider`.
 * @example
 * <Route path="/google-reviews" element={<GoogleReviews />} />
 */
export const GoogleReviews = (): JSX.Element => {
  const { t } = useLanguage();
  const reveal = useStaggeredReveal();
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncPayload, setSyncPayload] = useState<PlacesSyncPayload | null>(null);
  const [placeIdInput, setPlaceIdInput] = useState("");
  const [lockedPlaceId, setLockedPlaceId] = useState<string | null>(null);
  const [isPlaceIdLocked, setIsPlaceIdLocked] = useState(false);
  const [orgContext, setOrgContext] = useState<{ orgId: string; gameId: string } | null>(null);
  const [placeIdSaveError, setPlaceIdSaveError] = useState<string | null>(null);
  const [replySettings, setReplySettings] = useState<AutoReplySettings>(DEFAULT_AUTO_REPLY_SETTINGS);
  const [areReplySettingsLoaded, setAreReplySettingsLoaded] = useState(false);
  const [shouldAutoSync, setShouldAutoSync] = useState(false);
  const hasAutoSynced = useRef(false);
  const [repliedIds, setRepliedIds] = useState<Set<string>>(() => new Set());
  const [businessName, setBusinessName] = useState<string | null>(null);
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [gbpStatus, setGbpStatus] = useState<GoogleBusinessStatus | null>(null);
  const [gbpReviews, setGbpReviews] = useState<GoogleBusinessReviews | null>(null);
  const isGbpLinked = Boolean(gbpStatus?.enabled && gbpStatus.connected && gbpStatus.location);
  const [storageScope, setStorageScope] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_GOOGLE_PLACES_SCOPE;
    return getGooglePlacesSyncScope(getSelectedGameId(window.localStorage));
  });


  useEffect(() => {
    const cached = readStoredPlacesSyncState()[storageScope];
    if (!cached) return;
    setPlaceIdInput(cached.placeIdInput);
    setSyncPayload(cached.syncPayload);
  }, [storageScope]);

  useEffect(() => {
    if (!isDbConfigured || !db) return;

    (async () => {
      const { data: authData } = await db.auth.getUser();
      if (!authData?.user) return;

      const orgId = await ensureDefaultOrgForUser(db, authData.user);
      if (!orgId) return;

      const selectedGameId = getSelectedGameId(window.localStorage);
      let gameId: string | null = null;

      if (selectedGameId) {
        const { data, error } = await db.from("games").select("org_id").eq("id", selectedGameId).maybeSingle<{ org_id: string }>();
        if (!error && data?.org_id === orgId) {
          gameId = selectedGameId;
        }
      }

      if (!gameId) {
        gameId = await ensureDefaultGameForOrg(db, orgId);
      }

      if (!gameId) return;

      seedGamesStorage(window.localStorage, gameId, { orgId, forceSelectedId: true });
      const nextScope = getGooglePlacesSyncScope(gameId);
      setStorageScope(nextScope);
      setOrgContext({ orgId, gameId });

      const storedSyncState = readStoredPlacesSyncState();
      const cachedEntry = storedSyncState[nextScope] ?? storedSyncState[DEFAULT_GOOGLE_PLACES_SCOPE] ?? null;
      const orgConfigs = await loadOrgBusinessConfigsForOrg(db, orgId);
      setBusinessName(orgConfigs?.name ?? null);
      loadAutoReplySettings(db, orgId)
        .then(setReplySettings)
        .catch(() => null)
        .finally(() => setAreReplySettingsLoaded(true));
      fetchReviewReplies()
        .then((replies) => setRepliedIds(new Set(replies.map((reply) => reply.review_id))))
        .catch(() => null);
      const orgPlaceId = orgConfigs?.placeId ?? null;
      setLockedPlaceId(orgPlaceId);
      setIsPlaceIdLocked(Boolean(orgPlaceId));
      const storedPlaceId = orgPlaceId ? orgPlaceId : await loadGooglePlaceIdForOrg(db, orgId);
      if (cachedEntry) {
        const cachedPayload = cachedEntry.syncPayload;
        const shouldDropCachedPayload =
          Boolean(orgPlaceId) && Boolean(cachedPayload?.placeId) && cachedPayload?.placeId !== orgPlaceId;
        const nextEntry: StoredPlacesSyncEntry = {
          placeIdInput: storedPlaceId ?? cachedEntry.placeIdInput,
          syncPayload: shouldDropCachedPayload ? null : cachedEntry.syncPayload,
          syncedAt: shouldDropCachedPayload ? null : cachedEntry.syncedAt ?? null,
        };
        setPlaceIdInput(nextEntry.placeIdInput);
        setSyncPayload(nextEntry.syncPayload);
        persistStoredPlacesSyncEntry(nextScope, nextEntry);
        if (nextEntry.placeIdInput) setShouldAutoSync(true);
        return;
      }

      if (storedPlaceId) {
        setShouldAutoSync(true);
        setPlaceIdInput(storedPlaceId);
        persistStoredPlacesSyncEntry(nextScope, {
          placeIdInput: storedPlaceId,
          syncPayload: null,
        });
      }
    })().catch(() => null);
  }, []);

  // Fiche Google Business Profile reliée : avis complets et publication des réponses sur Google.
  useEffect(() => {
    fetchGoogleBusinessStatus()
      .then(setGbpStatus)
      .catch(() => setGbpStatus({ enabled: false, connected: false }));
  }, []);

  // Retour de l'écran d'autorisation Google (`?gbp=connected|cancelled|scope|error`).
  useEffect(() => {
    const notice = googleBusinessReturnMessage(searchParams.get("gbp"));
    if (!notice) return;
    pushToast(notice);
    const next = new URLSearchParams(searchParams);
    next.delete("gbp");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, pushToast]);

  useEffect(() => {
    if (!isGbpLinked) {
      setGbpReviews(null);
      return;
    }
    let cancelled = false;
    fetchGoogleBusinessReviews()
      .then((data) => {
        if (!cancelled) setGbpReviews(data);
      })
      .catch((error) => {
        if (!cancelled) setSyncError(error instanceof Error ? error.message : "Impossible de charger les avis Google.");
      });
    return () => {
      cancelled = true;
    };
  }, [isGbpLinked]);

  /** Avis affichés : ceux de la fiche reliée (complets, avec les réponses déjà publiées), sinon ceux de Google Places. */
  const displayPayload = useMemo<PlacesSyncPayload | null>(() => {
    if (!gbpReviews) return syncPayload;
    return {
      placeId: syncPayload?.placeId ?? lockedPlaceId,
      placeName: syncPayload?.placeName ?? gbpStatus?.location?.title ?? null,
      url: syncPayload?.url ?? null,
      averageRating: gbpReviews.averageRating ?? syncPayload?.averageRating ?? null,
      totalReviewCount: gbpReviews.totalReviewCount ?? syncPayload?.totalReviewCount ?? null,
      reviews: gbpReviews.reviews,
    };
  }, [gbpReviews, syncPayload, lockedPlaceId, gbpStatus]);
  const publishedReplies = useMemo(
    () => new Map((gbpReviews?.reviews ?? []).filter((review) => review.reply).map((review) => [review.id, review.reply as string])),
    [gbpReviews],
  );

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

    if (!placeIdToUse && isDbConfigured && db && orgContext) {
      placeIdToUse = await loadGooglePlaceIdForOrg(db, orgContext.orgId);
      if (placeIdToUse) setPlaceIdInput(placeIdToUse);
    }

    const response = await fetch(`${API_BASE_URL}/api/google-places-details`, {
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
        typeof payload === "object" && payload !== null && "error" in payload && typeof (payload as { error?: unknown }).error === "string"
          ? (payload as { error: string }).error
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
      syncedAt: new Date().toISOString(),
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

    if (isDbConfigured && db && orgContext) {
      const ok = await saveGooglePlaceIdForOrg(db, {
        orgId: orgContext.orgId,
        gameId: orgContext.gameId,
        placeId,
      });
      if (!ok) {
        setPlaceIdSaveError("Impossible de sauvegarder le Google Place ID");
      }
    }
  };

  const pendingReviews = useMemo(
    () =>
      (displayPayload?.reviews ?? []).filter(
        (review) => replySettings.rules[review.rating] === "approval" && !repliedIds.has(review.id) && !publishedReplies.has(review.id),
      ),
    [displayPayload, replySettings, repliedIds, publishedReplies],
  );

  const runSync = () => {
    setSyncError(null);
    setIsSyncing(true);
    syncGooglePlaces()
      .catch((error) => {
        setIsSyncing(false);
        setSyncPayload(null);
        setSyncError(error instanceof Error ? error.message : t("googleReviews.syncing"));
      })
      .finally(() => {
        setIsSyncing(false);
      });
  };
  // Synchro automatique à chaque ouverture de la page (le cache s'affiche en attendant).
  const runSyncRef = useRef(runSync);
  runSyncRef.current = runSync;
  useEffect(() => {
    if (!shouldAutoSync || !orgContext || isSyncing) return;
    setShouldAutoSync(false);
    if (hasAutoSynced.current) return;
    hasAutoSynced.current = true;
    runSyncRef.current();
  }, [shouldAutoSync, orgContext, isSyncing]);


  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow={t("nav.manageReviews")}
        title={t("googleReviews.title")}
        description={t("googleReviews.description")}
        actions={
          <>
            <Link to="/business" className={ninaButtonClasses("secondary")}>
              <ExternalLinkIcon className="h-4 w-4" strokeWidth={2.5} />
              {t("googleReviews.openBusiness")}
            </Link>
            <Button onClick={runSync} disabled={isSyncing}>
              <RefreshCwIcon className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} strokeWidth={2.5} />
              {isSyncing ? t("googleReviews.syncing") : t("googleReviews.sync")}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7">
          <Card {...reveal()}>
            {displayPayload ? (
              <div className="flex flex-wrap items-center gap-6">
                <div className="font-display text-[64px] leading-none text-nina-bordeaux">
                  {typeof displayPayload.averageRating === "number" ? displayPayload.averageRating.toFixed(1) : "—"}
                </div>
                <div className="min-w-0">
                  {typeof displayPayload.averageRating === "number" ? <Stars value={displayPayload.averageRating} size={20} /> : null}
                  <div className="mt-1 text-[16px] font-bold">
                    {typeof displayPayload.totalReviewCount === "number"
                      ? t("googleReviews.reviewCount").replace("{count}", displayPayload.totalReviewCount.toString())
                      : t("googleReviews.reviewCountUnavailable")}
                    {displayPayload.placeName ? (
                      <>
                        {" · "}
                        <span>{displayPayload.placeName}</span>
                      </>
                    ) : null}
                  </div>
                  {lockedPlaceId || displayPayload.placeId ? (
                    <div className="mt-1 break-all text-[13px] text-nina-muted">
                      Place ID {lockedPlaceId ?? displayPayload.placeId}
                      {isPlaceIdLocked ? ` · ${t("googleReviews.changeInBusiness")}` : ""}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-nina-field">
                    <BrandLogo domain="google.com" alt="Google" className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-[16px] font-bold">{t("googleReviews.emptyStateTitle")}</div>
                    <p className="text-[14px] text-nina-muted">{t("googleReviews.emptyStateMessage")}</p>
                  </div>
                </div>
                {isPlaceIdLocked ? (
                  <div className="mt-4 rounded-[20px] bg-nina-field px-4 py-3 text-[13px] text-nina-muted">
                    <span className="font-bold text-nina-ink">{t("googleReviews.lockedPlaceLabel")}</span>{" "}
                    <span className="break-all">{lockedPlaceId}</span> · {t("googleReviews.changeInBusiness")}
                  </div>
                ) : null}
              </div>
            )}
            {!isPlaceIdLocked ? (
              <div className="mt-5">
                <GooglePlaceSearchInput
                  id="google-place-search"
                  label={t("googleReviews.searchLabel")}
                  placeholder={t("googleReviews.searchPlaceholder")}
                  placeId={placeIdInput}
                  onPlaceIdChange={handlePlaceIdChange}
                />
                {placeIdSaveError ? <div className="mt-2 text-[14px] font-semibold text-nina-bordeaux">{placeIdSaveError}</div> : null}
              </div>
            ) : null}
            {syncError ? (
              <div className="mt-4 rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{syncError}</div>
            ) : null}
          </Card>

          {displayPayload && areReplySettingsLoaded ? (
            <ReviewApprovalCard
              {...reveal()}
              reviews={pendingReviews}
              settings={replySettings}
              businessName={businessName ?? displayPayload.placeName}
              reviewUrl={displayPayload.url}
              onValidated={(reviewId) => setRepliedIds((current) => new Set(current).add(reviewId))}
              publishToGoogle={isGbpLinked}
            />
          ) : null}

          <Card {...reveal()}>
            <CardTitle>{t("googleReviews.inbox.title")}</CardTitle>
            {!displayPayload ? (
              <EmptyState
                icon={<StarIcon className="h-5 w-5" strokeWidth={2.5} />}
                title={t("googleReviews.emptyStateTitle")}
                description={t("googleReviews.inbox.subtitle")}
              />
            ) : displayPayload.reviews.length === 0 ? (
              <EmptyState icon={<StarIcon className="h-5 w-5" strokeWidth={2.5} />} title={t("googleReviews.noReviewsMessage")} />
            ) : (
              <div className="flex flex-col gap-2">
                {displayPayload.reviews.map((review) => (
                  <div key={review.id} className="flex gap-4 rounded-[20px] bg-nina-field p-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-nina-bordeaux text-[15px] font-bold text-nina-card">
                      {(review.author || "?").trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="truncate text-[16px] font-bold">{review.author}</span>
                        <Stars value={review.rating} size={13} />
                        <span className="ml-auto text-[13px] text-nina-muted">{formatReviewDate(review.createdAt)}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed text-nina-ink">{review.comment || "—"}</p>
                      {publishedReplies.get(review.id) ? (
                        <div className="mt-2 rounded-[16px] bg-nina-card px-3 py-2 text-[13px] leading-relaxed text-nina-muted">
                          <span className="font-bold text-nina-ink">Votre réponse : </span>
                          {publishedReplies.get(review.id)}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div {...reveal("lg:col-span-5 self-start flex flex-col gap-4")}>
          <GoogleBusinessConnectCard status={gbpStatus} onStatusChange={setGbpStatus} />
          <AutoReplySettingsCard orgId={orgContext?.orgId ?? null} gameId={orgContext?.gameId ?? null} onSaved={setReplySettings} />
        </div>
      </div>
    </NinaPage>
  );
};
