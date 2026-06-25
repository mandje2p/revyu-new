import React from "react";
import { CheckCircle2Icon, ChevronLeftIcon, ChevronRightIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { GooglePlaceSearchInput } from "../components/GooglePlaceSearchInput";
import { Progress } from "../components/ui/progress";
import { useAuth } from "../hooks/useAuth";
import { getBillingPlanOptions, writeBillingPlanPreference } from "../lib/billing";
import {
  clearPersistedOnboardingDraft,
  finalizeOnboarding,
  getFirstIncompleteStepIndex,
  isBusinessStepComplete,
  isGoogleStepComplete,
  isSocialStepComplete,
  isWheelStepComplete,
  loadOnboardingBootstrap,
  persistBusinessStep,
  persistGoogleStep,
  persistSocialStep,
  persistWheelStep,
  writePersistedOnboardingDraft,
  type OnboardingDraft,
  type OnboardingContext,
} from "../lib/onboarding";
import { buildGoogleReviewUrl } from "../lib/orgConfigs";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import {
  AUTH_ALIAS_PATH,
  AUTH_CALLBACK_PATH,
  AUTH_ENTRY_PATH,
  AUTH_FORGOT_PASSWORD_PATH,
  AUTH_LOGIN_PATH,
  AUTH_SIGNUP_PATH,
  DASHBOARD_PATH,
  ONBOARDING_PATH,
  VERIFY_PHONE_PATH,
  sanitizeInternalRedirectPath,
} from "../lib/routes";

const STEPS = [
  { id: "business", title: "Établissement", subtitle: "Les informations que vos clients consulteront." },
  { id: "google", title: "Google", subtitle: "Connectez votre fiche d'avis en quelques instants." },
  { id: "social", title: "Réseaux sociaux", subtitle: "Ajoutez vos canaux pour prolonger l'engagement." },
  { id: "wheel", title: "Roue & gains", subtitle: "Configurez votre campagne premium avec précision." },
  { id: "summary", title: "Récapitulatif", subtitle: "Validez l'ensemble avant l'ouverture de votre espace." },
] as const;

function formatProbabilityTotal(value: number): string {
  return `${Math.round(value)}%`;
}

/**
 * Affiche l'onboarding premium initial, obligatoire après la vérification SMS pour ouvrir l'espace admin.
 *
 * @returns {JSX.Element} Assistant multi-étapes premium bloquant l'accès à l'espace admin tant qu'il n'est pas finalisé.
 * @throws {never} Ne lève pas d'erreur ; les erreurs réseau/métier sont affichées dans l'interface.
 * @example
 * <Onboarding />
 */
export const Onboarding = (): JSX.Element => {
  const navigate = useNavigate();
  const location = useLocation();
  const billingPlans = React.useMemo(() => getBillingPlanOptions(), []);
  const redirectPath = React.useMemo(
    () =>
      sanitizeInternalRedirectPath((location.state as { from?: { pathname?: string } } | null)?.from?.pathname, {
        fallbackPath: DASHBOARD_PATH,
        blockedPaths: [
          AUTH_ENTRY_PATH,
          AUTH_ALIAS_PATH,
          AUTH_CALLBACK_PATH,
          AUTH_LOGIN_PATH,
          AUTH_SIGNUP_PATH,
          AUTH_FORGOT_PASSWORD_PATH,
          VERIFY_PHONE_PATH,
          ONBOARDING_PATH,
        ],
      }),
    [location.state],
  );
  const { user, session, profile, isProfileLoading, refreshProfile, isOnboardingComplete } = useAuth();
  const [context, setContext] = React.useState<OnboardingContext | null>(null);
  const [draft, setDraft] = React.useState<OnboardingDraft | null>(null);
  const [stepIndex, setStepIndex] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (isProfileLoading) return;
    if (isOnboardingComplete) {
      if (user && context) {
        clearPersistedOnboardingDraft(window.localStorage, user.id, context);
      }
      navigate(redirectPath, { replace: true });
    }
  }, [context, isOnboardingComplete, isProfileLoading, navigate, redirectPath, user]);

  React.useEffect(() => {
    if (isProfileLoading) return;

    if (!isSupabaseConfigured || !supabase) {
      setError("Supabase n'est pas configuré. Impossible de lancer l'onboarding.");
      setIsBootstrapping(false);
      return;
    }

    if (!user) {
      setError("Session introuvable. Reconnectez-vous pour terminer l'onboarding.");
      setIsBootstrapping(false);
      return;
    }

    let active = true;
    setIsBootstrapping(true);
    setError(null);

    loadOnboardingBootstrap(supabase, user, window.localStorage, profile?.phone)
      .then((bootstrap) => {
        if (!active) return;
        if (!bootstrap) {
          setError("Impossible de préparer votre organisation premium.");
          return;
        }

        setContext(bootstrap.context);
        setDraft(bootstrap.draft);
        setStepIndex(getFirstIncompleteStepIndex(bootstrap.draft));
      })
      .catch((nextError) => {
        if (!active) return;
        setError(nextError instanceof Error ? nextError.message : "Impossible de charger l'onboarding.");
      })
      .finally(() => {
        if (active) {
          setIsBootstrapping(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isProfileLoading, profile?.phone, user]);

  React.useEffect(() => {
    if (!draft || !context || !user) return;
    writePersistedOnboardingDraft(window.localStorage, user.id, context, draft);
  }, [context, draft, user]);

  const stepProgress = ((stepIndex + 1) / STEPS.length) * 100;
  const totalProbability = React.useMemo(
    () => (draft?.wheel.prizes ?? []).reduce((sum, prize) => sum + (Number.isFinite(prize.probability) ? prize.probability : 0), 0),
    [draft?.wheel.prizes],
  );
  const selectedPlan = React.useMemo(
    () => billingPlans.find((plan) => plan.code === draft?.billingPlan) ?? billingPlans[0],
    [billingPlans, draft?.billingPlan],
  );

  const updatePrize = (prizeIndex: number, patch: Partial<OnboardingDraft["wheel"]["prizes"][number]>) => {
    setDraft((current) => {
      if (!current) return current;
      const prizes = current.wheel.prizes.map((prize, index) => (index === prizeIndex ? { ...prize, ...patch } : prize));
      return { ...current, wheel: { ...current.wheel, prizes } };
    });
  };

  const removePrize = (prizeIndex: number) => {
    setDraft((current) => {
      if (!current) return current;
      const nextPrizes = current.wheel.prizes.filter((_, index) => index !== prizeIndex);
      return {
        ...current,
        wheel: {
          ...current.wheel,
          prizes: nextPrizes,
        },
      };
    });
  };

  const handleNext = async () => {
    if (!draft || !context || !supabase || !user) return;

    setError(null);
    setIsSubmitting(true);

    try {
      if (stepIndex === 0) {
        if (!isBusinessStepComplete(draft.business)) {
          throw new Error("Complétez le nom, l'adresse, le téléphone et la langue par défaut.");
        }
        await persistBusinessStep(supabase, context, draft.business);
        setStepIndex(1);
        return;
      }

      if (stepIndex === 1) {
        const nextGoogle = {
          ...draft.google,
          reviewUrl: draft.google.reviewUrl.trim() || buildGoogleReviewUrl(draft.google.placeId) || "",
        };
        if (!isGoogleStepComplete(nextGoogle)) {
          throw new Error("Ajoutez un Google Place ID ou une URL d'avis Google.");
        }
        await persistGoogleStep(supabase, context, nextGoogle);
        setDraft((current) => (current ? { ...current, google: nextGoogle } : current));
        setStepIndex(2);
        return;
      }

      if (stepIndex === 2) {
        if (!isSocialStepComplete(draft.social)) {
          throw new Error("Renseignez au moins un réseau social ou un lien Tripadvisor.");
        }
        await persistSocialStep(supabase, context, draft.social);
        setStepIndex(3);
        return;
      }

      if (stepIndex === 3) {
        if (!isWheelStepComplete(draft.wheel)) {
          throw new Error("Ajoutez au moins un gain valide avec un nom, une probabilité et un stock cohérent.");
        }
        const nextSnapshot = await persistWheelStep(supabase, window.localStorage, context, draft.wheel);
        setContext({ ...context, snapshot: nextSnapshot, gameId: nextSnapshot.gameId });
        setStepIndex(4);
        return;
      }

      const nextSnapshot = await finalizeOnboarding(supabase, window.localStorage, context, draft, user.id);
      setContext({ ...context, snapshot: nextSnapshot, gameId: nextSnapshot.gameId });
      writeBillingPlanPreference(window.localStorage, draft.billingPlan);
      clearPersistedOnboardingDraft(window.localStorage, user.id, context);
      await refreshProfile();
      navigate(redirectPath, { replace: true });
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Une erreur empêche de continuer l'onboarding.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    setError(null);
    setStepIndex((current) => Math.max(0, current - 1));
  };

  if (isBootstrapping || !draft) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#0f1020_0%,#1d1436_50%,#f4eefb_100%)] flex items-center justify-center p-4">
        <div className="w-full max-w-xl rounded-[32px] border border-white/10 bg-white/95 p-10 shadow-[0_40px_120px_rgba(18,12,37,0.35)]">
          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-[#2a2146] text-white">
            <SparklesIcon className="h-6 w-6" />
          </div>
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[#c4bad9] border-t-transparent" />
          <p className="mt-5 text-center text-sm text-[#5b5871]">Préparation de votre espace Revyu...</p>
          {error ? <p className="mt-4 text-center text-sm text-red-600">{error}</p> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#0f1020_0%,#1d1436_50%,#f4eefb_100%)] p-4 md:p-8">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-7xl flex-col gap-6 rounded-[36px] border border-white/10 bg-white/95 p-4 shadow-[0_40px_120px_rgba(18,12,37,0.35)] md:flex-row md:p-6">
        <aside className="w-full rounded-[28px] bg-[#171227] p-6 text-white md:w-[320px]">
          <div className="mb-8">
            <img src="/revyulogo.png" alt="Revyu" className="h-10 w-auto object-contain" />
            <p className="mt-5 text-sm leading-6 text-white/70">
              Votre numéro est vérifié. Finalisez maintenant l'activation premium pour débloquer votre tableau de bord admin.
            </p>
          </div>

          <Progress className="mb-3 h-2 bg-white/10 [&>div]:bg-[#c4bad9]" value={stepProgress} />
          <p className="mb-8 text-xs uppercase tracking-[0.32em] text-white/50">
            Étape {stepIndex + 1} / {STEPS.length}
          </p>

          <div className="space-y-3">
            {STEPS.map((step, index) => {
              const isActive = stepIndex === index;
              const isDone = stepIndex > index;

              return (
                <div
                  key={step.id}
                  className={`rounded-[22px] border px-4 py-4 transition-all duration-200 ${
                    isActive ? "border-[#c4bad9] bg-white/10" : "border-white/10 bg-white/5"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                        isDone ? "bg-[#c4bad9] text-[#171227]" : isActive ? "bg-white text-[#171227]" : "bg-white/10 text-white/75"
                      }`}
                    >
                      {isDone ? <CheckCircle2Icon className="h-4 w-4" /> : index + 1}
                    </div>
                    <div>
                      <p className="font-medium text-white">{step.title}</p>
                      <p className="mt-1 text-sm leading-5 text-white/60">{step.subtitle}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        <main className="flex-1 rounded-[28px] bg-[#f8f5fd] p-5 md:p-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.32em] text-[#7b7396]">Activation premium</p>
              <h1 className="mt-2 text-3xl font-semibold text-[#1f1838]">{STEPS[stepIndex]?.title}</h1>
              <p className="mt-2 text-sm leading-6 text-[#625c7d]">{STEPS[stepIndex]?.subtitle}</p>
            </div>
            <div className="rounded-full bg-white px-4 py-2 text-xs font-medium text-[#5c5477] shadow-sm">
              Ouverture de l'accès administrateur après validation finale
            </div>
          </div>

          <div className="rounded-[28px] border border-white bg-white p-5 shadow-[0_24px_60px_rgba(62,42,120,0.08)] md:p-8">
            {stepIndex === 0 ? (
              <div className="grid gap-5 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label htmlFor="business-name" className="mb-2 block text-sm font-medium text-[#3f3757]">
                    Nom de l'établissement
                  </label>
                  <input
                    id="business-name"
                    value={draft.business.name}
                    onChange={(event) => setDraft((current) => current ? { ...current, business: { ...current.business, name: event.target.value } } : current)}
                    className="w-full rounded-[18px] border border-[#e6dff2] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] focus:bg-white"
                    placeholder="Ex: Café Revyu République"
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="business-address" className="mb-2 block text-sm font-medium text-[#3f3757]">
                    Adresse
                  </label>
                  <textarea
                    id="business-address"
                    rows={3}
                    value={draft.business.address}
                    onChange={(event) => setDraft((current) => current ? { ...current, business: { ...current.business, address: event.target.value } } : current)}
                    className="w-full rounded-[18px] border border-[#e6dff2] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] focus:bg-white"
                    placeholder="Ex: 12 rue de la Paix, 75002 Paris"
                  />
                </div>
                <div>
                  <label htmlFor="business-phone" className="mb-2 block text-sm font-medium text-[#3f3757]">
                    Téléphone public
                  </label>
                  <input
                    id="business-phone"
                    value={draft.business.phone}
                    onChange={(event) => setDraft((current) => current ? { ...current, business: { ...current.business, phone: event.target.value } } : current)}
                    className="w-full rounded-[18px] border border-[#e6dff2] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] focus:bg-white"
                    placeholder="+33 6 12 34 56 78"
                  />
                </div>
                <div>
                  <label htmlFor="business-language" className="mb-2 block text-sm font-medium text-[#3f3757]">
                    Langue par défaut
                  </label>
                  <select
                    id="business-language"
                    value={draft.business.defaultLanguage}
                    onChange={(event) =>
                      setDraft((current) =>
                        current
                          ? {
                              ...current,
                              business: { ...current.business, defaultLanguage: event.target.value as OnboardingDraft["business"]["defaultLanguage"] },
                            }
                          : current,
                      )
                    }
                    className="w-full rounded-[18px] border border-[#e6dff2] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] focus:bg-white"
                  >
                    <option value="fr">Français</option>
                    <option value="en">English</option>
                    <option value="es">Español</option>
                  </select>
                </div>
              </div>
            ) : null}

            {stepIndex === 1 ? (
              <div className="space-y-5">
                <div className="rounded-[22px] border border-[#ede6f9] bg-[#f7f1ff] p-4 text-sm leading-6 text-[#5f5678]">
                  Revyu peut générer automatiquement votre lien d'avis si vous fournissez un Google Place ID. Vous
                  pouvez également renseigner une URL d'avis manuelle.
                </div>
                <GooglePlaceSearchInput
                  id="onboarding-google-place"
                  label="Rechercher votre établissement"
                  placeholder="Nom de l'établissement ou adresse"
                  placeId={draft.google.placeId}
                  onPlaceIdChange={(placeId) =>
                    setDraft((current) =>
                      current
                        ? {
                            ...current,
                            google: {
                              ...current.google,
                              placeId,
                              reviewUrl: current.google.reviewUrl.trim() || buildGoogleReviewUrl(placeId) || "",
                            },
                          }
                        : current,
                    )
                  }
                  disabled={isSubmitting}
                />
                <div>
                  <label htmlFor="google-review-url" className="mb-2 block text-sm font-medium text-[#3f3757]">
                    URL d'avis Google
                  </label>
                  <input
                    id="google-review-url"
                    value={draft.google.reviewUrl}
                    onChange={(event) => setDraft((current) => current ? { ...current, google: { ...current.google, reviewUrl: event.target.value } } : current)}
                    className="w-full rounded-[18px] border border-[#e6dff2] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] focus:bg-white"
                    placeholder="https://search.google.com/local/writereview?placeid=..."
                  />
                </div>
              </div>
            ) : null}

            {stepIndex === 2 ? (
              <div className="grid gap-5 md:grid-cols-2">
                {[
                  ["Instagram", "instagramUrl", "https://instagram.com/votre-marque"],
                  ["Facebook", "facebookUrl", "https://facebook.com/votre-page"],
                  ["TikTok", "tiktokUrl", "https://tiktok.com/@votrecompte"],
                  ["Tripadvisor", "tripadvisorUrl", "https://tripadvisor.com/..."],
                ].map(([label, key, placeholder]) => (
                  <div key={key}>
                    <label htmlFor={key} className="mb-2 block text-sm font-medium text-[#3f3757]">
                      {label}
                    </label>
                    <input
                      id={key}
                      value={draft.social[key as keyof OnboardingDraft["social"]]}
                      onChange={(event) =>
                        setDraft((current) =>
                          current
                            ? {
                                ...current,
                                social: {
                                  ...current.social,
                                  [key]: event.target.value,
                                },
                              }
                            : current,
                        )
                      }
                      className="w-full rounded-[18px] border border-[#e6dff2] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] focus:bg-white"
                      placeholder={placeholder}
                    />
                  </div>
                ))}
              </div>
            ) : null}

            {stepIndex === 3 ? (
              <div className="space-y-6">
                <div className="grid gap-5 md:grid-cols-[2fr_1fr]">
                  <div>
                    <label htmlFor="wheel-game-name" className="mb-2 block text-sm font-medium text-[#3f3757]">
                      Nom de la campagne
                    </label>
                    <input
                      id="wheel-game-name"
                      value={draft.wheel.gameName}
                      onChange={(event) => setDraft((current) => current ? { ...current, wheel: { ...current.wheel, gameName: event.target.value } } : current)}
                      className="w-full rounded-[18px] border border-[#e6dff2] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] focus:bg-white"
                      placeholder="Ex: Roue été 2026"
                    />
                  </div>
                  <div>
                    <label htmlFor="loss-probability" className="mb-2 block text-sm font-medium text-[#3f3757]">
                      Probabilité sans gain
                    </label>
                    <input
                      id="loss-probability"
                      type="number"
                      min={0}
                      max={100}
                      value={draft.wheel.lossProbabilityPct}
                      onChange={(event) =>
                        setDraft((current) =>
                          current
                            ? {
                                ...current,
                                wheel: {
                                  ...current.wheel,
                                  lossProbabilityPct: Math.max(0, Math.min(100, Number(event.target.value) || 0)),
                                },
                              }
                            : current,
                        )
                      }
                      className="w-full rounded-[18px] border border-[#e6dff2] bg-[#faf8ff] px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-4 text-sm text-[#625c7d]">
                  Probabilité cumulée des gains : <span className="font-semibold text-[#1f1838]">{formatProbabilityTotal(totalProbability)}</span>
                </div>

                <div className="space-y-4">
                  {draft.wheel.prizes.map((prize, prizeIndex) => (
                    <div key={prize.id} className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-4">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-[#2d2448]">Gain {prizeIndex + 1}</p>
                        <button
                          type="button"
                          onClick={() => removePrize(prizeIndex)}
                          disabled={draft.wheel.prizes.length <= 1}
                          className="inline-flex items-center gap-2 rounded-full border border-[#eadffb] px-3 py-2 text-xs font-medium text-[#6b6286] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2Icon className="h-4 w-4" />
                          Supprimer
                        </button>
                      </div>

                      <div className="grid gap-4 md:grid-cols-4">
                        <div className="md:col-span-2">
                          <label className="mb-2 block text-sm font-medium text-[#3f3757]">Nom du gain</label>
                          <input
                            value={prize.name}
                            onChange={(event) => updatePrize(prizeIndex, { name: event.target.value })}
                            className="w-full rounded-[16px] border border-[#e6dff2] bg-white px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9]"
                            placeholder="Ex: Café offert"
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-medium text-[#3f3757]">Probabilité</label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={prize.probability}
                            onChange={(event) => updatePrize(prizeIndex, { probability: Math.max(1, Number(event.target.value) || 1) })}
                            className="w-full rounded-[16px] border border-[#e6dff2] bg-white px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9]"
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-medium text-[#3f3757]">Stock</label>
                          <input
                            value={prize.stockInitial}
                            onChange={(event) => updatePrize(prizeIndex, { stockInitial: event.target.value })}
                            disabled={prize.stockUnlimited}
                            className="w-full rounded-[16px] border border-[#e6dff2] bg-white px-4 py-3 text-sm text-[#1f1838] outline-none transition focus:border-[#c4bad9] disabled:opacity-50"
                            placeholder="20"
                          />
                        </div>
                      </div>

                      <label className="mt-4 inline-flex items-center gap-3 text-sm text-[#5a5274]">
                        <input
                          type="checkbox"
                          checked={prize.stockUnlimited}
                          onChange={(event) =>
                            updatePrize(prizeIndex, {
                              stockUnlimited: event.target.checked,
                              stockInitial: event.target.checked ? "-" : prize.stockInitial === "-" ? "20" : prize.stockInitial,
                            })
                          }
                          className="h-4 w-4 rounded border-[#d9cce8] text-[#2a2146]"
                        />
                        Stock illimité
                      </label>
                    </div>
                  ))}

                </div>
              </div>
            ) : null}

            {stepIndex === 4 ? (
              <div className="space-y-6">
                <div className="rounded-[24px] border border-[#efe5ff] bg-[linear-gradient(135deg,#1f1838_0%,#31245c_100%)] p-6 text-white">
                  <p className="text-xs uppercase tracking-[0.32em] text-white/60">Prêt à finaliser</p>
                  <h2 className="mt-3 text-2xl font-semibold">{draft.wheel.gameName}</h2>
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-white/75">
                    Votre onboarding premium relie votre établissement, vos canaux sociaux et votre roue de gains. Une
                    validation finale ouvre immédiatement votre espace administrateur.
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-5">
                    <p className="text-sm font-semibold text-[#2d2448]">Établissement</p>
                    <p className="mt-3 text-sm text-[#61597a]">{draft.business.name}</p>
                    <p className="mt-1 text-sm text-[#61597a]">{draft.business.address}</p>
                    <p className="mt-1 text-sm text-[#61597a]">{draft.business.phone}</p>
                  </div>
                  <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-5">
                    <p className="text-sm font-semibold text-[#2d2448]">Google & réseaux</p>
                    <p className="mt-3 break-all text-sm text-[#61597a]">{draft.google.reviewUrl || draft.google.placeId}</p>
                    <p className="mt-3 text-sm text-[#61597a]">
                      {[
                        draft.social.instagramUrl && "Instagram",
                        draft.social.facebookUrl && "Facebook",
                        draft.social.tiktokUrl && "TikTok",
                        draft.social.tripadvisorUrl && "Tripadvisor",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-5">
                    <p className="text-sm font-semibold text-[#2d2448]">Roue premium</p>
                    <p className="mt-3 text-sm text-[#61597a]">Probabilité sans gain : {draft.wheel.lossProbabilityPct}%</p>
                    <p className="mt-1 text-sm text-[#61597a]">Nombre de gains : {draft.wheel.prizes.length}</p>
                  </div>
                  <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#2d2448]">Plan de billing</p>
                        <p className="mt-2 text-sm leading-6 text-[#61597a]">
                          Votre choix est mémorisé et repris automatiquement au prochain checkout Stripe.
                        </p>
                      </div>
                      <span className="rounded-full bg-[#efe9ff] px-3 py-1 text-[11px] font-semibold text-[#4d3f77]">
                        {selectedPlan.badge}
                      </span>
                    </div>

                    <div className="mt-4 grid gap-3">
                      {billingPlans.map((plan) => {
                        const isActive = draft.billingPlan === plan.code;
                        return (
                          <button
                            key={plan.code}
                            type="button"
                            onClick={() =>
                              setDraft((current) => (current ? { ...current, billingPlan: plan.code } : current))
                            }
                            className={`rounded-[18px] border px-4 py-4 text-left transition ${
                              isActive
                                ? "border-[#2a2146] bg-[#2a2146] text-white shadow-[0_18px_32px_rgba(42,33,70,0.16)]"
                                : "border-[#e6dff2] bg-white text-[#2d2448] hover:border-[#c4bad9]"
                            }`}
                            aria-pressed={isActive}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold">{plan.label}</p>
                                <p className={`mt-1 text-sm ${isActive ? "text-white/78" : "text-[#625c7d]"}`}>{plan.description}</p>
                              </div>
                              <span
                                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                                  isActive ? "bg-white/14 text-white" : "bg-[#f2ecff] text-[#4d3f77]"
                                }`}
                              >
                                {plan.shortLabel}
                              </span>
                            </div>
                            <p className={`mt-3 text-[12px] font-medium ${isActive ? "text-white/82" : "text-[#4d3f77]"}`}>{plan.priceLabel}</p>
                          </button>
                        );
                      })}
                    </div>

                    <p className="mt-3 text-[12px] text-[#625c7d]">
                      Session Stripe prête pour {selectedPlan.shortLabel.toLowerCase()} après ouverture de votre espace admin.
                    </p>
                  </div>
                  <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-5">
                    <p className="text-sm font-semibold text-[#2d2448]">Déblocage final</p>
                    <p className="mt-3 text-sm leading-6 text-[#61597a]">
                      Cliquez sur « Finaliser et ouvrir l'espace admin » pour activer les actions premium et clôturer
                      définitivement l'onboarding.
                    </p>
                    <p className="mt-3 text-[12px] text-[#7b7396]">
                      Session {session?.access_token ? "prête" : "à relancer"} pour lancer le checkout {selectedPlan.shortLabel.toLowerCase()} plus tard.
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {error ? (
            <div className="mt-5 rounded-[18px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-3 md:flex-row md:items-center">
            <button
              type="button"
              onClick={handleBack}
              disabled={stepIndex === 0 || isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#dacdee] bg-white px-5 py-3 text-sm font-medium text-[#5d5675] transition hover:bg-[#faf8ff] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeftIcon className="h-4 w-4" />
              Retour
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2a2146] px-6 py-3 text-sm font-medium text-[#efe8ff] transition hover:bg-[#1f1838] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Enregistrement..." : stepIndex === 4 ? "Finaliser et ouvrir l'espace admin" : "Continuer"}
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        </main>
      </div>
    </div>
  );
};
