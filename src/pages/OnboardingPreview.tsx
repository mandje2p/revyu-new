import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  Globe,
  Plus,
  Share2,
  Sparkles,
  Store,
  Trash2,
  Trophy,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Types — alignés sur OnboardingDraft du projet (lib/onboarding.ts)
// ---------------------------------------------------------------------------
type Language = "fr" | "en" | "es";

type PlanCode = "trial" | "monthly_intro" | "yearly";

interface BusinessData {
  name: string;
  address: string;
  phone: string;
  defaultLanguage: Language;
}

interface GoogleData {
  placeId: string;
  reviewUrl: string;
}

interface SocialData {
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  tripadvisorUrl: string;
}

interface Prize {
  id: string;
  name: string;
  probability: number;
  stockInitial: string;
  stockUnlimited: boolean;
}

interface WheelData {
  gameName: string;
  lossProbabilityPct: number;
  prizes: Prize[];
}

interface BillingPlan {
  code: PlanCode;
  tier: string;
  label: string;
  priceLabel: string;
  badge: string;
  description: string;
  noCard: boolean;
  accent: { surface: string; border: string; badge: string; text: string };
}

const PLANS: BillingPlan[] = [
  {
    code: "trial",
    tier: "Bronze",
    label: "7 jours d'essai offerts",
    priceLabel: "0 €",
    badge: "Sans CB",
    description: "7 jours d'essai, aucune carte bancaire requise. Passez à Silver ou Gold à tout moment.",
    noCard: true,
    accent: { surface: "bg-[#F5EFE7]", border: "border-[#8B4545]/20", badge: "bg-[#8B4545]/10 text-[#8B4545]", text: "text-[#8B4545]" },
  },
  {
    code: "monthly_intro",
    tier: "Silver",
    label: "Mensuel",
    priceLabel: "49 €/mois",
    badge: "Souple",
    description: "Cadence mensuelle souple avec remise de lancement.",
    noCard: false,
    accent: { surface: "bg-[#F5F7FB]", border: "border-[#3F5876]/20", badge: "bg-[#3F5876]/10 text-[#3F5876]", text: "text-[#3F5876]" },
  },
  {
    code: "yearly",
    tier: "Or",
    label: "Annuel",
    priceLabel: "490 €/an",
    badge: "Long terme",
    description: "Vision long terme pour stabiliser votre budget premium.",
    noCard: false,
    accent: { surface: "bg-[#FFF9E8]", border: "border-[#9A6C14]/20", badge: "bg-[#9A6C14]/10 text-[#9A6C14]", text: "text-[#9A6C14]" },
  },
];

const STEPS = [
  { id: "business", title: "Établissement", icon: Building2 },
  { id: "google", title: "Google", icon: Globe },
  { id: "social", title: "Réseaux Sociaux", icon: Share2 },
  { id: "wheel", title: "Roue & Gains", icon: Trophy },
  { id: "plans", title: "Plans", icon: Sparkles },
  { id: "summary", title: "Récap", icon: Check },
] as const;

const LANGUAGES: { value: Language; label: string }[] = [
  { value: "fr", label: "Français" },
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
];

