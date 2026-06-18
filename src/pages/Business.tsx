import React, { useEffect, useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { Building2, Phone, Edit3, Save, X } from 'lucide-react';
import { getSelectedGameId } from "../lib/adminGame";
import { ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";
import { ensureDefaultOrgForUser } from "../lib/org";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { loadGooglePlaceIdForOrg, loadOrgBusinessConfigsForOrg, saveOrgBusinessConfigsForOrg } from "../lib/orgConfigs";
import { GooglePlaceSearchInput } from "../components/GooglePlaceSearchInput";

// #region debug-point A:reporter
const reportBusinessDebug = (hypothesisId: string, msg: string, data: Record<string, unknown>) =>
  fetch("http://127.0.0.1:7777/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "business-save-refresh",
      runId: "pre-fix",
      hypothesisId,
      location: "src/pages/Business.tsx",
      msg: `[DEBUG] ${msg}`,
      data,
      ts: Date.now(),
    }),
  }).catch(() => null);
// #endregion

export default function Business() {
  const { t } = useLanguage();
  const { availableLanguages } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [orgContext, setOrgContext] = useState<{ orgId: string; gameId: string } | null>(null);
  const [businessInfo, setBusinessInfo] = useState({
    name: 'Mon Entreprise',
    category: 'Restaurant',
    phone: '+33 1 23 45 67 89',
    address: '123 Rue de la Paix, 75001 Paris',
    website: 'https://monentreprise.fr',
    email: 'contact@monentreprise.fr',
    description: 'Description de votre entreprise...',
    defaultLanguage: 'fr' as 'en' | 'fr' | 'es',
    googlePlaceId: '',
  });

  const resolveOrgContext = async (): Promise<{ orgId: string; gameId: string } | null> => {
    if (!isSupabaseConfigured || !supabase) return null;

    const selectedGameId = getSelectedGameId(window.localStorage);
    // #region debug-point C:selected-game
    await reportBusinessDebug("C", "resolving business context", { selectedGameId, hasExistingContext: Boolean(orgContext) });
    // #endregion

    let orgId: string | null = null;
    let gameId: string | null = selectedGameId;

    if (selectedGameId) {
      const { data, error } = await supabase.from("games").select("org_id").eq("id", selectedGameId).maybeSingle<{ org_id: string }>();
      // #region debug-point C:org-context
      await reportBusinessDebug("C", "resolved org context for selected game", {
        selectedGameId,
        hasOrgId: Boolean(data?.org_id),
        error: error ? String((error as { message?: unknown }).message ?? "unknown") : null,
      });
      // #endregion
      if (!error && data?.org_id) {
        orgId = data.org_id;
      }
    }

    if (!orgId) {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      // #region debug-point C:auth-fallback
      await reportBusinessDebug("C", "fallback to authenticated user for business context", {
        hasUser: Boolean(authData?.user),
        authError: authError ? String((authError as { message?: unknown }).message ?? "unknown") : null,
      });
      // #endregion
      if (!authData?.user) return null;
      orgId = await ensureDefaultOrgForUser(supabase, authData.user);
    }

    if (!orgId) return null;

    if (!gameId) {
      gameId = await ensureDefaultGameForOrg(supabase, orgId);
      if (gameId) {
        seedGamesStorage(window.localStorage, gameId);
      }
    }

    if (!gameId) return null;
    return { orgId, gameId };
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    (async () => {
      const context = await resolveOrgContext();
      if (!context) return;

      setOrgContext(context);
      const storedOrgConfigs = await loadOrgBusinessConfigsForOrg(supabase, context.orgId);
      // #region debug-point B:loaded-configs
      reportBusinessDebug("B", "loaded business configs", {
        orgId: context.orgId,
        hasConfigs: Boolean(storedOrgConfigs),
        loadedName: storedOrgConfigs?.name ?? null,
        loadedAddress: storedOrgConfigs?.address ?? null,
        loadedPhone: storedOrgConfigs?.phone ?? null,
        loadedDefaultLanguage: storedOrgConfigs?.defaultLanguage ?? null,
        loadedPlaceId: storedOrgConfigs?.placeId ?? null,
      }).catch(() => null);
      // #endregion
      if (storedOrgConfigs) {
        setBusinessInfo((prev) => ({
          ...prev,
          name: storedOrgConfigs.name ?? prev.name,
          address: storedOrgConfigs.address ?? prev.address,
          phone: storedOrgConfigs.phone ?? prev.phone,
          defaultLanguage: (storedOrgConfigs.defaultLanguage ?? prev.defaultLanguage) as "en" | "fr" | "es",
          googlePlaceId: storedOrgConfigs.placeId ?? prev.googlePlaceId,
        }));
        return;
      }
      const legacyPlaceId = await loadGooglePlaceIdForOrg(supabase, context.orgId);
      if (legacyPlaceId) setBusinessInfo((prev) => ({ ...prev, googlePlaceId: legacyPlaceId }));
    })().catch(() => null);
  }, []);

  const handleSave = async () => {
    setSaveError(null);
    setIsSaving(true);
    try {
      const context = orgContext ?? (await resolveOrgContext());
      // #region debug-point A:save-click
      await reportBusinessDebug("A", "save clicked from business page", {
        hasOrgContext: Boolean(context),
        orgId: context?.orgId ?? null,
        gameId: context?.gameId ?? null,
        name: businessInfo.name,
        address: businessInfo.address,
        phone: businessInfo.phone,
        defaultLanguage: businessInfo.defaultLanguage,
        googlePlaceId: businessInfo.googlePlaceId,
      });
      // #endregion
      if (context) {
        setOrgContext(context);
        const ok = await saveOrgBusinessConfigsForOrg(supabase, {
          orgId: context.orgId,
          gameId: context.gameId,
          configs: {
            name: businessInfo.name,
            address: businessInfo.address,
            phone: businessInfo.phone,
            defaultLanguage: businessInfo.defaultLanguage,
            placeId: businessInfo.googlePlaceId,
          },
        });
        // #region debug-point D:save-result
        await reportBusinessDebug("D", "saveOrgBusinessConfigsForOrg result", {
          ok,
          orgId: context.orgId,
          gameId: context.gameId,
        });
        // #endregion
        if (!ok) {
          throw new Error("Impossible de sauvegarder les informations d'entreprise");
        }
      } else {
        throw new Error("Impossible de résoudre le contexte entreprise pour la sauvegarde");
      }
      setIsEditing(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Impossible de sauvegarder");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    // Reset to original values if needed
  };

  return (
    <div className="w-full h-full flex gap-6">
      {/* Main Content */}
      <div className="flex-1 bg-theme-gradient rounded-[25px] shadow-xl p-6">
        {/* Header */}
        <header className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-[#595959] text-[22px] font-montserrat font-medium tracking-[0] leading-[normal] mb-2 transition-all duration-200">
                {t('business.title')}
              </h1>
              <p className="text-[#aeafae] text-[13.5px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                {t('business.subtitle')}
              </p>
            </div>
            <div className="flex items-center justify-end">
              {!isEditing ? (
                <button
                  onClick={() => setIsEditing(true)}
                  className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary font-medium px-6 py-3 rounded-[25px] shadow-sm flex items-center space-x-2"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Modifier</span>
                </button>
              ) : (
                <div className="flex items-center space-x-3">
                  <button
                    onClick={handleSave}
                    disabled={isSaving}
                    className="bg-[#2a2a2a] hover:bg-[#1a1a1a] disabled:opacity-60 disabled:cursor-not-allowed text-theme-primary font-medium px-6 py-3 rounded-[25px] shadow-sm flex items-center space-x-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSaving ? "Sauvegarde…" : "Sauvegarder"}</span>
                  </button>
                  <button
                    onClick={handleCancel}
                    className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary font-medium px-6 py-3 rounded-[25px] shadow-sm flex items-center space-x-2"
                  >
                    <X className="w-4 h-4" />
                    <span>Annuler</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="space-y-6">



          {/* Company Information Block */}
          <div className="bg-white rounded-[15px] border border-[#e0e0e0] h-fit">
            <div className="p-6">
              <h2 className="text-[#595959] text-[18px] [font-family:'Inter',Helvetica] font-semibold mb-6 flex items-center">
                <Building2 className="w-5 h-5 mr-2" />
                Informations de l'Entreprise
              </h2>
              
              <div className="space-y-4">
                {/* Company Name */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    Nom de l'Entreprise
                  </label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={businessInfo.name}
                      onChange={(e) => setBusinessInfo({...businessInfo, name: e.target.value})}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Nom de votre entreprise"
                    />
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg text-[#2d2d2d] text-[14px]">
                      {businessInfo.name}
                    </div>
                  )}
                </div>

                {/* Company Address */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    Adresse de l'Entreprise
                  </label>
                  {isEditing ? (
                    <textarea
                      value={businessInfo.address}
                      onChange={(e) => setBusinessInfo({...businessInfo, address: e.target.value})}
                      rows={2}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] resize-none focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Adresse complète de votre entreprise"
                    />
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg text-[#2d2d2d] text-[14px]">
                      {businessInfo.address}
                    </div>
                  )}
                </div>

                {/* Google Place ID */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    Google Place ID
                  </label>
                  <p className="text-[#9ca3af] text-[10px] mb-3">
                    Optionnel : utilisé pour synchroniser les avis via Google Places.
                  </p>
                  {isEditing ? (
                    <GooglePlaceSearchInput
                      id="business-google-place-search"
                      label="Rechercher un établissement"
                      placeholder="Tapez un nom, une adresse…"
                      placeId={businessInfo.googlePlaceId}
                      onPlaceIdChange={(placeId) => setBusinessInfo((prev) => ({ ...prev, googlePlaceId: placeId }))}
                    />
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg text-[#2d2d2d] text-[14px] break-all">
                      {businessInfo.googlePlaceId ? businessInfo.googlePlaceId : "—"}
                    </div>
                  )}
                </div>
                {/* Phone Number */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    Numéro de Téléphone
                  </label>
                  {isEditing ? (
                    <input
                      type="tel"
                      value={businessInfo.phone}
                      onChange={(e) => setBusinessInfo({...businessInfo, phone: e.target.value})}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="+33 1 23 45 67 89"
                    />
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg text-[#2d2d2d] text-[14px] flex items-center">
                      <Phone className="w-4 h-4 mr-2 text-[#6b7280]" />
                      {businessInfo.phone}
                    </div>
                  )}
                </div>
                {/* Default Language Setting */}
                <div>
                  <label className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-medium block mb-2">
                    {t('business.defaultLanguage')}
                  </label>
                  <p className="text-[#9ca3af] text-[10px] mb-3">
                    {t('business.defaultLanguageDesc')}
                  </p>
                  {isEditing ? (
                    <select
                      value={businessInfo.defaultLanguage}
                      onChange={(e) => setBusinessInfo({...businessInfo, defaultLanguage: e.target.value as 'en' | 'fr' | 'es'})}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                    >
                      {availableLanguages.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.flag} {lang.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="p-3 bg-gray-50 rounded-lg text-[#2d2d2d] text-[14px] flex items-center">
                      <span className="mr-2">
                        {availableLanguages.find(lang => lang.code === businessInfo.defaultLanguage)?.flag}
                      </span>
                      {availableLanguages.find(lang => lang.code === businessInfo.defaultLanguage)?.name}
                    </div>
                  )}
                </div>

                {saveError ? (
                  <div className="rounded-[12px] border border-red-100 bg-red-50 px-4 py-3 text-[12px] text-red-700">
                    {saveError}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
