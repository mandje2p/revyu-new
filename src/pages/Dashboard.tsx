import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, LogOut, ChevronDown, X } from "lucide-react";
import { Button } from "../components/ui/button";
import {
  BotIcon,
  CalendarIcon,
  ExternalLinkIcon,
  PlusIcon,
  QrCodeIcon,
  StarIcon,
  HomeIcon,
  SettingsIcon,
  HelpCircleIcon,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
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

export const Dashboard = (): JSX.Element => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { pushToast } = useToast();
  const { currentTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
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

  const handleLogout = async () => {
    await logout();
    navigate("/auth/login");
  };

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
    <div className="flex h-screen" style={{ backgroundColor: currentTheme.colors.background }}>
      {/* Sidebar */}
      <aside className={`${
        sidebarOpen ? "w-64" : "w-0 md:w-64"
      } text-white transition-all duration-300 fixed md:static h-full flex flex-col z-40 overflow-hidden`}
      style={{ backgroundColor: currentTheme.colors.sidebar }}>
        {/* Logo */}
        <div className="p-6 flex items-center justify-between border-b" style={{ borderColor: `${currentTheme.colors.sidebarHover}40` }}>
          <h1 className="text-2xl font-bold">REVYU</h1>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden text-white/70 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-6 space-y-4">
          <a
            href="/dashboard"
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-white font-medium"
            style={{ backgroundColor: `${currentTheme.colors.headerBackground}40` }}
          >
            <HomeIcon className="w-5 h-5" />
            Tableau de bord
          </a>
          <a
            href="/settings"
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-white/80 hover:bg-white/10 transition-colors"
          >
            <SettingsIcon className="w-5 h-5" />
            Paramètres
          </a>
          <a
            href="/faq"
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-white/80 hover:bg-white/10 transition-colors"
          >
            <HelpCircleIcon className="w-5 h-5" />
            Aide
          </a>
        </nav>

        {/* User Section */}
        <div className="p-6 border-t space-y-4" style={{ borderColor: `${currentTheme.colors.sidebarHover}40` }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold">
              {user?.email?.charAt(0).toUpperCase() ?? "U"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{user?.email ?? "utilisateur"}</div>
              <div className="text-xs text-white/70">Premium</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-4 py-2 rounded-lg text-white/80 hover:bg-white/10 transition-colors text-sm"
          >
            <LogOut className="w-4 h-4" />
            Se déconnecter
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {/* Header */}
        <div className="text-white px-4 sm:px-8 py-6 flex items-center justify-between" style={{ backgroundColor: currentTheme.colors.sidebar }}>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-white/70">Pilotage premium</div>
            <h1 className="text-2xl sm:text-3xl font-bold mt-2">Tableau de bord</h1>
          </div>
          <div className="flex items-center gap-4">
            {reviewUrl && (
              <Button
                className="hidden sm:flex rounded-full px-6 py-2 text-sm font-medium transition-colors"
                style={{
                  backgroundColor: 'white',
                  color: currentTheme.colors.sidebar,
                }}
                onClick={() => window.open(reviewUrl, "_blank", "noopener,noreferrer")}
              >
                <ExternalLinkIcon className="w-4 h-4 mr-2" />
                Ouvrir l'URL d'avis
              </Button>
            )}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="md:hidden text-white/70 hover:text-white"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-8 space-y-6 max-w-7xl mx-auto">
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Participants", value: kpis.participants, hint: "Contacts captés dans l'écosystème loyalty" },
              { label: "Avis collectés", value: kpis.reviewsCollected, hint: googleSummary?.placeName ?? "Google Places" },
              { label: "Note Google", value: typeof kpis.rating === "number" ? kpis.rating.toFixed(1) : "—", hint: "Moyenne publique détectée" },
              { label: "Progression", value: `${kpis.progressDone}/${kpis.progressTotal}`, hint: "Étapes business, avis, actions et gains" },
            ].map((item) => (
              <div key={item.label} className="bg-white rounded-2xl p-6 border-2 hover:shadow-lg transition-shadow"
                style={{
                  borderColor: currentTheme.colors.primary,
                }}>
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: currentTheme.colors.primary }}>{item.label}</div>
                <div className="mt-3 text-3xl font-bold text-gray-900">{item.value}</div>
                <div className="mt-2 text-xs text-gray-600">{item.hint}</div>
              </div>
            ))}
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Interactions */}
              <div className="bg-white rounded-2xl p-6 border border-gray-200">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <h2 className="text-lg font-semibold text-gray-900">Interactions clients</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={`text-xs px-4 py-2 rounded-lg font-medium transition-colors ${
                        interactionTab === "participants"
                          ? "text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                      style={interactionTab === "participants" ? { backgroundColor: currentTheme.colors.primary } : {}}
                      onClick={() => setInteractionTab("participants")}
                    >
                      Participants
                    </button>
                    <button
                      type="button"
                      className={`text-xs px-4 py-2 rounded-lg font-medium transition-colors ${
                        interactionTab === "reviews"
                          ? "text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                      style={interactionTab === "reviews" ? { backgroundColor: currentTheme.colors.primary } : {}}
                      onClick={() => setInteractionTab("reviews")}
                    >
                      Avis collectés
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: interactionTab === "participants" ? "Contacts captés" : "Avis publics", value: interactionTab === "participants" ? snapshot?.performance.contacts ?? 0 : googleSummary?.totalReviewCount ?? 0 },
                    { label: "Parties jouées", value: snapshot?.performance.plays ?? 0 },
                    { label: "Gains distribués", value: snapshot?.performance.gainsDistributed ?? 0 },
                    { label: "Cadeaux récupérés", value: snapshot?.performance.giftsRedeemed ?? 0 },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg p-4 border border-gray-200" style={{ backgroundColor: currentTheme.colors.primaryLight }}>
                      <div className="text-xs text-gray-600 uppercase tracking-wide">{item.label}</div>
                      <div className="mt-2 text-2xl font-bold" style={{ color: currentTheme.colors.primary }}>{item.value}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Canaux */}
              <div className="bg-white rounded-2xl p-6 border border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Canaux configurés</h2>
                <div className="space-y-3">
                  {interactionSources.map((source) => (
                    <div key={source.id} className="flex items-center justify-between gap-3 p-3 bg-gray-50 rounded-lg">
                      <div className="text-sm text-gray-900 font-medium">{source.label}</div>
                      <span className="text-xs font-semibold px-3 py-1 rounded-full border border-green-200 bg-green-50 text-green-700">
                        Actif
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Actions rapides */}
              <div className="bg-white rounded-2xl p-6 border border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Actions rapides</h2>
                <div className="space-y-3">
                  {[
                    {
                      label: "Activer les réponses auto aux avis",
                      hint: "Gagnez du temps",
                      icon: <BotIcon className="w-5 h-5" />,
                      onClick: () => navigate("/google-reviews"),
                    },
                    {
                      label: "Générer mon QR code",
                      hint: "À afficher en caisse",
                      icon: <QrCodeIcon className="w-5 h-5" />,
                      onClick: () => navigate("/loyalty/preview"),
                    },
                    {
                      label: "Ajouter une action",
                      hint: "Avis, jeu, réseau social...",
                      icon: <PlusIcon className="w-5 h-5" />,
                      onClick: () => navigate("/loyalty/actions?addAction=1"),
                    },
                  ].map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      onClick={action.onClick}
                      className="w-full flex items-start gap-3 rounded-lg px-4 py-3 border border-gray-200 hover:border-[#8B3A3A] transition-colors text-left"
                      style={{ backgroundColor: currentTheme.colors.primaryLight }}
                    >
                      <div className="mt-0.5 flex-shrink-0" style={{ color: currentTheme.colors.primary }}>{action.icon}</div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-gray-900">{action.label}</div>
                        <div className="text-xs text-gray-600 mt-0.5">{action.hint}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Blocages */}
              <div className="bg-white rounded-2xl p-6 border border-gray-200">
                <div className="flex items-center gap-2 mb-4">
                  <span className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center flex-shrink-0" style={{ backgroundColor: currentTheme.colors.primaryLight }}>
                    <BrandLogo domain="google.com" alt="Google" className="w-4 h-4" />
                  </span>
                  <h2 className="text-lg font-semibold text-gray-900">Blocages de mesure</h2>
                </div>
                <p className="text-xs text-gray-600 leading-relaxed mb-4">
                  {socialActionsEnabled
                    ? "Le suivi des followers/abonnés reste bloqué tant qu'aucune API Meta ou TikTok n'est connectée."
                    : "Aucun blocage actif sur les followers."}
                </p>
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <CalendarIcon className="w-4 h-4" />
                  <span>Période : session courante</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Sidebar Overlay (Mobile) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 md:hidden z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
};