const SOCIAL_KEYS: { key: keyof Omit<SocialData, never>; label: string; placeholder: string }[] = [
  { key: "instagramUrl", label: "Instagram", placeholder: "https://instagram.com/votre-marque" },
  { key: "facebookUrl", label: "Facebook", placeholder: "https://facebook.com/votre-page" },
  { key: "tiktokUrl", label: "TikTok", placeholder: "https://tiktok.com/@votrecompte" },
  { key: "tripadvisorUrl", label: "Tripadvisor", placeholder: "https://tripadvisor.com/..." },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const formatProbability = (value: number): string => `${Math.round(value)}%`;

const makeId = (): string => Math.random().toString(36).slice(2, 10);

const blankBusiness = (): BusinessData => ({ name: "", address: "", phone: "", defaultLanguage: "fr" });
const blankGoogle = (): GoogleData => ({ placeId: "", reviewUrl: "" });
const blankSocial = (): SocialData => ({ instagramUrl: "", facebookUrl: "", tiktokUrl: "", tripadvisorUrl: "" });
const blankWheel = (): WheelData => ({
  gameName: "",
  lossProbabilityPct: 30,
  prizes: [
    { id: makeId(), name: "Café offert", probability: 30, stockInitial: "100", stockUnlimited: false },
    { id: makeId(), name: "Réduction 10%", probability: 20, stockInitial: "50", stockUnlimited: false },
  ],
});

const configuredSocialChannelsLabel = (social: SocialData): string => {
  const labels: string[] = [];
  if (social.instagramUrl) labels.push("Instagram");
  if (social.facebookUrl) labels.push("Facebook");
  if (social.tiktokUrl) labels.push("TikTok");
  if (social.tripadvisorUrl) labels.push("Tripadvisor");
  return labels.join(" · ") || "Aucun canal complémentaire";
};

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
/**
 * Aperçu d'onboarding Nina — UI refaite en flat bordeaux autour des MÊMES
 * 6 étapes et champs que l'Onboarding existant :
 *   1. Établissement (nom, adresse, téléphone, langue)
 *   2. Google (place ID, URL d'avis)
 *   3. Réseaux Sociaux (Instagram, Facebook, TikTok, Tripadvisor)
 *   4. Roue & Gains (nom campagne, prob. sans gain, liste de prix)
 *   5. Plans (Bronze / Silver / Or)
 *   6. Récap (établissement, acquisition, roue, plan)
 *
 * @returns {JSX.Element} Page d'onboarding vitrine, autonome (state local).
 * @example
 * // Accès direct : /onboarding-preview
 */
export const OnboardingPreview = (): JSX.Element => {
  const [step, setStep] = useState(0);
  const [business, setBusiness] = useState<BusinessData>(blankBusiness());
  const [google, setGoogle] = useState<GoogleData>(blankGoogle());
  const [social, setSocial] = useState<SocialData>(blankSocial());
  const [wheel, setWheel] = useState<WheelData>(blankWheel());
  const [selectedPlan, setSelectedPlan] = useState<PlanCode>("trial");
  const [error, setError] = useState<string | null>(null);

  const totalSteps = STEPS.length;
  const progress = useMemo(() => ((step + 1) / totalSteps) * 100, [step, totalSteps]);
  const totalPrizeProbability = useMemo(
    () => wheel.prizes.reduce((sum, prize) => sum + (Number.isFinite(prize.probability) ? prize.probability : 0), 0),
    [wheel.prizes],
  );
  const activePlan = PLANS.find((plan) => plan.code === selectedPlan) ?? PLANS[0];

  const canAdvance = (() => {
    if (step === 0) {
      return business.name.trim() && business.address.trim() && business.phone.trim();
    }
    if (step === 1) {
      return google.placeId.trim() || google.reviewUrl.trim();
    }
    if (step === 2) {
      return social.instagramUrl || social.facebookUrl || social.tiktokUrl || social.tripadvisorUrl;
    }
    if (step === 3) {
      return (
        wheel.gameName.trim() &&
        wheel.prizes.length > 0 &&
        wheel.prizes.every((prize) => prize.name.trim() && prize.probability > 0)
      );
    }
    if (step === 4) {
      return Boolean(selectedPlan);
    }
    return true;
  })();

  const next = () => {
    if (!canAdvance) {
      if (step === 0) setError("Complétez le nom, l'adresse et le téléphone.");
      else if (step === 1) setError("Ajoutez un Google Place ID ou une URL d'avis Google.");
      else if (step === 2) setError("Renseignez au moins un réseau social ou un lien Tripadvisor.");
      else if (step === 3) setError("Ajoutez au moins un gain valide (nom + probabilité).");
      return;
    }
    setError(null);
    setStep((current) => Math.min(current + 1, totalSteps - 1));
  };

  const back = () => {
    setError(null);
    setStep((current) => Math.max(current - 1, 0));
  };

  const updatePrize = (id: string, patch: Partial<Prize>) => {
    setWheel((current) => ({
      ...current,
      prizes: current.prizes.map((prize) => (prize.id === id ? { ...prize, ...patch } : prize)),
    }));
  };

  const removePrize = (id: string) => {
    setWheel((current) => ({
      ...current,
      prizes: current.prizes.length > 1 ? current.prizes.filter((prize) => prize.id !== id) : current.prizes,
    }));
  };

  const addPrize = () => {
    setWheel((current) => ({
      ...current,
      prizes: [
        ...current.prizes,
        { id: makeId(), name: "", probability: 10, stockInitial: "20", stockUnlimited: false },
      ],
    }));
  };

  return (
    <div className="h-screen w-screen flex flex-col lg:flex-row overflow-hidden bg-[#F5EFE7]">
      {/* --------------------------------------------------------------- */}
      {/* Left Panel — Brand + Stepper                                   */}
      {/* --------------------------------------------------------------- */}
      <div className="relative hidden lg:flex lg:w-[36%] flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#8B4545] via-[#7A3A3A] to-[#5C2E2E] text-white">
        <div className="relative z-10 flex flex-col items-center text-center px-12 max-w-md w-full">
          <img
            src="/icons/ninalogo-png.png"
            alt="Nina logo"
            className="h-[10.4rem] w-auto object-contain drop-shadow-2xl"
          />
          <h1 className="mt-8 text-2xl font-bold tracking-tight">Configurez votre espace</h1>
          <p className="mt-3 text-white/80 text-sm">6 étapes rapides pour activer vos campagnes.</p>

          {/* Stepper */}
          <ol className="mt-8 w-full space-y-2 text-left">
            {STEPS.map((item, index) => {
              const Icon = item.icon;
              const isCurrent = index === step;
              const isDone = index < step;
              return (
                <li
                  key={item.id}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all ${
                    isCurrent
                      ? "bg-white/15 border border-white/25"
                      : isDone
                        ? "bg-white/10"
                        : "border border-transparent"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      isDone
                        ? "bg-white text-[#8B4545]"
                        : isCurrent
                          ? "bg-white/20 text-white"
                          : "bg-white/10 text-white/70"
                    }`}
                  >
                    {isDone ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                  </div>
                  <span className={`text-sm ${isCurrent || isDone ? "text-white" : "text-white/65"}`}>
                    {item.title}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="absolute -top-24 -left-24 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -right-16 w-96 h-96 bg-black/15 rounded-full blur-3xl" />
      </div>

      {/* --------------------------------------------------------------- */}
      {/* Right Panel — Step content                                     */}
      {/* --------------------------------------------------------------- */}
      <div className="flex-1 flex items-center justify-center bg-white px-6 py-8 lg:py-0 overflow-y-auto">
        <div className="w-full max-w-2xl">
          {/* Mobile logo + progress */}
          <div className="lg:hidden flex justify-center mb-4">
            <img src="/icons/ninalogo-png.png" alt="Nina logo" className="h-10 w-auto" />
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
              <span>Étape {step + 1} sur {totalSteps}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#8B4545] rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="mb-6">
            <p className="text-xs uppercase tracking-[0.24em] text-[#8B4545] font-semibold">
              {STEPS[step].title}
            </p>
            <h2 className="mt-2 text-2xl font-bold text-gray-900">{STEPS[step].title}</h2>
            <p className="mt-1 text-sm text-gray-600">
              {step === 0 && "Les informations que vos clients consulteront."}
              {step === 1 && "Connectez votre fiche d'avis en quelques instants."}
              {step === 2 && "Ajoutez vos canaux pour prolonger l'engagement."}
              {step === 3 && "Configurez votre campagne premium avec précision."}
              {step === 4 && "Choisissez Bronze pour démarrer sans carte bancaire, ou Silver / Or pour aller plus loin."}
              {step === 5 && "Vérifiez votre activation puis accédez à votre espace."}
            </p>
          </div>

          {/* ------------------------------------------------- */}
          {/* Step 0 — Établissement                           */}
          {/* ------------------------------------------------- */}
          {step === 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Nom de l'Établissement
                </label>
                <input
                  type="text"
                  value={business.name}
                  onChange={(event) => setBusiness((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Ex. Café des Sports"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Adresse</label>
                <textarea
                  rows={3}
                  value={business.address}
                  onChange={(event) => setBusiness((current) => ({ ...current, address: event.target.value }))}
                  placeholder="12 rue de la Paix, 75002 Paris"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Téléphone Public</label>
                <input
                  type="tel"
                  value={business.phone}
                  onChange={(event) => setBusiness((current) => ({ ...current, phone: event.target.value }))}
                  placeholder="+33 6 12 34 56 78"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Langue par Défaut</label>
                <select
                  value={business.defaultLanguage}
                  onChange={(event) =>
                    setBusiness((current) => ({ ...current, defaultLanguage: event.target.value as Language }))
                  }
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none bg-white"
                >
                  {LANGUAGES.map((language) => (
                    <option key={language.value} value={language.value}>
                      {language.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* ------------------------------------------------- */}
          {/* Step 1 — Google                                  */}
          {/* ------------------------------------------------- */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F5EFE7] border border-[#8B4545]/15 text-sm text-gray-700">
                Nina peut générer automatiquement votre lien d'avis si vous fournissez un Google Place ID. Vous
                pouvez également renseigner une URL d'avis manuelle.
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Rechercher votre établissement
                </label>
                <div className="relative">
                  <Store className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={google.placeId}
                    onChange={(event) => setGoogle((current) => ({ ...current, placeId: event.target.value }))}
                    placeholder="Nom de l'établissement ou adresse"
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">URL d'Avis Google</label>
                <input
                  type="url"
                  value={google.reviewUrl}
                  onChange={(event) => setGoogle((current) => ({ ...current, reviewUrl: event.target.value }))}
                  placeholder="https://search.google.com/local/writereview?placeid=..."
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none"
                />
              </div>
            </div>
          )}

          {/* ------------------------------------------------- */}
          {/* Step 2 — Réseaux Sociaux                         */}
          {/* ------------------------------------------------- */}
          {step === 2 && (
            <div className="grid gap-4 md:grid-cols-2">
              {SOCIAL_KEYS.map((entry) => (
                <div key={entry.key}>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">{entry.label}</label>
                  <input
                    type="url"
                    value={social[entry.key]}
                    onChange={(event) => setSocial((current) => ({ ...current, [entry.key]: event.target.value }))}
                    placeholder={entry.placeholder}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none"
                  />
                </div>
              ))}
              <p className="md:col-span-2 text-xs text-gray-500">
                Renseignez au moins un réseau social ou un lien Tripadvisor pour continuer.
              </p>
            </div>
          )}

          {/* ------------------------------------------------- */}
          {/* Step 3 — Roue & Gains                            */}
          {/* ------------------------------------------------- */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Nom de la Campagne</label>
                  <input
                    type="text"
                    value={wheel.gameName}
                    onChange={(event) => setWheel((current) => ({ ...current, gameName: event.target.value }))}
                    placeholder="Ex. Roue Été 2026"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Probabilité Sans Gain</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={wheel.lossProbabilityPct}
                      onChange={(event) =>
                        setWheel((current) => ({
                          ...current,
                          lossProbabilityPct: Math.max(0, Math.min(100, Number(event.target.value) || 0)),
                        }))
                      }
                      className="w-full pr-10 pl-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">%</span>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#F5EFE7] border border-[#8B4545]/15 text-sm text-gray-700 flex items-center justify-between">
                <span>Probabilité cumulée des gains</span>
                <span className="font-semibold text-[#8B4545]">{formatProbability(totalPrizeProbability)}</span>
              </div>

              <div className="space-y-3">
                {wheel.prizes.map((prize, index) => (
                  <div key={prize.id} className="p-4 rounded-xl border border-gray-200 bg-white">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-semibold text-gray-900">Gain {index + 1}</p>
                      <button
                        type="button"
                        onClick={() => removePrize(prize.id)}
                        disabled={wheel.prizes.length <= 1}
                        className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-2.5 py-1 text-xs text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Supprimer
                      </button>
                    </div>

                    <div className="grid gap-3 md:grid-cols-4">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Nom du Gain</label>
                        <input
                          type="text"
                          value={prize.name}
                          onChange={(event) => updatePrize(prize.id, { name: event.target.value })}
                          placeholder="Ex. Café offert"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Probabilité</label>
                        <div className="relative">
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={prize.probability}
                            onChange={(event) =>
                              updatePrize(prize.id, {
                                probability: Math.max(1, Math.min(100, Number(event.target.value) || 1)),
                              })
                            }
                            className="w-full pr-8 pl-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none text-sm"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-500">%</span>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Stock</label>
                        <input
                          type="text"
                          value={prize.stockInitial}
                          onChange={(event) => updatePrize(prize.id, { stockInitial: event.target.value })}
                          disabled={prize.stockUnlimited}
                          placeholder="20"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none text-sm disabled:opacity-40"
                        />
                      </div>
                    </div>

                    <label className="mt-3 inline-flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prize.stockUnlimited}
                        onChange={(event) =>
                          updatePrize(prize.id, {
                            stockUnlimited: event.target.checked,
                            stockInitial: event.target.checked ? "-" : prize.stockInitial === "-" ? "20" : prize.stockInitial,
                          })
                        }
                        className="w-4 h-4 text-[#8B4545] border-gray-300 rounded"
                      />
                      Stock Illimité
                    </label>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addPrize}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[#8B4545]/40 text-sm text-[#8B4545] hover:bg-[#8B4545]/5"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter un gain
                </button>
              </div>
            </div>
          )}

          {/* ------------------------------------------------- */}
          {/* Step 4 — Plans                                   */}
          {/* ------------------------------------------------- */}
          {step === 4 && (
            <div className="grid gap-3 md:grid-cols-3">
              {PLANS.map((plan) => {
                const isActive = selectedPlan === plan.code;
                return (
                  <button
                    key={plan.code}
                    type="button"
                    onClick={() => setSelectedPlan(plan.code)}
                    aria-pressed={isActive}
                    className={`text-left p-5 rounded-2xl border-2 transition-all ${
                      isActive
                        ? "border-[#8B4545] bg-[#F5EFE7] ring-4 ring-[#8B4545]/10"
                        : `${plan.accent.border} ${plan.accent.surface} hover:border-[#8B4545]/40`
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${plan.accent.badge}`}>
                        {plan.tier}
                      </span>
                      {plan.noCard ? (
                        <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          Sans CB
                        </span>
                      ) : null}
                    </div>
                    <p className={`mt-4 text-2xl font-bold ${plan.accent.text}`}>{plan.priceLabel}</p>
                    <p className="mt-1 text-sm font-medium text-gray-900">{plan.label}</p>
                    <p className="mt-2 text-xs text-gray-600 leading-5">{plan.description}</p>
                    {isActive && (
                      <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#8B4545]">
                        <Check className="w-3.5 h-3.5" />
                        Sélectionné
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* ------------------------------------------------- */}
          {/* Step 5 — Récap                                   */}
          {/* ------------------------------------------------- */}
          {step === 5 && (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="p-4 rounded-xl border border-gray-200 bg-[#F5EFE7]">
                <p className="text-xs uppercase tracking-wider text-[#8B4545] font-semibold mb-2">Établissement</p>
                <p className="text-sm font-semibold text-gray-900">{business.name || "—"}</p>
                <p className="mt-1 text-sm text-gray-700">{business.address || "—"}</p>
                <p className="mt-1 text-sm text-gray-700">{business.phone || "—"}</p>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 bg-[#F5EFE7]">
                <p className="text-xs uppercase tracking-wider text-[#8B4545] font-semibold mb-2">Acquisition</p>
                <p className="mt-1 text-sm text-gray-700 break-all">
                  {google.reviewUrl || google.placeId || "—"}
                </p>
                <p className="mt-2 text-sm text-gray-700">{configuredSocialChannelsLabel(social)}</p>
              </div>
              <div className="p-4 rounded-xl border border-gray-200 bg-[#F5EFE7]">
                <p className="text-xs uppercase tracking-wider text-[#8B4545] font-semibold mb-2">Roue Premium</p>
                <p className="mt-1 text-sm text-gray-700">
                  Probabilité sans gain : {formatProbability(wheel.lossProbabilityPct)}
                </p>
                <p className="mt-1 text-sm text-gray-700">Gains configurés : {wheel.prizes.length}</p>
                <p className="mt-1 text-sm text-gray-700">Probabilité totale : {formatProbability(totalPrizeProbability)}</p>
              </div>
              <div className={`p-4 rounded-xl border ${activePlan.accent.border} ${activePlan.accent.surface}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className={`text-xs uppercase tracking-wider font-semibold ${activePlan.accent.text}`}>Plan Retenu</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">{activePlan.tier}</p>
                    <p className="mt-1 text-sm text-gray-700">{activePlan.priceLabel}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${activePlan.accent.badge}`}>
                    {activePlan.badge}
                  </span>
                </div>
                <p className="mt-2 text-xs text-gray-600 leading-5">{activePlan.description}</p>
              </div>

              <div className="md:col-span-2 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <Check className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-emerald-900">Activation Prête</p>
                  <p className="mt-1 text-sm text-emerald-800">
                    Votre plan {activePlan.tier} est prêt. Confirmez pour ouvrir votre espace Nina.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ------------------------------------------------- */}
          {/* Error banner                                     */}
          {/* ------------------------------------------------- */}
          {error && (
            <div className="mt-4 p-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* ------------------------------------------------- */}
          {/* Navigation                                       */}
          {/* ------------------------------------------------- */}
          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={back}
              disabled={step === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Précédent
            </button>

            {step < totalSteps - 1 ? (
              <button
                type="button"
                onClick={next}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-[#8B4545] text-white hover:bg-[#5C2E2E] transition-colors"
              >
                Continuer
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setStep(0);
                  setBusiness(blankBusiness());
                  setGoogle(blankGoogle());
                  setSocial(blankSocial());
                  setWheel(blankWheel());
                  setSelectedPlan("trial");
                  setError(null);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-[#8B4545] text-white hover:bg-[#5C2E2E] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
                Accéder à Nina
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
