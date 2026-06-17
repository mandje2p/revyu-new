import { useEffect, useState } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { ToggleSwitch } from "../components/ui/toggle-switch";
import { BrandLogo } from "../components/BrandLogo";
import { useTheme } from "../contexts/ThemeContext";
import { useLanguage } from "../contexts/LanguageContext";
import { getSelectedGameId } from "../lib/adminGame";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { loadGooglePlaceIdForOrg, saveGooglePlaceIdForOrg } from "../lib/orgConfigs";
import { GooglePlaceSearchInput } from "../components/GooglePlaceSearchInput";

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

const defaultSettings: AutoReplySettings = {
  enabled: false,
  minRating: 4,
  template:
    "Merci {name} pour votre avis ! Nous sommes ravis que votre expérience ait été positive. À très bientôt.",
};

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

export const GoogleReviews = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const { t } = useLanguage();
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncPayload, setSyncPayload] = useState<PlacesSyncPayload | null>(null);
  const [placeIdInput, setPlaceIdInput] = useState("");
  const [orgContext, setOrgContext] = useState<{ orgId: string; gameId: string } | null>(null);
  const [placeIdSaveError, setPlaceIdSaveError] = useState<string | null>(null);

  const [settings, setSettings] = useState<AutoReplySettings>(defaultSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = parseStoredSettings(localStorage.getItem(STORAGE_KEY));
    if (stored) setSettings(stored);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const selectedGameId = getSelectedGameId(window.localStorage);
    if (!selectedGameId) return;

    (async () => {
      const { data, error } = await supabase.from("games").select("org_id").eq("id", selectedGameId).maybeSingle<{ org_id: string }>();
      if (error || !data?.org_id) return;

      setOrgContext({ orgId: data.org_id, gameId: selectedGameId });
      const storedPlaceId = await loadGooglePlaceIdForOrg(supabase, data.org_id);
      if (storedPlaceId) setPlaceIdInput(storedPlaceId);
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
    let placeIdToUse: string | null = trimmedInput ? trimmedInput : null;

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
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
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
                    <GooglePlaceSearchInput
                      id="google-place-search"
                      label="Rechercher un établissement"
                      placeholder="Tapez un nom, une adresse…"
                      placeId={placeIdInput}
                      onPlaceIdChange={handlePlaceIdChange}
                    />
                    {placeIdSaveError ? <div className="mt-1 text-[11px] text-red-700">{placeIdSaveError}</div> : null}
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
  );
};
