import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BrandLogo } from "../components/BrandLogo";
import { Button, Card, CardTitle, KpiCard, NinaPage, PageHeader, Tag } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useLanguage } from "../contexts/LanguageContext";
import { CheckIcon, ExternalLinkIcon, PlusIcon } from "lucide-react";
import { getEnabledActions, setEnabledActions as persistEnabledActions, type LoyaltyActionSource } from "../lib/actionsEnabled";
import { loadSelectedGameSnapshot, saveEnabledActions, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import { buildGoogleReviewUrl, loadOrgBusinessConfigsForOrg, type OrgBusinessConfigs } from "../lib/orgConfigs";
import { isDbConfigured, db } from "../lib/dbClient";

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
    const games = JSON.parse(gamesRaw) as Array<{ id?: unknown; config?: { actions?: unknown }; actions?: unknown } | null>;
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
  const { t } = useLanguage();
  const reveal = useStaggeredReveal();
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

  const actionIcons = useMemo(
    () =>
      ({
        google: <BrandLogo domain="google.com" alt="Google" className="h-4 w-4" />,
        instagram: <BrandLogo domain="instagram.com" alt="Instagram" className="h-4 w-4" />,
        tiktok: <BrandLogo domain="tiktok.com" alt="TikTok" className="h-4 w-4" />,
        facebook: <BrandLogo domain="facebook.com" alt="Facebook" className="h-4 w-4" />,
        tripadvisor: <BrandLogo domain="tripadvisor.com" alt="Tripadvisor" className="h-4 w-4" />,
      }) as Record<string, JSX.Element>,
    [],
  );

  const actions = useMemo<ActionCard[]>(
    () => [
      { id: "google", title: "Avis Google", subtitle: "Collectez des avis" },
      { id: "instagram", title: "Instagram", subtitle: "Gagnez des abonnés" },
      { id: "tiktok", title: "TikTok", subtitle: "Gagnez des abonnés" },
      { id: "facebook", title: "Facebook", subtitle: "Gagnez des abonnés" },
      { id: "tripadvisor", title: "Tripadvisor", subtitle: "Collectez des avis" },
    ],
    [],
  );
  const reviewUrl = businessConfigs?.reviewUrl ?? buildGoogleReviewUrl(businessConfigs?.placeId) ?? null;

  useEffect(() => {
    if (!isDbConfigured || !db || typeof window === "undefined") return;
    const client = db;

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

  const activateAction = (actionId: LoyaltyActionSource, isActive: boolean) => {
    if (isActive) {
      navigate("/loyalty/actions");
      return;
    }

    const nextEnabled = [...new Set([...enabledActions, actionId])];
    persistEnabledActions(nextEnabled);
    setEnabledActions(new Set(nextEnabled));
    if (remoteSnapshot && isDbConfigured && db && typeof window !== "undefined") {
      saveEnabledActions(db, window.localStorage, remoteSnapshot, nextEnabled)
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
  };

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Performance"
        title={t('loyaltyPerformance.title')}
        description={t('loyaltyPerformance.description')}
        actions={
          reviewUrl ? (
            <Button variant="secondary" onClick={() => window.open(reviewUrl, "_blank", "noopener,noreferrer")}>
              <ExternalLinkIcon className="h-4 w-4" strokeWidth={2.5} />
              {t('loyaltyPerformance.openReviewUrl')}
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { title: t('loyaltyPerformance.playedGames'), value: kpis.plays },
          { title: t('loyaltyPerformance.newContacts'), value: kpis.contacts },
          { title: t('loyaltyPerformance.gainsDistributed'), value: kpis.gainsDistributed },
          { title: t('loyaltyPerformance.giftsRedeemed'), value: kpis.giftsRedeemed },
        ].map((kpi) => (
          <KpiCard key={kpi.title} {...reveal("min-h-0")} label={kpi.title} value={kpi.value} />
        ))}
      </div>

      <Card {...reveal("mt-4")}>
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="mb-1">{t('loyaltyPerformance.availableActions')}</CardTitle>
            <p className="text-[14px] text-nina-muted">{t('loyaltyPerformance.availableActionsDesc')}</p>
          </div>
          <Button onClick={() => navigate("/loyalty/actions?addAction=1")}>
            <PlusIcon className="h-4 w-4" strokeWidth={2.75} />
            {t('loyaltyPerformance.addAction')}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {actions.map((action) => {
            const actionId = action.id as LoyaltyActionSource;
            const isActive = enabledActions.has(actionId);
            return (
              <div key={action.id} className="flex min-h-[150px] flex-col rounded-[22px] bg-nina-field p-[18px]">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-nina-card">
                    {actionIcons[action.id] ?? <PlusIcon className="h-4 w-4" />}
                  </span>
                  <div className="truncate text-[16px] font-bold">{action.title}</div>
                </div>
                <div className="mt-4 text-[14px] text-nina-muted">{action.subtitle}</div>
                <div className="mt-auto pt-4">
                  {isActive ? (
                    <button type="button" onClick={() => activateAction(actionId, true)} className="rounded-full">
                      <Tag tone="sage" icon={<CheckIcon className="h-3.5 w-3.5" strokeWidth={3} />} className="px-3 py-1.5 text-[13px]">
                        {t('loyaltyPerformance.active')}
                      </Tag>
                    </button>
                  ) : (
                    <Button variant="light" size="sm" className="h-8 px-4" onClick={() => activateAction(actionId, false)}>
                      {t('loyaltyPerformance.activate')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </NinaPage>
  );
};
