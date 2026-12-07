import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircleIcon, ChevronRightIcon, ExternalLinkIcon, PlusIcon, QrCodeIcon, StarIcon, XIcon } from "lucide-react";
import { Button, Card, CardTitle, KpiCard, ListRow, NinaPage, PageHeader, ProgressBar, Stars } from "../components/nina";
import { NinaSpaceArrival, NinaSpaceSwitch } from "../components/Layout/NinaSpaceSwitch";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../components/Toast";
import { useLanguage } from "../contexts/LanguageContext";
import { getSelectedGameId, loadSelectedGameSnapshot, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import {
  buildGoogleReviewUrl,
  isBusinessInfoConfigured,
  loadOrgBusinessConfigsForOrg,
  type OrgBusinessConfigs,
} from "../lib/orgConfigs";
import { isDbConfigured, db } from "../lib/dbClient";

const GOOGLE_PLACES_SYNC_STORAGE_KEY = "revyu:googlePlacesSync.v1";
const DEFAULT_GOOGLE_PLACES_SCOPE = "default";

type GooglePlacesSummary = {
  averageRating: number | null;
  totalReviewCount: number | null;
  url: string | null;
  placeName: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * Lit le dernier cache Google Places du jeu sélectionné pour alimenter le dashboard.
 *
 * @param {string | null | undefined} gameId Jeu sélectionné courant.
 * @returns {GooglePlacesSummary | null} Résumé Google local, ou `null` si absent/invalide.
 * @example
 * const summary = readGooglePlacesSummary("game-1");
 */
function readGooglePlacesSummary(gameId?: string | null): GooglePlacesSummary | null {
  try {
    const raw = window.localStorage.getItem(GOOGLE_PLACES_SYNC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return null;
    const scope = safeTrim(gameId) ?? DEFAULT_GOOGLE_PLACES_SCOPE;
    const entry = parsed[scope] ?? parsed[DEFAULT_GOOGLE_PLACES_SCOPE];
    if (!isRecord(entry) || !isRecord(entry.syncPayload)) return null;
    const payload = entry.syncPayload;

    return {
      averageRating: typeof payload.averageRating === "number" ? payload.averageRating : null,
      totalReviewCount: typeof payload.totalReviewCount === "number" ? payload.totalReviewCount : null,
      url: safeTrim(payload.url),
      placeName: safeTrim(payload.placeName),
    };
  } catch {
    return null;
  }
}

/**
 * Tableau de bord de l'espace établissement : KPIs, parcours client et actions rapides.
 *
 * @returns {JSX.Element} Vue dashboard enrichie avec données Business, Loyalty et Google Places.
 * @throws {Error} Si le composant est rendu hors `Router`.
 * @example
 * <Route path="/dashboard" element={<Dashboard />} />
 */
export const Dashboard = (): JSX.Element => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { user, session } = useAuth();
  const { pushToast } = useToast();
  const reveal = useStaggeredReveal();
  const [snapshot, setSnapshot] = useState<AdminGameSnapshot | null>(null);
  const [businessConfigs, setBusinessConfigs] = useState<OrgBusinessConfigs | null>(null);
  const [googleSummary, setGoogleSummary] = useState<GooglePlacesSummary | null>(null);
  const [showEmailBanner, setShowEmailBanner] = useState(true);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setGoogleSummary(readGooglePlacesSummary(getSelectedGameId(window.localStorage)));
    }

    if (!isDbConfigured || !db || typeof window === "undefined") return;
    const client = db;

    let isMounted = true;
    loadSelectedGameSnapshot(client, window.localStorage)
      .then(async (nextSnapshot) => {
        if (!isMounted || !nextSnapshot) return;
        syncSnapshotToLocalStorage(window.localStorage, nextSnapshot);
        setSnapshot(nextSnapshot);
        setGoogleSummary(readGooglePlacesSummary(nextSnapshot.gameId));
        const configs = await loadOrgBusinessConfigsForOrg(client, nextSnapshot.orgId);
        if (!isMounted) return;
        setBusinessConfigs(configs);
      })
      .catch(() => null);

    return () => {
      isMounted = false;
    };
  }, []);

  const reviewUrl = businessConfigs?.reviewUrl ?? googleSummary?.url ?? buildGoogleReviewUrl(businessConfigs?.placeId) ?? null;
  const placeName = businessConfigs?.name ?? googleSummary?.placeName ?? null;

  const kpis = useMemo(() => {
    const progressChecks = [
      isBusinessInfoConfigured(businessConfigs),
      Boolean(reviewUrl),
      (snapshot?.actions.length ?? 0) > 0,
      (snapshot?.prizes.length ?? 0) > 0,
      Boolean(businessConfigs?.placeId || googleSummary?.averageRating || googleSummary?.totalReviewCount),
    ];

    return {
      participants: snapshot?.performance.contacts ?? 0,
      reviewsCollected: googleSummary?.totalReviewCount ?? 0,
      rating: googleSummary?.averageRating ?? null,
      progressChecks,
      progressDone: progressChecks.filter(Boolean).length,
      progressTotal: progressChecks.length,
    };
  }, [businessConfigs, googleSummary, reviewUrl, snapshot]);

  const journey = [
    { label: "Contacts captés", value: snapshot?.performance.contacts ?? 0 },
    { label: "Parties jouées", value: snapshot?.performance.plays ?? 0 },
    { label: "Gains distribués", value: snapshot?.performance.gainsDistributed ?? 0 },
    { label: "Cadeaux récupérés", value: snapshot?.performance.giftsRedeemed ?? 0 },
  ];
  const journeyMax = Math.max(1, ...journey.map((item) => item.value));

  const quickActions = [
    { icon: StarIcon, label: t('loyalty.autoReviewResponses'), hint: t('loyalty.saveTime'), onClick: () => navigate("/google-reviews") },
    { icon: PlusIcon, label: t('loyalty.addAction'), hint: t('loyalty.reviewGameSocial'), onClick: () => navigate("/loyalty/actions?addAction=1") },
    { icon: QrCodeIcon, label: t('loyalty.generateQRCode'), hint: t('loyalty.displayAtCheckout'), onClick: () => navigate("/loyalty/preview") },
  ];

  return (
    <NinaPage>
      {showEmailBanner && !user?.emailVerified && (
        <div className="mb-4 flex items-center gap-3 rounded-[20px] bg-nina-gold/20 px-4 py-3">
          <AlertCircleIcon className="h-5 w-5 shrink-0 text-nina-bordeaux" strokeWidth={2.5} />
          <div className="flex-1">
            <p className="text-[14px] font-bold text-nina-bordeaux">Confirmez votre adresse e-mail</p>
            <p className="text-[13px] text-nina-bordeaux/80">
              Veuillez consulter votre boîte mail et cliquer sur le lien de confirmation.
            </p>
          </div>
          <button
            onClick={async () => {
              setIsSendingEmail(true);
              try {
                const response = await fetch("/api/auth/send-verification-email", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${session?.access_token}`,
                  },
                  body: JSON.stringify({}),
                });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                pushToast({
                  tone: "success",
                  message: "Email de confirmation renvoyé. Veuillez vérifier votre boîte mail.",
                });
              } catch (error) {
                console.error("Erreur lors du renvoi du mail:", error);
                pushToast({
                  tone: "error",
                  message: "Impossible d'envoyer le mail pour le moment.",
                });
              } finally {
                setIsSendingEmail(false);
              }
            }}
            disabled={isSendingEmail}
            className="shrink-0 whitespace-nowrap rounded-[12px] bg-nina-bordeaux px-3 py-1.5 text-[13px] font-semibold text-nina-card hover:bg-nina-bordeaux-ink disabled:opacity-50"
          >
            {isSendingEmail ? "Envoi…" : "Renvoyer"}
          </button>
          <button onClick={() => setShowEmailBanner(false)} className="shrink-0 text-nina-bordeaux hover:text-nina-bordeaux-ink">
            <XIcon className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </div>
      )}
      {/* Passer à Nina Fidélité (remplace l'onglet « Fidélité » du menu). */}
      <NinaSpaceArrival />
      <div className="mb-4 flex justify-center lg:justify-start">
        <NinaSpaceSwitch />
      </div>
      <PageHeader
        {...reveal()}
        eyebrow={placeName ?? undefined}
        title="Tableau de bord"
        description="Suivi des interactions, de votre réputation Google et de la progression de votre dispositif."
        actions={
          reviewUrl ? (
            <Button variant="secondary" onClick={() => window.open(reviewUrl, "_blank", "noopener,noreferrer")}>
              <ExternalLinkIcon className="h-4 w-4" strokeWidth={2.5} />
              Ouvrir l'URL d'avis
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => navigate("/business")}>
              <StarIcon className="h-4 w-4" strokeWidth={2.5} />
              Paramétrer les avis
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard {...reveal()} tone="bordeaux" label="Participants" value={kpis.participants} hint="Contacts captés dans l'écosystème" />
        <KpiCard
          {...reveal()}
          label="Avis collectés"
          value={kpis.reviewsCollected}
          hint={placeName ? `Sur la fiche Google ${placeName}` : "Sur votre fiche Google"}
        />
        <KpiCard
          {...reveal()}
          label="Note Google"
          value={
            <>
              {typeof kpis.rating === "number" ? kpis.rating.toFixed(1) : "—"}
              {typeof kpis.rating === "number" ? <Stars value={kpis.rating} size={16} /> : null}
            </>
          }
          hint="Moyenne publique détectée"
        />
        <KpiCard
          {...reveal()}
          label="Progression"
          value={`${kpis.progressDone}/${kpis.progressTotal}`}
          extra={
            <div className="mt-3 flex gap-1.5" aria-hidden="true">
              {kpis.progressChecks.map((done, index) => (
                <span key={index} className={`h-1.5 flex-1 rounded-full ${done ? "bg-nina-sage" : "bg-nina-track"}`} />
              ))}
            </div>
          }
          hint="Business, avis, actions, gains et jeu"
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card {...reveal("lg:col-span-7")}>
          <CardTitle aside={<span className="text-[13px] font-semibold text-nina-muted">Depuis le lancement</span>}>
            Parcours client
          </CardTitle>
          <div className="flex flex-col gap-5">
            {journey.map((item) => (
              <div key={item.label} className="grid grid-cols-[140px_1fr_40px] items-center gap-4 sm:grid-cols-[170px_1fr_48px]">
                <div className="text-[15px] font-bold">{item.label}</div>
                <ProgressBar value={item.value / journeyMax} />
                <div className="text-right font-display text-[20px]">{item.value}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card {...reveal("lg:col-span-5")}>
          <CardTitle>{t('loyalty.quickActions')}</CardTitle>
          <div className="flex flex-col gap-2">
            {quickActions.map((action) => (
              <ListRow
                key={action.label}
                onClick={action.onClick}
                leading={
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-nina-bordeaux text-nina-card">
                    <action.icon className="h-[18px] w-[18px]" strokeWidth={2.5} />
                  </span>
                }
                title={action.label}
                subtitle={action.hint}
                trailing={<ChevronRightIcon className="h-5 w-5 text-nina-bordeaux" strokeWidth={2.75} />}
              />
            ))}
          </div>
        </Card>
      </div>
    </NinaPage>
  );
};
