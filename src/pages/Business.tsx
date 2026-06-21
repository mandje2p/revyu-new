import React, { useEffect, useMemo, useState } from "react";
import { Building2, Edit3, Globe2, MapPinned, Phone, Save, ShieldCheck, X } from "lucide-react";

import { GooglePlaceSearchInput } from "../components/GooglePlaceSearchInput";
import { PremiumHero, PremiumPage, PremiumPanel, PremiumStat } from "../components/PremiumPage";
import { useLanguage } from "../contexts/LanguageContext";
import { getSelectedGameId } from "../lib/adminGame";
import { ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";
import { ensureDefaultOrgForUser } from "../lib/org";
import { loadGooglePlaceIdForOrg, loadOrgBusinessConfigsForOrg, saveOrgBusinessConfigsForOrgDetailed } from "../lib/orgConfigs";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

type BusinessFormState = {
  name: string;
  phone: string;
  address: string;
  defaultLanguage: "en" | "fr" | "es";
  googlePlaceId: string;
  reviewUrl: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  tripadvisorUrl: string;
};

const inputClassName =
  "w-full rounded-[18px] border border-[#e6dff2] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] focus:bg-white";

/**
 * Normalise l'affichage d'un lien externe dans la fiche Business.
 *
 * @param {string} value Valeur brute saisie ou chargée depuis la configuration.
 * @returns {string} Le lien trimé ou un tiret cadratin si aucun lien n'est défini.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * readLinkState(" https://google.com "); // "https://google.com"
 */
const readLinkState = (value: string): string => {
  const trimmed = value.trim();
  return trimmed ? trimmed : "—";
};

/**
 * Affiche et édite la fiche Business premium utilisée par l'ensemble du SaaS connecté.
 *
 * @returns {JSX.Element} Page Business premium synchronisée avec Supabase.
 * @throws {never} Les erreurs backend sont capturées puis affichées dans l'interface.
 * @example
 * <Business />
 */
export default function Business(): JSX.Element {
  const { t, availableLanguages } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [orgContext, setOrgContext] = useState<{ orgId: string; gameId: string } | null>(null);
  const [businessInfo, setBusinessInfo] = useState<BusinessFormState>({
    name: "Mon Entreprise",
    phone: "+33 1 23 45 67 89",
    address: "123 Rue de la Paix, 75001 Paris",
    defaultLanguage: "fr",
    googlePlaceId: "",
    reviewUrl: "",
    instagramUrl: "",
    facebookUrl: "",
    tiktokUrl: "",
    tripadvisorUrl: "",
  });

  /**
   * Résout l'organisation et le jeu actif afin de relier la fiche Business au bon périmètre.
   *
   * @returns {Promise<{ orgId: string; gameId: string } | null>} Contexte org/game prêt pour la lecture et la sauvegarde.
   * @throws {never} Les erreurs Supabase sont absorbées par l'appelant qui affiche ensuite un message UI.
   * @example
   * const context = await resolveOrgContext();
   */
  const resolveOrgContext = async (): Promise<{ orgId: string; gameId: string } | null> => {
    if (!isSupabaseConfigured || !supabase) return null;

    const { data: authData } = await supabase.auth.getUser();
    if (!authData?.user) return null;

    const orgId = await ensureDefaultOrgForUser(supabase, authData.user);
    if (!orgId) return null;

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

    if (gameId) {
      seedGamesStorage(window.localStorage, gameId, { orgId, forceSelectedId: true });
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
      if (storedOrgConfigs) {
        setBusinessInfo((prev) => ({
          ...prev,
          name: storedOrgConfigs.name ?? prev.name,
          address: storedOrgConfigs.address ?? prev.address,
          phone: storedOrgConfigs.phone ?? prev.phone,
          defaultLanguage: (storedOrgConfigs.defaultLanguage ?? prev.defaultLanguage) as BusinessFormState["defaultLanguage"],
          googlePlaceId: storedOrgConfigs.placeId ?? prev.googlePlaceId,
          reviewUrl: storedOrgConfigs.reviewUrl ?? prev.reviewUrl,
          instagramUrl: storedOrgConfigs.instagramUrl ?? prev.instagramUrl,
          facebookUrl: storedOrgConfigs.facebookUrl ?? prev.facebookUrl,
          tiktokUrl: storedOrgConfigs.tiktokUrl ?? prev.tiktokUrl,
          tripadvisorUrl: storedOrgConfigs.tripadvisorUrl ?? prev.tripadvisorUrl,
        }));
        return;
      }

      const legacyPlaceId = await loadGooglePlaceIdForOrg(supabase, context.orgId);
      if (legacyPlaceId) {
        setBusinessInfo((prev) => ({ ...prev, googlePlaceId: legacyPlaceId }));
      }
    })().catch(() => null);
  }, []);

  /**
   * Sauvegarde la fiche Business courante dans la configuration détaillée de l'organisation.
   *
   * @returns {Promise<void>} Résout après la tentative de persistance et met à jour l'état d'édition.
   * @throws {never} Les erreurs sont capturées puis affichées dans le bloc d'état de la page.
   * @example
   * await handleSave();
   */
  const handleSave = async () => {
    setSaveError(null);
    setIsSaving(true);

    try {
      const context = orgContext ?? (await resolveOrgContext());
      if (!context) {
        throw new Error("Impossible de résoudre le contexte entreprise pour la sauvegarde");
      }

      setOrgContext(context);
      const result = await saveOrgBusinessConfigsForOrgDetailed(supabase, {
        orgId: context.orgId,
        gameId: context.gameId,
        configs: {
          name: businessInfo.name,
          address: businessInfo.address,
          phone: businessInfo.phone,
          defaultLanguage: businessInfo.defaultLanguage,
          placeId: businessInfo.googlePlaceId,
          reviewUrl: businessInfo.reviewUrl,
          instagramUrl: businessInfo.instagramUrl,
          facebookUrl: businessInfo.facebookUrl,
          tiktokUrl: businessInfo.tiktokUrl,
          tripadvisorUrl: businessInfo.tripadvisorUrl,
        },
      });

      if (!result.ok) {
        throw new Error(result.error || "Impossible de sauvegarder les informations d'entreprise");
      }

      setIsEditing(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Impossible de sauvegarder");
    } finally {
      setIsSaving(false);
    }
  };

  const connectedPlatforms = useMemo(
    () => [businessInfo.instagramUrl, businessInfo.facebookUrl, businessInfo.tiktokUrl, businessInfo.tripadvisorUrl].filter((value) => value.trim()).length,
    [businessInfo.facebookUrl, businessInfo.instagramUrl, businessInfo.tiktokUrl, businessInfo.tripadvisorUrl],
  );
  const completionChecks = useMemo(
    () => [
      Boolean(businessInfo.name.trim()),
      Boolean(businessInfo.address.trim()),
      Boolean(businessInfo.phone.trim()),
      Boolean(businessInfo.googlePlaceId.trim() || businessInfo.reviewUrl.trim()),
      connectedPlatforms > 0,
    ],
    [businessInfo.address, businessInfo.googlePlaceId, businessInfo.name, businessInfo.phone, businessInfo.reviewUrl, connectedPlatforms],
  );
  const completionPercent = Math.round((completionChecks.filter(Boolean).length / completionChecks.length) * 100);
  const profileSections = [
    { label: "Nom affiché", value: businessInfo.name || "—", hint: "Visible dans l'expérience client" },
    { label: "Adresse", value: businessInfo.address || "—", hint: "Utilisée pour l'onboarding et les supports" },
    { label: "Téléphone", value: businessInfo.phone || "—", hint: "Affiché dans les parcours business" },
    {
      label: t("business.defaultLanguage"),
      value: `${availableLanguages.find((language) => language.code === businessInfo.defaultLanguage)?.flag ?? ""} ${availableLanguages.find((language) => language.code === businessInfo.defaultLanguage)?.name ?? businessInfo.defaultLanguage}`.trim(),
      hint: "Langue par défaut des parcours",
    },
  ];
  const socialPlatforms = [
    { key: "instagramUrl", label: "Instagram", placeholder: "https://instagram.com/votre-compte" },
    { key: "facebookUrl", label: "Facebook", placeholder: "https://facebook.com/votre-page" },
    { key: "tiktokUrl", label: "TikTok", placeholder: "https://tiktok.com/@votre-compte" },
    { key: "tripadvisorUrl", label: "Tripadvisor", placeholder: "https://tripadvisor.com/..." },
  ] as const;
  const reuseZones = [
    "Dashboard premium et indicateurs de progression",
    "Actions fidélité préremplies pour Google et les réseaux sociaux",
    "Parcours d'onboarding et QR code client",
  ];

  const heroActions = (
    <>
      {!isEditing ? (
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/12 bg-white/10 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/16"
        >
          <Edit3 className="h-4 w-4" />
          Modifier
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-medium text-[#241b3f] transition hover:bg-[#f6f2ff] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {isSaving ? "Sauvegarde…" : "Sauvegarder"}
          </button>
          <button
            type="button"
            onClick={() => {
              setSaveError(null);
              setIsEditing(false);
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/12 bg-white/10 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/16"
          >
            <X className="h-4 w-4" />
            Annuler
          </button>
        </>
      )}
    </>
  );

  return (
    <PremiumPage>
      <PremiumHero
        eyebrow="Business"
        title="Une fiche entreprise claire, unique et réutilisable"
        description="Centralisez ici les informations métier qui alimentent les avis Google, les actions fidélité et les écrans premium du produit."
        badge={isEditing ? "Mode édition" : completionPercent >= 80 ? "Fiche presque complète" : "Configuration à compléter"}
        actions={heroActions}
        meta={
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/8 px-3 py-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            Une seule source de vérité pour le dashboard, les avis et la fidélité
          </span>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <PremiumStat label="Établissement" value={businessInfo.name || "—"} hint="Nom affiché dans les parcours clients" icon={<Building2 className="h-5 w-5" />} />
          <PremiumStat label="Téléphone" value={businessInfo.phone || "—"} hint="Contact public réutilisé partout" icon={<Phone className="h-5 w-5" />} />
          <PremiumStat label="Avis" value={businessInfo.googlePlaceId || businessInfo.reviewUrl ? "Prêts" : "À connecter"} hint="Google Places ou URL de collecte" icon={<MapPinned className="h-5 w-5" />} />
          <PremiumStat label="Complétude" value={`${completionPercent}%`} hint={`${connectedPlatforms} canal${connectedPlatforms > 1 ? "x" : ""} social${connectedPlatforms > 1 ? "ux" : ""} connecté${connectedPlatforms > 1 ? "s" : ""}`} icon={<Globe2 className="h-5 w-5" />} />
        </div>
      </PremiumHero>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_0.85fr]">
        <div className="space-y-6">
          <PremiumPanel elevated className="p-5 sm:p-6">
            <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[20px] font-semibold text-[#1f1838]">Identité de l'établissement</h2>
                <p className="mt-1 text-sm text-[#6c6485]">Les champs essentiels restent regroupés pour éviter les doublons entre vos modules premium.</p>
              </div>
              <span className="inline-flex rounded-full border border-[#ebe2f8] bg-[#f7f2ff] px-3 py-1 text-[11px] font-medium text-[#5f5678]">
                Fiche centralisée
              </span>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-[#3f3757]">Nom de l'Entreprise</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={businessInfo.name}
                    onChange={(event) => setBusinessInfo((prev) => ({ ...prev, name: event.target.value }))}
                    className={inputClassName}
                    placeholder="Nom de votre entreprise"
                  />
                ) : (
                  <div className="rounded-[18px] border border-[#ece4f8] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838]">{businessInfo.name}</div>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-[#3f3757]">Adresse de l'Entreprise</label>
                {isEditing ? (
                  <textarea
                    value={businessInfo.address}
                    onChange={(event) => setBusinessInfo((prev) => ({ ...prev, address: event.target.value }))}
                    rows={3}
                    className={inputClassName}
                    placeholder="Adresse complète de votre entreprise"
                  />
                ) : (
                  <div className="rounded-[18px] border border-[#ece4f8] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838]">{businessInfo.address}</div>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#3f3757]">Numéro de Téléphone</label>
                {isEditing ? (
                  <input
                    type="tel"
                    value={businessInfo.phone}
                    onChange={(event) => setBusinessInfo((prev) => ({ ...prev, phone: event.target.value }))}
                    className={inputClassName}
                    placeholder="+33 1 23 45 67 89"
                  />
                ) : (
                  <div className="flex items-center gap-2 rounded-[18px] border border-[#ece4f8] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838]">
                    <Phone className="h-4 w-4 text-[#6c6485]" />
                    {businessInfo.phone}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#3f3757]">{t("business.defaultLanguage")}</label>
                <p className="mb-3 text-[11px] leading-5 text-[#847b9d]">{t("business.defaultLanguageDesc")}</p>
                {isEditing ? (
                  <select
                    value={businessInfo.defaultLanguage}
                    onChange={(event) => setBusinessInfo((prev) => ({ ...prev, defaultLanguage: event.target.value as BusinessFormState["defaultLanguage"] }))}
                    className={inputClassName}
                  >
                    {availableLanguages.map((language) => (
                      <option key={language.code} value={language.code}>
                        {language.flag} {language.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="rounded-[18px] border border-[#ece4f8] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838]">
                    {availableLanguages.find((language) => language.code === businessInfo.defaultLanguage)?.flag} {availableLanguages.find((language) => language.code === businessInfo.defaultLanguage)?.name}
                  </div>
                )}
              </div>
            </div>
          </PremiumPanel>

          <PremiumPanel elevated className="p-5 sm:p-6">
            <div className="mb-6">
              <h2 className="text-[20px] font-semibold text-[#1f1838]">Réputation & collecte</h2>
              <p className="mt-1 text-sm text-[#6c6485]">Connectez ici votre établissement Google et l'URL d'avis utilisée dans les parcours d'acquisition.</p>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-[#3f3757]">Google Place ID</label>
                <p className="mb-3 text-[11px] leading-5 text-[#847b9d]">Optionnel : permet de synchroniser automatiquement votre fiche Google Places.</p>
                {isEditing ? (
                  <GooglePlaceSearchInput
                    id="business-google-place-search"
                    label="Rechercher un établissement"
                    placeholder="Tapez un nom, une adresse…"
                    placeId={businessInfo.googlePlaceId}
                    onPlaceIdChange={(placeId) => setBusinessInfo((prev) => ({ ...prev, googlePlaceId: placeId }))}
                  />
                ) : (
                  <div className="rounded-[18px] border border-[#ece4f8] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] break-all">{businessInfo.googlePlaceId || "—"}</div>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#3f3757]">URL d'avis Google</label>
                <p className="mb-3 text-[11px] leading-5 text-[#847b9d]">Réutilisée automatiquement pour guider vos clients vers le dépôt d'avis.</p>
                {isEditing ? (
                  <input
                    type="url"
                    value={businessInfo.reviewUrl}
                    onChange={(event) => setBusinessInfo((prev) => ({ ...prev, reviewUrl: event.target.value }))}
                    className={inputClassName}
                    placeholder="https://search.google.com/local/writereview?placeid=..."
                  />
                ) : (
                  <div className="rounded-[18px] border border-[#ece4f8] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] break-all">{readLinkState(businessInfo.reviewUrl)}</div>
                )}
              </div>
            </div>
          </PremiumPanel>

          <PremiumPanel elevated className="p-5 sm:p-6">
            <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[20px] font-semibold text-[#1f1838]">Réseaux sociaux & plateformes</h2>
                <p className="mt-1 text-sm text-[#6c6485]">Ces liens servent à préremplir vos actions et à homogénéiser la présence de votre établissement.</p>
              </div>
              <span className="inline-flex rounded-full border border-[#ebe2f8] bg-[#f7f2ff] px-3 py-1 text-[11px] font-medium text-[#5f5678]">
                {connectedPlatforms} connecté{connectedPlatforms > 1 ? "s" : ""}
              </span>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {socialPlatforms.map((platform) => (
                <div key={platform.key}>
                  <label className="mb-2 block text-sm font-medium text-[#3f3757]">{platform.label}</label>
                  {isEditing ? (
                    <input
                      type="url"
                      value={businessInfo[platform.key]}
                      onChange={(event) =>
                        setBusinessInfo((prev) => ({
                          ...prev,
                          [platform.key]: event.target.value,
                        }))
                      }
                      className={inputClassName}
                      placeholder={platform.placeholder}
                    />
                  ) : (
                    <div className="rounded-[18px] border border-[#ece4f8] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] break-all">
                      {readLinkState(businessInfo[platform.key])}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </PremiumPanel>
        </div>

        <div className="space-y-6">
          <PremiumPanel elevated className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[20px] font-semibold text-[#1f1838]">Résumé Business</h2>
                <p className="mt-1 text-sm text-[#6c6485]">Une lecture rapide des informations déjà prêtes à diffuser.</p>
              </div>
              <span className="inline-flex rounded-full border border-[#dcd1ef] bg-[#f5efff] px-3 py-1 text-[11px] font-medium text-[#5f5678]">
                {completionPercent}% complété
              </span>
            </div>

            <div className="mt-5 space-y-3">
              {profileSections.map((section) => (
                <div key={section.label} className="rounded-[20px] border border-[#ece4f8] bg-[#fbf9ff] px-4 py-4">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8a7fa5]">{section.label}</div>
                  <div className="mt-2 text-sm font-medium text-[#1f1838]">{section.value}</div>
                  <div className="mt-1 text-[12px] text-[#6c6485]">{section.hint}</div>
                </div>
              ))}
            </div>
          </PremiumPanel>

          <PremiumPanel className="p-5 sm:p-6">
            <h2 className="text-[18px] font-semibold text-[#1f1838]">Diffusion automatique</h2>
            <p className="mt-1 text-sm text-[#6c6485]">Ces données sont immédiatement réutilisées dans les zones clés du produit.</p>
            <div className="mt-5 space-y-3">
              {reuseZones.map((zone) => (
                <div key={zone} className="flex items-start gap-3 rounded-[18px] border border-[#ece4f8] bg-[#faf8ff] px-4 py-3">
                  <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#7c3aed]" />
                  <span className="text-sm text-[#3f3757]">{zone}</span>
                </div>
              ))}
            </div>
          </PremiumPanel>

          <PremiumPanel className="p-5 sm:p-6">
            <h2 className="text-[18px] font-semibold text-[#1f1838]">Statut des connecteurs</h2>
            <div className="mt-5 space-y-3">
              {[
                { label: "Google Place ID", value: businessInfo.googlePlaceId ? "Connecté" : "Non renseigné" },
                { label: "URL d'avis", value: businessInfo.reviewUrl ? "Prête à l'emploi" : "À renseigner" },
                { label: "Réseaux sociaux", value: connectedPlatforms > 0 ? `${connectedPlatforms} canal${connectedPlatforms > 1 ? "x" : ""}` : "Aucun lien" },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-3 rounded-[18px] border border-[#ece4f8] bg-[#fbf9ff] px-4 py-3">
                  <span className="text-sm text-[#3f3757]">{item.label}</span>
                  <span className="text-[12px] font-medium text-[#1f1838]">{item.value}</span>
                </div>
              ))}
            </div>
            {saveError ? <div className="mt-5 rounded-[18px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{saveError}</div> : null}
          </PremiumPanel>
        </div>
      </div>
    </PremiumPage>
  );
}
