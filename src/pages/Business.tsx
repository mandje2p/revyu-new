import { useEffect, useMemo, useState } from "react";
import type React from "react";
import { Edit3, Phone, Save, X } from "lucide-react";

import { BrandLogo } from "../components/BrandLogo";
import { GooglePlaceSearchInput } from "../components/GooglePlaceSearchInput";
import { Button, Card, CardTitle, Field, Input, NinaPage, PageHeader, Select, Tag } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useLanguage } from "../contexts/LanguageContext";
import { getSelectedGameId } from "../lib/adminGame";
import { ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";
import { ensureDefaultOrgForUser } from "../lib/org";
import { buildGoogleReviewUrl, loadGooglePlaceIdForOrg, loadOrgBusinessConfigsForOrg, saveOrgBusinessConfigsForOrgDetailed } from "../lib/orgConfigs";
import { isDbConfigured, db } from "../lib/dbClient";
import { GOOGLE_REVIEW_LINK_PLACEHOLDER, GoogleReviewLinkGuide } from "../components/GoogleReviewLinkGuide";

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
 * @returns {JSX.Element} Page Business premium synchronisée avec la base MySQL.
 * @throws {never} Les erreurs backend sont capturées puis affichées dans l'interface.
 * @example
 * <Business />
 */
export default function Business(): JSX.Element {
  const { t, availableLanguages } = useLanguage();
  const reveal = useStaggeredReveal();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [placeLinked, setPlaceLinked] = useState<string | null>(null);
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
   * @throws {never} Les erreurs la base MySQL sont absorbées par l'appelant qui affiche ensuite un message UI.
   * @example
   * const context = await resolveOrgContext();
   */
  const resolveOrgContext = async (): Promise<{ orgId: string; gameId: string } | null> => {
    if (!isDbConfigured || !db) return null;

    const { data: authData } = await db.auth.getUser();
    if (!authData?.user) return null;

    const orgId = await ensureDefaultOrgForUser(db, authData.user);
    if (!orgId) return null;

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

    if (gameId) {
      seedGamesStorage(window.localStorage, gameId, { orgId, forceSelectedId: true });
    }

    if (!gameId) return null;
    return { orgId, gameId };
  };

  useEffect(() => {
    if (!isDbConfigured || !db) return;

    (async () => {
      const context = await resolveOrgContext();
      if (!context) return;

      setOrgContext(context);
      const storedOrgConfigs = await loadOrgBusinessConfigsForOrg(db, context.orgId);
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

      const legacyPlaceId = await loadGooglePlaceIdForOrg(db, context.orgId);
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
  const handleSave = async (info: BusinessFormState = businessInfo): Promise<boolean> => {
    setSaveError(null);
    setIsSaving(true);

    try {
      if (!db) {
        throw new Error("Base de données indisponible");
      }
      const context = orgContext ?? (await resolveOrgContext());
      if (!context) {
        throw new Error("Impossible de résoudre le contexte entreprise pour la sauvegarde");
      }

      setOrgContext(context);
      const result = await saveOrgBusinessConfigsForOrgDetailed(db, {
        orgId: context.orgId,
        gameId: context.gameId,
        configs: {
          name: info.name,
          address: info.address,
          phone: info.phone,
          defaultLanguage: info.defaultLanguage,
          placeId: info.googlePlaceId,
          reviewUrl: info.reviewUrl,
          instagramUrl: info.instagramUrl,
          facebookUrl: info.facebookUrl,
          tiktokUrl: info.tiktokUrl,
          tripadvisorUrl: info.tripadvisorUrl,
        },
      });

      if (!result.ok) {
        throw new Error(result.error || "Impossible de sauvegarder les informations d'entreprise");
      }

      setIsEditing(false);
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Impossible de sauvegarder");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * Établissement choisi dans la recherche Google (comme à l'onboarding) : Place ID, lien d'avis
   * et adresse sont remplis d'un coup. Hors mode édition, la fiche est enregistrée directement.
   */
  const handlePlaceSelected = async (placeId: string, address?: string | null) => {
    const next: BusinessFormState = {
      ...businessInfo,
      googlePlaceId: placeId,
      reviewUrl: buildGoogleReviewUrl(placeId) ?? businessInfo.reviewUrl,
      address: address?.trim() || businessInfo.address,
    };
    setBusinessInfo(next);
    setPlaceLinked(null);
    if (isEditing) {
      setPlaceLinked("Établissement trouvé : pensez à enregistrer.");
      return;
    }
    if (await handleSave(next)) setPlaceLinked("Établissement relié : lien d'avis Google enregistré.");
  };

  const connectedPlatforms = useMemo(
    () => [businessInfo.instagramUrl, businessInfo.facebookUrl, businessInfo.tiktokUrl, businessInfo.tripadvisorUrl].filter((value) => value.trim()).length,
    [businessInfo.facebookUrl, businessInfo.instagramUrl, businessInfo.tiktokUrl, businessInfo.tripadvisorUrl],
  );
  const socialPlatforms = [
    { key: "instagramUrl", label: "Instagram", domain: "instagram.com", placeholder: "https://instagram.com/votre-compte" },
    { key: "facebookUrl", label: "Facebook", domain: "facebook.com", placeholder: "https://facebook.com/votre-page" },
    { key: "tiktokUrl", label: "TikTok", domain: "tiktok.com", placeholder: "https://tiktok.com/@votre-compte" },
    { key: "tripadvisorUrl", label: "Tripadvisor", domain: "tripadvisor.com", placeholder: "https://tripadvisor.com/..." },
  ] as const;

  const heroActions = !isEditing ? (
    <Button onClick={() => setIsEditing(true)}>
      <Edit3 className="h-4 w-4" strokeWidth={2.5} />
      {t("business.edit")}
    </Button>
  ) : (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setSaveError(null);
          setIsEditing(false);
        }}
      >
        <X className="h-4 w-4" strokeWidth={2.5} />
        {t("business.cancel")}
      </Button>
      <Button onClick={() => void handleSave()} disabled={isSaving}>
        <Save className="h-4 w-4" strokeWidth={2.5} />
        {isSaving ? t("business.saving") : t("business.save")}
      </Button>
    </>
  );

  const readValue = (value: React.ReactNode, mono = false) => (
    <div className={`flex min-h-12 items-center break-all rounded-full bg-nina-field px-5 py-2.5 text-[14px] font-semibold text-nina-ink ${mono ? "font-mono" : ""}`}>
      {value}
    </div>
  );
  const currentLanguage = availableLanguages.find((language) => language.code === businessInfo.defaultLanguage);

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow={t("business.centralizedRecord")}
        title={t("business.myBusiness")}
        description={t("business.description")}
        actions={heroActions}
      />

      {saveError ? (
        <div className="mb-4 rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{saveError}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card {...reveal()}>
          <CardTitle className="mb-1">{t("business.identity")}</CardTitle>
          <p className="mb-5 text-[14px] text-nina-muted">{t("business.identityDesc")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("business.companyName")} htmlFor="business-name" className="sm:col-span-2">
              {isEditing ? (
                <Input
                  id="business-name"
                  value={businessInfo.name}
                  onChange={(event) => setBusinessInfo((prev) => ({ ...prev, name: event.target.value }))}
                  placeholder={t("business.companyNamePlaceholder")}
                />
              ) : (
                readValue(businessInfo.name || "—")
              )}
            </Field>
            <Field label={t("business.address")} htmlFor="business-address" className="sm:col-span-2">
              {isEditing ? (
                <Input
                  id="business-address"
                  value={businessInfo.address}
                  onChange={(event) => setBusinessInfo((prev) => ({ ...prev, address: event.target.value }))}
                  placeholder={t("business.addressPlaceholder")}
                />
              ) : (
                readValue(businessInfo.address || "—")
              )}
            </Field>
            <Field label={t("business.phone")} htmlFor="business-phone">
              {isEditing ? (
                <Input
                  id="business-phone"
                  type="tel"
                  value={businessInfo.phone}
                  onChange={(event) => setBusinessInfo((prev) => ({ ...prev, phone: event.target.value }))}
                  placeholder={t("business.phonePlaceholder")}
                />
              ) : (
                readValue(
                  <span className="inline-flex items-center gap-2">
                    <Phone className="h-4 w-4 text-nina-muted" strokeWidth={2.5} />
                    {businessInfo.phone || "—"}
                  </span>,
                )
              )}
            </Field>
            <Field label={t("business.defaultLanguage")} htmlFor="business-language">
              {isEditing ? (
                <Select
                  id="business-language"
                  value={businessInfo.defaultLanguage}
                  onChange={(event) =>
                    setBusinessInfo((prev) => ({ ...prev, defaultLanguage: event.target.value as BusinessFormState["defaultLanguage"] }))
                  }
                >
                  {availableLanguages.map((language) => (
                    <option key={language.code} value={language.code}>
                      {language.flag} {language.name}
                    </option>
                  ))}
                </Select>
              ) : (
                readValue(`${currentLanguage?.flag ?? ""} ${currentLanguage?.name ?? "—"}`)
              )}
            </Field>
          </div>
        </Card>

        <Card {...reveal()}>
          <div className="mb-1 flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-nina-field">
              <BrandLogo domain="google.com" alt="Google" className="h-4 w-4" />
            </span>
            <h2 className="font-display text-[22px] font-normal leading-tight">{t("business.reputation")}</h2>
          </div>
          <p className="mb-5 text-[14px] text-nina-muted">{t("business.reputationDesc")}</p>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <GooglePlaceSearchInput
                id="business-google-place-search"
                label="Rechercher votre établissement"
                placeholder="Nom de l'établissement ou adresse"
                placeId={businessInfo.googlePlaceId}
                onPlaceIdChange={(placeId, address) => void handlePlaceSelected(placeId, address)}
                disabled={isSaving}
              />
              {placeLinked ? (
                <p role="status" className="pl-5 text-[13px] font-semibold text-nina-sage-ink">
                  {placeLinked}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <div className="text-[13px] font-bold">
                {t("business.googlePlaceId")} <span className="font-semibold text-nina-muted">· {t("business.googlePlaceIdHint")}</span>
              </div>
              {readValue(businessInfo.googlePlaceId || "—", Boolean(businessInfo.googlePlaceId))}
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="business-review-url" className="text-[13px] font-bold">
                {t("business.googleReviewUrl")} <span className="font-semibold text-nina-muted">· {t("business.googleReviewUrlHint")}</span>
              </label>
              {isEditing ? (
                <Input
                  id="business-review-url"
                  type="url"
                  value={businessInfo.reviewUrl}
                  onChange={(event) => setBusinessInfo((prev) => ({ ...prev, reviewUrl: event.target.value }))}
                  placeholder={GOOGLE_REVIEW_LINK_PLACEHOLDER}
                />
              ) : (
                readValue(<span className="truncate">{readLinkState(businessInfo.reviewUrl)}</span>)
              )}
              {isEditing ? <GoogleReviewLinkGuide value={businessInfo.reviewUrl} searchQuery={[businessInfo.name, businessInfo.address].filter(Boolean).join(" ")} /> : null}
            </div>
          </div>
        </Card>
      </div>

      <Card {...reveal("mt-4")}>
        <CardTitle
          className="mb-1"
          aside={
            <Tag tone={connectedPlatforms > 0 ? "sage" : "neutral"} className="px-3 py-1.5 text-[13px]">
              {connectedPlatforms} {t("business.connected")}
              {connectedPlatforms > 1 ? "s" : ""}
            </Tag>
          }
        >
          {t("business.socialPlatforms")}
        </CardTitle>
        <p className="mb-5 text-[14px] text-nina-muted">{t("business.socialPlatformsDesc")}</p>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 2xl:grid-cols-4">
          {socialPlatforms.map((platform) => {
            const value = businessInfo[platform.key];
            const filled = Boolean(value.trim());
            return (
              <div key={platform.key} className="flex min-w-0 items-center gap-3 rounded-[22px] bg-nina-field py-2 pl-2 pr-4">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${filled ? "bg-nina-bordeaux" : "bg-nina-sand"}`}>
                  <BrandLogo domain={platform.domain} alt={platform.label} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <label htmlFor={`business-${platform.key}`} className="block text-[12px] font-bold text-nina-muted">
                    {platform.label}
                  </label>
                  {isEditing ? (
                    <input
                      id={`business-${platform.key}`}
                      type="url"
                      value={value}
                      onChange={(event) =>
                        setBusinessInfo((prev) => ({
                          ...prev,
                          [platform.key]: event.target.value,
                        }))
                      }
                      placeholder={platform.placeholder}
                      className="h-8 w-full rounded-full bg-nina-card px-3 text-[13px] font-semibold text-nina-ink outline-none placeholder:text-nina-muted/70 focus:ring-2 focus:ring-nina-bordeaux"
                    />
                  ) : (
                    <div className={`truncate text-[14px] font-bold ${filled ? "text-nina-ink" : "text-nina-muted"}`} title={filled ? value : undefined}>
                      {filled ? value.trim() : "Non renseigné"}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </NinaPage>
  );
}
