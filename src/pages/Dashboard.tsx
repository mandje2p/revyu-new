import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import {
  BotIcon,
  CalendarIcon,
  ExternalLinkIcon,
  PlusIcon,
  QrCodeIcon,
  StarIcon,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { useTheme } from "../contexts/ThemeContext";
import { getSelectedGameId, loadSelectedGameSnapshot, syncSnapshotToLocalStorage, type AdminGameSnapshot } from "../lib/adminGame";
import {
  buildGoogleReviewUrl,
  isBusinessInfoConfigured,
  loadOrgBusinessConfigsForOrg,
  type OrgBusinessConfigs,
} from "../lib/orgConfigs";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { useAuth } from "../hooks/useAuth";
import { loadBillingSnapshot, resolveBillingAccessState, type BillingSnapshot } from "../lib/billing";
import { useToast } from "../components/Toast";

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
 * Affiche le cockpit premium du shell connecté avec KPIs, progression et raccourcis métier.
 *
 * @returns {JSX.Element} Vue dashboard enrichie avec données Business, Loyalty et Google Places.
 * @throws {Error} Si le composant est rendu hors `Router` ou `ThemeProvider`.
 * @example
 * <Route path="/dashboard" element={<Dashboard />} />
 */
export const Dashboard = (): JSX.Element => {
  const navigate = useNavigate();
  const { currentTheme } = useTheme();
  const { user, session } = useAuth();
  const { pushToast } = useToast();
  const [interactionTab, setInteractionTab] = useState<"participants" | "reviews">("participants");
  const [snapshot, setSnapshot] = useState<AdminGameSnapshot | null>(null);
  const [billingSnapshot, setBillingSnapshot] = useState<BillingSnapshot | null>(null);
  const [businessConfigs, setBusinessConfigs] = useState<OrgBusinessConfigs | null>(null);
  const [googleSummary, setGoogleSummary] = useState<GooglePlacesSummary | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setGoogleSummary(readGooglePlacesSummary(getSelectedGameId(window.localStorage)));
    }

    if (!isSupabaseConfigured || !supabase || typeof window === "undefined") return;
    const client = supabase;

    let isMounted = true;
    if (user) {
      loadBillingSnapshot(client, user)
        .then((billing) => {
          if (!isMounted) return;
          setBillingSnapshot(billing);
          const access = resolveBillingAccessState(billing);
          if (access.isTrialExpired) {
            pushToast({
              tone: "info",
              message:
                "Votre essai Bronze de 7 jours est terminé. Choisissez un abonnement mensuel ou annuel pour continuer.",
              durationMs: 9000,
            });
          }
        })
        .catch(() => null);
    }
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
  const socialActionsEnabled = useMemo(
    () => (snapshot?.actions ?? []).some((action) => action.source === "instagram" || action.source === "facebook" || action.source === "tiktok"),
    [snapshot],
  );

  const interactionSources = useMemo(() => {
    const sourceMap = new Map<string, { id: string; label: string }>([
      ["google", { id: "google", label: "Avis Google" }],
      ["instagram", { id: "instagram", label: "Instagram" }],
      ["facebook", { id: "facebook", label: "Facebook" }],
      ["tiktok", { id: "tiktok", label: "TikTok" }],
      ["tripadvisor", { id: "tripadvisor", label: "Tripadvisor" }],
    ]);

    const configured = snapshot?.actions ?? [];
    if (configured.length === 0) return [{ id: "google", label: "Avis Google" }];
    return configured.map((action) => sourceMap.get(action.source) ?? { id: action.source, label: action.source });
  }, [snapshot]);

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
      progressDone: progressChecks.filter(Boolean).length,
      progressTotal: progressChecks.length,
    };
  }, [businessConfigs, googleSummary, reviewUrl, snapshot]);

  return (
    <PremiumPage>
      <PremiumHero
        eyebrow="Pilotage premium"
        title="Tableau de bord"
        description="Suivi des interactions, de la réputation Google et de la progression de votre dispositif d'onboarding premium."
        badge={reviewUrl ? "Avis connectés" : "Configuration requise"}
        actions={
          reviewUrl ? (
            <Button
              variant="outline"
              className="rounded-full border-white/15 bg-white/10 px-4 py-2 text-[12px] text-white hover:bg-white/16 hover:text-white"
              onClick={() => window.open(reviewUrl, "_blank", "noopener,noreferrer")}
            >
              <ExternalLinkIcon className="w-4 h-4 mr-2" />
              Ouvrir l’URL d’avis
            </Button>
          ) : (
            <Button
              variant="outline"
              className="rounded-full border-white/15 bg-white/10 px-4 py-2 text-[12px] text-white hover:bg-white/16 hover:text-white"
              onClick={() => navigate("/business")}
            >
              <StarIcon className="w-4 h-4 mr-2" />
              Paramétrer les avis
            </Button>
          )
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Participants", value: kpis.participants, hint: "Contacts captés dans l'écosystème loyalty" },
            { label: "Avis collectés", value: kpis.reviewsCollected, hint: googleSummary?.placeName ?? "Google Places" },
            { label: "Note Google", value: typeof kpis.rating === "number" ? kpis.rating.toFixed(1) : "—", hint: "Moyenne publique détectée" },
            { label: "Progression", value: `${kpis.progressDone}/${kpis.progressTotal}`, hint: "Étapes business, avis, actions et gains" },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-[24px] border border-white/12 bg-white/8 px-5 py-5 shadow-[0_18px_45px_rgba(0,0,0,0.12)] backdrop-blur-sm"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white/60">{item.label}</div>
              <div className="mt-3 text-[30px] font-semibold leading-none text-white">{item.value}</div>
              <div className="mt-2 text-[12px] leading-5 text-white/72">{item.hint}</div>
            </div>
          ))}
        </div>
      </PremiumHero>

    <div className="rounded-[28px] border border-white/70 bg-[#F4F4F4] p-4 sm:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-9 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card
              className="rounded-[22px] border-0 lg:col-span-9"
              style={{ backgroundColor: currentTheme.colors.cardBackground }}
            >
              <CardContent className="p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="text-[#2d2d2d] text-[14px] font-semibold">Interactions clients</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={`text-[12px] px-3 py-2 rounded-[14px] border ${
                        interactionTab === "participants"
                          ? "bg-white border-gray-200 text-[#2d2d2d]"
                          : "bg-transparent border-transparent text-[#6b7280] hover:bg-white/60"
                      }`}
                      onClick={() => setInteractionTab("participants")}
                    >
                      Participants
                    </button>
                    <button
                      type="button"
                      className={`text-[12px] px-3 py-2 rounded-[14px] border ${
                        interactionTab === "reviews"
                          ? "bg-white border-gray-200 text-[#2d2d2d]"
                          : "bg-transparent border-transparent text-[#6b7280] hover:bg-white/60"
                      }`}
                      onClick={() => setInteractionTab("reviews")}
                    >
                      Avis collectés
                    </button>
                  </div>
                </div>

                <div className="mt-4 bg-white rounded-[18px] border border-gray-100 min-h-[260px] flex items-center justify-center">
                  <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-3 p-5">
                    {[
                      { label: interactionTab === "participants" ? "Contacts captés" : "Avis publics", value: interactionTab === "participants" ? snapshot?.performance.contacts ?? 0 : googleSummary?.totalReviewCount ?? 0 },
                      { label: "Parties jouées", value: snapshot?.performance.plays ?? 0 },
                      { label: "Gains distribués", value: snapshot?.performance.gainsDistributed ?? 0 },
                      { label: "Cadeaux récupérés", value: snapshot?.performance.giftsRedeemed ?? 0 },
                    ].map((item) => (
                      <div key={item.label} className="rounded-[16px] border border-gray-100 p-4 text-left">
                        <div className="text-[11px] text-[#6b7280]">{item.label}</div>
                        <div className="mt-2 text-[18px] font-semibold text-[#2d2d2d]">{item.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card
              className="rounded-[22px] border-0 lg:col-span-3"
              style={{ backgroundColor: currentTheme.colors.cardBackground }}
            >
              <CardContent className="p-6">
                <div className="text-[#2d2d2d] text-[14px] font-semibold mb-4">Canaux configurés</div>
                <div className="space-y-3">
                  {interactionSources.map((source) => (
                    <div key={source.id} className="flex items-center justify-between gap-3">
                      <div className="text-[12px] text-[#2d2d2d]">{source.label}</div>
                      <span className="text-[10px] font-medium px-2 py-1 rounded-full border bg-green-100 text-green-700 border-green-100">
                        Actif
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-6">
          <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
            <CardContent className="p-6">
              <div className="text-[#2d2d2d] text-[14px] font-semibold mb-4">Actions rapides</div>
              <div className="space-y-2">
                {[
                  {
                    label: "Activer les réponses auto aux avis",
                    hint: "Gagnez du temps",
                    icon: <BotIcon className="w-4 h-4" />,
                    onClick: () => navigate("/google-reviews"),
                  },
                  {
                    label: "Générer mon QR code",
                    hint: "À afficher en caisse",
                    icon: <QrCodeIcon className="w-4 h-4" />,
                    onClick: () => navigate("/loyalty/preview"),
                  },
                  {
                    label: "Ajouter une action",
                    hint: "Avis, jeu, réseau social...",
                    icon: <PlusIcon className="w-4 h-4" />,
                    onClick: () => navigate("/loyalty/actions?addAction=1"),
                  },
                ].map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    onClick={action.onClick}
                    className="w-full flex items-start gap-3 rounded-[16px] px-3 py-3 bg-white border border-gray-100 hover:bg-gray-50 transition-colors text-left"
                  >
                    <div className="mt-0.5 text-[#2d2d2d]">{action.icon}</div>
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[#2d2d2d]">{action.label}</div>
                      <div className="text-[10px] text-[#6b7280] mt-0.5">{action.hint}</div>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
            <CardContent className="p-6">
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-8 h-8 rounded-full bg-white border border-gray-100 flex items-center justify-center">
                    <BrandLogo domain="google.com" alt="Google" className="w-4 h-4" />
                  </span>
                  <div className="text-[#2d2d2d] text-[14px] font-semibold">Blocages de mesure</div>
                </div>
                <p className="text-[12px] text-[#6b7280]">
                  {socialActionsEnabled
                    ? "Le suivi des followers/abonnés reste bloqué tant qu’aucune API Meta ou TikTok n’est connectée. Les compteurs restent donc informatifs uniquement."
                    : "Aucun blocage actif sur les followers : ajoutez d’abord une action sociale si vous souhaitez suivre ce besoin."}
                </p>
                <div className="mt-4 flex items-center gap-2 text-[11px] text-[#9ca3af]">
                  <CalendarIcon className="w-4 h-4" />
                  <span>Période : session courante</span>
                </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
    </PremiumPage>
  );
};
