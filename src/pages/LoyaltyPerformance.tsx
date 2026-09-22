import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { BrandLogo } from "../components/BrandLogo";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { QuickActionsCarousel } from "../components/QuickActionsCarousel";
import { useTheme } from "../contexts/ThemeContext";
import { useLanguage } from "../contexts/LanguageContext";
import { BadgeCheckIcon, ExternalLinkIcon, PlusIcon } from "lucide-react";
import { getEnabledActions, setEnabledActions as persistEnabledActions, type LoyaltyActionSource } from "../lib/actionsEnabled";
import { loadSelectedGameSnapshot, saveEnabledActions, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { buildGoogleReviewUrl, loadOrgBusinessConfigsForOrg, type OrgBusinessConfigs } from "../lib/orgConfigs";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

const GAMES_STORAGE_KEY = "revyu.games.v1";
const SELECTED_GAME_ID_KEY = "revyu.games.selectedId";

/**
 * Récupère la liste des plateformes déjà configurées dans la page "Actions" pour le jeu sélectionné.
 *
 * Utile pour marquer automatiquement ces plateformes comme actives dans "Performance".
 *
 * @returns Liste de sources d'actions (`google`, `instagram`, etc.).
 */
function readConfiguredActionSourcesFromStorage(): LoyaltyActionSource[] {
  try {
    const selectedIdRaw = window.localStorage.getItem(SELECTED_GAME_ID_KEY);
    const selectedId = selectedIdRaw && selectedIdRaw.trim() ? selectedIdRaw.trim() : null;
    if (!selectedId) return [];
    const gamesRaw = window.localStorage.getItem(GAMES_STORAGE_KEY);
    if (!gamesRaw) return [];
    const games = JSON.parse(gamesRaw) as Array<Record<string, any>>;
    if (!Array.isArray(games)) return [];
    const selected = games.find((g) => g && typeof g === "object" && String(g.id) === selectedId);
    const actions = (selected?.config?.actions ?? selected?.actions ?? []) as Array<{ source?: unknown }>;
    if (!Array.isArray(actions)) return [];
    return actions
      .map((a) => (typeof a?.source === "string" ? (a.source.trim() as LoyaltyActionSource) : null))
      .filter((v): v is LoyaltyActionSource => v === "google" || v === "instagram" || v === "tiktok" || v === "facebook" || v === "tripadvisor");
  } catch {
    return [];
  }
}

type ActionCard = {
  id: string;
  title: string;
  subtitle: string;
};

/**
 * Page "Accueil & performance" du module fidélité : KPIs et activation des actions (Google/Instagram/etc.).
 *
 * @returns {JSX.Element} L'interface de performance et d'activation des plateformes.
 * @throws {Error} Si le composant est rendu en dehors d'un `Router` (hook `useNavigate`).
 * @throws {Error} Si le composant est rendu en dehors d'un `ThemeProvider` (hook `useTheme`).
 * @example
 * <Route path="/loyalty/performance" element={<LoyaltyPerformance />} />
 */
export const LoyaltyPerformance = (): JSX.Element => {
  const navigate = useNavigate();
  const { currentTheme } = useTheme();
  const { t } = useLanguage();
  const [enabledActions, setEnabledActions] = useState<Set<LoyaltyActionSource>>(() => {
    if (typeof window === "undefined") return new Set(getEnabledActions());
    const configured = readConfiguredActionSourcesFromStorage();
    const merged = [...new Set([...getEnabledActions(), ...configured])];
    persistEnabledActions(merged);
    return new Set(merged);
  });
  const [remoteSnapshot, setRemoteSnapshot] = useState<AdminGameSnapshot | null>(null);
  const [businessConfigs, setBusinessConfigs] = useState<OrgBusinessConfigs | null>(null);
  const [kpis, setKpis] = useState(() => ({
    plays: 0,
    contacts: 0,
    gainsDistributed: 0,
    giftsRedeemed: 0,
    follows: 0,
  }));

  const actionIcons = useMemo(() => {
    return {
      google: { bg: "#f1f4ff", color: "#3d5afe", icon: <BrandLogo domain="google.com" alt="Google" className="w-4 h-4" /> },
      instagram: { bg: "#ffe4f1", color: "#be185d", icon: <BrandLogo domain="instagram.com" alt="Instagram" className="w-4 h-4" /> },
      tiktok: { bg: "#e5e7eb", color: "#111827", icon: <BrandLogo domain="tiktok.com" alt="TikTok" className="w-4 h-4" /> },
      facebook: { bg: "#dbeafe", color: "#2563eb", icon: <BrandLogo domain="facebook.com" alt="Facebook" className="w-4 h-4" /> },
      tripadvisor: { bg: "#dcfce7", color: "#16a34a", icon: <BrandLogo domain="tripadvisor.com" alt="Tripadvisor" className="w-4 h-4" /> },
    } as Record<string, { bg: string; color: string; icon: JSX.Element }>;
  }, []);

  const followIcons = useMemo(
    () => [
      { bg: "#ffe4f1", color: "#be185d", icon: <BrandLogo domain="instagram.com" alt="Instagram" className="w-4 h-4" /> },
      { bg: "#dbeafe", color: "#2563eb", icon: <BrandLogo domain="facebook.com" alt="Facebook" className="w-4 h-4" /> },
      { bg: "#e5e7eb", color: "#111827", icon: <BrandLogo domain="tiktok.com" alt="TikTok" className="w-4 h-4" /> },
    ],
    [],
  );


  const actions = useMemo<ActionCard[]>(
    () => [
      { id: "google", title: "Avis Google", subtitle: "Avis collectés" },
      { id: "instagram", title: "Instagram", subtitle: "Gagnez des abonnés" },
      { id: "tiktok", title: "TikTok", subtitle: "Gagnez des abonnés" },
      { id: "facebook", title: "Facebook", subtitle: "Gagnez des abonnés" },
      { id: "tripadvisor", title: "Tripadvisor", subtitle: "Collectez des avis" },
    ],
    [],
  );
  const reviewUrl = businessConfigs?.reviewUrl ?? buildGoogleReviewUrl(businessConfigs?.placeId) ?? null;
  const followersBlocked = useMemo(
    () => enabledActions.has("instagram") || enabledActions.has("facebook") || enabledActions.has("tiktok"),
    [enabledActions],
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || typeof window === "undefined") return;
    const client = supabase;

    let isMounted = true;
    loadSelectedGameSnapshot(client, window.localStorage)
      .then(async (snapshot) => {
        if (!isMounted || !snapshot) return;
        syncSnapshotToLocalStorage(window.localStorage, snapshot);
        setRemoteSnapshot(snapshot);
        const merged = [...new Set([...snapshot.enabledActions, ...snapshot.actions.map((action) => action.source)])];
        persistEnabledActions(merged);
        setEnabledActions(new Set(merged));
        setKpis({
          plays: snapshot.performance.plays,
          contacts: snapshot.performance.contacts,
          gainsDistributed: snapshot.performance.gainsDistributed,
          giftsRedeemed: snapshot.performance.giftsRedeemed,
          follows: snapshot.performance.follows,
        });
        const configs = await loadOrgBusinessConfigsForOrg(client, snapshot.orgId);
        if (!isMounted) return;
        setBusinessConfigs(configs);
      })
      .catch(() => null);

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <PremiumPage>
      <PremiumHero
        title={t('loyaltyPerformance.title')}
        description={t('loyaltyPerformance.description')}
      />

      <div className="rounded-[28px] bg-[#fdf1e5] p-4 sm:p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          {reviewUrl ? (
            <Button
              variant="outline"
              className="rounded-[18px] h-auto px-4 py-2 text-[12px]"
              onClick={() => window.open(reviewUrl, "_blank", "noopener,noreferrer")}
            >
              <ExternalLinkIcon className="w-4 h-4 mr-2" />
              {t('loyaltyPerformance.openReviewUrl')}
            </Button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-9 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { title: t('loyaltyPerformance.playedGames'), value: String(kpis.plays) },
                { title: t('loyaltyPerformance.newContacts'), value: String(kpis.gainsDistributed) },
                { title: t('loyaltyPerformance.gainsDistributed'), value: String(kpis.gainsDistributed) },
                { title: t('loyaltyPerformance.giftsRedeemed'), value: String(kpis.giftsRedeemed) },
              ].map((kpi) => (
                <Card
                  key={kpi.title}
                  className={`${kpi.wide ? "md:col-span-2" : ""}`}
                  style={{ backgroundColor: currentTheme.colors.cardBackground }}
                >
                  <CardContent className="p-5">
                    <div className="text-[12px] text-[#6b7280]">{kpi.title}</div>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <div className="text-[22px] font-semibold text-[#2d2d2d]">{kpi.value}</div>
                      {"showIcons" in kpi && kpi.showIcons && (
                        <div className="flex -space-x-2">
                          {followIcons.map((item, idx) => (
                            <div
                              key={idx}
                              className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center"
                              style={{ backgroundColor: item.bg, color: item.color, zIndex: 10 - idx }}
                            >
                              {item.icon}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-6">
            <Card style={{ backgroundColor: currentTheme.colors.cardBackground }}>
              <CardContent className="p-6">
                <div className="text-[#2d2d2d] text-[14px] font-semibold mb-4">{t('loyalty.quickActions')}</div>
                <QuickActionsCarousel
                  actions={[
                    { label: t('loyalty.autoReviewResponses'), hint: t('loyalty.saveTime'), onClick: () => navigate("/google-reviews") },
                    { label: t('loyalty.generateQRCode'), hint: t('loyalty.displayAtCheckout'), onClick: () => navigate("/loyalty/preview") },
                    { label: t('loyalty.addAction'), hint: t('loyalty.reviewGameSocial'), onClick: () => navigate("/loyalty/actions?addAction=1") },
                    { label: t('loyalty.contactUs'), hint: t('loyalty.weReplyFast'), onClick: () => navigate("/faq") },
                  ]}
                  itemsPerPage={1}
                />
              </CardContent>
            </Card>
          </div>
        </div>

        <Card style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[#2d2d2d] text-[14px] font-semibold">{t('loyaltyPerformance.availableActions')}</div>
                <div className="text-[#6b7280] text-[12px] mt-1">
                  {t('loyaltyPerformance.availableActionsDesc')}
                </div>
              </div>
              <Button
                onClick={() => navigate("/loyalty/actions?addAction=1")}
                className="rounded-[18px] px-4 py-2 h-auto text-[12px]"
              >
                <PlusIcon className="w-4 h-4 mr-2" />
                {t('loyaltyPerformance.addAction')}
              </Button>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              {actions.map((action) => {
                const actionId = action.id as LoyaltyActionSource;
                const isActive = enabledActions.has(actionId);
                const icon = actionIcons[action.id] ?? { bg: "#f3f4f6", color: "#111827", icon: <PlusIcon className="w-4 h-4" /> };
                return (
                  <div
                    key={action.id}
                    className="bg-transparent rounded-[16px] border-2 border-solid border-[#791F1D] p-4 flex flex-col justify-between min-h-[112px]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[14px] font-semibold shrink-0"
                            style={{ backgroundColor: icon.bg, color: icon.color }}
                          >
                            {icon.icon}
                          </div>
                          <div className="text-[12px] font-semibold text-[#2d2d2d] truncate">{action.title}</div>
                        </div>
                        {isActive && <BadgeCheckIcon className="w-4 h-4 text-green-600" />}
                      </div>
                      <div className="text-[14px] text-[#6b7280] mt-1">{action.subtitle}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (isActive) {
                          navigate("/loyalty/actions");
                          return;
                        }

                        const nextEnabled = [...new Set([...enabledActions, actionId])];
                        persistEnabledActions(nextEnabled);
                        setEnabledActions(new Set(nextEnabled));
                        if (remoteSnapshot && isSupabaseConfigured && supabase && typeof window !== "undefined") {
                          saveEnabledActions(supabase, window.localStorage, remoteSnapshot, nextEnabled)
                            .then((snapshot) => {
                              if (!snapshot) return;
                              setRemoteSnapshot(snapshot);
                              const merged = [...new Set([...snapshot.enabledActions, ...snapshot.actions.map((action) => action.source)])];
                              persistEnabledActions(merged);
                              setEnabledActions(new Set(merged));
                              setKpis({
                                plays: snapshot.performance.plays,
                                contacts: snapshot.performance.contacts,
                                gainsDistributed: snapshot.performance.gainsDistributed,
                                giftsRedeemed: snapshot.performance.giftsRedeemed,
                                follows: snapshot.performance.follows,
                              });
                            })
                            .catch(() => null);
                        }
                        navigate(`/loyalty/actions?addAction=1&source=${actionId}`);
                      }}
                      className={`mt-3 text-[14px] font-medium text-left ${isActive ? "text-green-700" : "text-black underline"}`}
                    >
                      {isActive ? t('loyaltyPerformance.active') : t('loyaltyPerformance.activate')}
                    </button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
      </div>
    </PremiumPage>
  );
};
