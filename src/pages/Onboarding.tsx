import React from "react";
import { CheckCircle2Icon, ChevronLeftIcon, ChevronRightIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { GooglePlaceSearchInput } from "../components/GooglePlaceSearchInput";
import { Progress } from "../components/ui/progress";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../components/Toast";
import {
  createCheckoutSession,
  getBillingPlanOptions,
  isOnboardingBillingStatus,
  loadBillingSnapshot,
  parseBillingPlanCode,
  startBronzeTrial,
  writeBillingPlanPreference,
  type BillingPlanOption,
  type BillingPlanCode,
  type BillingSnapshot,
} from "../lib/billing";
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
  {
    id: "plans",
    title: "Plans",
    subtitle: "Choisissez Bronze pour démarrer sans carte bancaire, ou Silver / Or pour aller plus loin.",
  },
  { id: "summary", title: "Récap", subtitle: "Vérifiez votre activation puis accédez à votre espace Revyu." },
] as const;

type StripeCallbackStatus = "success" | "cancelled" | null;

function readOnboardingStripeStep(value: string | null): "plans" | "summary" | null {
  if (value === "plans" || value === "summary") return value;
  return null;
}

function buildOnboardingBillingPath(step: "plans" | "summary", plan: BillingPlanCode): string {
  const params = new URLSearchParams();
  params.set("step", step);
  params.set("plan", plan);
  return `${ONBOARDING_PATH}?${params.toString()}`;
}

function formatProbabilityTotal(value: number): string {
  return `${Math.round(value)}%`;
}

/**
 * Retourne le nom marketing affiché dans les cartes de plans onboarding.
 *
 * @param {BillingPlanCode} planCode Code du plan premium courant.
 * @returns {"Bronze" | "Silver" | "Or"} Nom court de la carte affiché à l'utilisateur.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getOnboardingPlanTier("yearly");
 */
function getOnboardingPlanTier(planCode: BillingPlanCode): "Bronze" | "Silver" | "Or" {
  switch (planCode) {
    case "trial":
      return "Bronze";
    case "monthly_intro":
      return "Silver";
    case "yearly":
      return "Or";
    default:
      return "Bronze";
  }
}

/**
 * Retourne les classes visuelles dédiées aux cartes plans de l'onboarding.
 *
 * @param {BillingPlanCode} planCode Code du plan premium courant.
 * @returns {{ accent: string; surface: string; border: string; badge: string }} Variantes Tailwind cohérentes pour la carte.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getOnboardingPlanStyles("monthly_intro");
 */
function getOnboardingPlanStyles(planCode: BillingPlanCode): { accent: string; surface: string; border: string; badge: string } {
  switch (planCode) {
    case "trial":
      return {
        accent: "text-[#8a5b2f]",
        surface: "bg-[linear-gradient(180deg,#fff8f1_0%,#ffffff_100%)]",
        border: "border-[#edd9c7]",
        badge: "bg-[#f6e5d5] text-[#8a5b2f]",
      };
    case "monthly_intro":
      return {
        accent: "text-[#56657f]",
        surface: "bg-[linear-gradient(180deg,#f5f7fb_0%,#ffffff_100%)]",
        border: "border-[#d7dfec]",
        badge: "bg-[#e7edf8] text-[#56657f]",
      };
    case "yearly":
      return {
        accent: "text-[#9a6c14]",
        surface: "bg-[linear-gradient(180deg,#fff9e8_0%,#ffffff_100%)]",
        border: "border-[#f0ddb0]",
        badge: "bg-[#fbefc9] text-[#9a6c14]",
      };
    default:
      return {
        accent: "text-[#4d3f77]",
        surface: "bg-[#faf8ff]",
        border: "border-[#e6dff2]",
        badge: "bg-[#efe9ff] text-[#4d3f77]",
      };
  }
}

/**
 * Attend la synchronisation Stripe de l'abonnement onboarding avec quelques nouvelles tentatives.
 *
 * @param {number} delayMs Durée d'attente avant la tentative suivante.
 * @returns {Promise<void>} Promesse résolue après le délai demandé.
 * @throws {never} Ne lève pas d'erreur directement.
 * @example
 * await waitForBillingSync(1200);
 */
function waitForBillingSync(delayMs: number): Promise<void> {
  if (delayMs <= 0) return Promise.resolve();
  return new Promise((resolve) => window.setTimeout(resolve, delayMs));
}

/**
 * Recharge le snapshot billing jusqu'à confirmation Stripe de l'onboarding.
 *
 * @param {Parameters<typeof loadBillingSnapshot>[0]} client Client Supabase front authentifié.
 * @param {Parameters<typeof loadBillingSnapshot>[1]} user Utilisateur connecté.
 * @param {readonly number[]} retryDelaysMs Délais cumulés entre les tentatives de lecture.
 * @returns {Promise<{ snapshot: BillingSnapshot | null; isReady: boolean }>} Snapshot le plus récent et indicateur de synchronisation réussie, y compris si le checkout est déjà marqué complété avant l'activation finale.
 * @throws {never} Ne lève pas d'erreur ; les échecs de lecture sont convertis en `snapshot: null`.
 * @example
 * const result = await loadOnboardingBillingSnapshotWithRetry(supabase, user, [0, 1200, 2400]);
 */
async function loadOnboardingBillingSnapshotWithRetry(
  client: Parameters<typeof loadBillingSnapshot>[0],
  user: Parameters<typeof loadBillingSnapshot>[1],
  retryDelaysMs: readonly number[],
): Promise<{ snapshot: BillingSnapshot | null; isReady: boolean }> {
  let lastSnapshot: BillingSnapshot | null = null;

  for (const delayMs of retryDelaysMs) {
    await waitForBillingSync(delayMs);
    lastSnapshot = await loadBillingSnapshot(client, user).catch(() => null);
    if (lastSnapshot && isOnboardingBillingStatus(lastSnapshot)) {
      return {
        snapshot: lastSnapshot,
        isReady: true,
      };
    }
  }

  return {
    snapshot: lastSnapshot,
    isReady: false,
  };
}

const ONBOARDING_BILLING_SYNC_RETRY_DELAYS_MS = [0, 1200, 2400] as const;

/**
 * Retourne le libellé compact affiché dans le récap pour l'état de synchronisation Stripe.
 *
 * @param {boolean} isBillingConfirmed Indique si Stripe a confirmé un abonnement actif/essai.
 * @returns {string} Message court prêt à afficher dans l'UI du récap.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getBillingSyncLabel(true);
 */
function getBillingSyncLabel(isBillingConfirmed: boolean): string {
  return isBillingConfirmed ? "Abonnement confirmé" : "Synchronisation Stripe en cours";
}

/**
 * Retourne le texte d'aide du récap selon l'état de synchronisation Stripe.
 *
 * @param {boolean} isBillingConfirmed Indique si Stripe a confirmé un abonnement actif/essai.
 * @returns {string} Texte d'accompagnement affiché à droite du récap.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getBillingSyncDescription(false);
 */
function getBillingSyncDescription(isBillingConfirmed: boolean): string {
  return isBillingConfirmed
    ? "Business validé, acquisition configurée, roue prête et abonnement confirmé."
    : "Le retour Stripe est bien reçu. Revyu termine la synchronisation avant l'ouverture du dashboard.";
}

/**
 * Retourne le texte du bouton final selon l'état Stripe.
 *
 * @param {boolean} isBillingConfirmed Indique si Stripe a confirmé un abonnement actif/essai.
 * @returns {string} Libellé du CTA final.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getFinalStepButtonLabel(false);
 */
function getFinalStepButtonLabel(isBillingConfirmed: boolean): string {
  return isBillingConfirmed ? "Accéder à Revyu" : "Vérifier l'activation puis accéder à Revyu";
}

/**
 * Retourne la microcopie d'état affichée sur les cartes plans.
 *
 * @param {boolean} isActive Indique si la carte est actuellement sélectionnée.
 * @returns {string} Texte court de statut.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getPlanCardStatusLabel(true);
 */
function getPlanCardStatusLabel(isActive: boolean): string {
  return isActive ? "Sélectionné pour Stripe Checkout" : "Cliquer pour sélectionner";
}

/**
 * Retourne le texte secondaire de la carte selon le plan courant.
 *
 * @param {BillingPlanOption} plan Plan premium courant.
 * @returns {string} Mention commerciale compacte adaptée à la carte.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getOnboardingPlanCaption(getBillingPlanOptions()[0]);
 */
function getOnboardingPlanCaption(plan: BillingPlanOption): string {
  switch (plan.code) {
    case "trial":
      return "7 jours d'essai, aucune carte bancaire requise. Passez à Silver ou Gold à tout moment.";
    case "monthly_intro":
      return "Cadence mensuelle souple avec remise de lancement.";
    case "yearly":
      return "Vision long terme pour stabiliser votre budget premium.";
    default:
      return "Checkout Stripe sécurisé puis retour sur le récap.";
  }
}

/**
 * Indique si le code de plan correspond au Bronze (essai gratuit sans CB).
 *
 * @param {BillingPlanCode} planCode Code de plan.
 * @returns {boolean} `true` pour le plan trial (Bronze).
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * isBronzePlanCode("trial"); // true
 */
function isBronzePlanCode(planCode: BillingPlanCode): boolean {
  return planCode === "trial";
}

/**
 * Formate les canaux sociaux renseignés pour le récapitulatif compact.
 *
 * @param {OnboardingDraft["social"]} social Brouillon des réseaux sociaux saisis.
 * @returns {string} Libellé prêt à afficher dans l'étape récap.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getConfiguredSocialChannelsLabel({ instagramUrl: "https://instagram.com/revyu", facebookUrl: "", tiktokUrl: "", tripadvisorUrl: "" });
 */
function getConfiguredSocialChannelsLabel(social: OnboardingDraft["social"]): string {
  const channels = [
    social.instagramUrl && "Instagram",
    social.facebookUrl && "Facebook",
    social.tiktokUrl && "TikTok",
    social.tripadvisorUrl && "Tripadvisor",
  ].filter(Boolean);

  return channels.join(" · ") || "Aucun canal complémentaire";
}

/**
 * Affiche l'onboarding premium initial avec des cartes plans étirées et un récap pleine largeur avant l'ouverture de l'espace admin.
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
  const stripeCallbackStatus = React.useMemo<StripeCallbackStatus>(() => {
    const value = new URLSearchParams(location.search).get("billing");
    return value === "success" || value === "cancelled" ? value : null;
  }, [location.search]);
  const stripeRequestedStep = React.useMemo(
    () => readOnboardingStripeStep(new URLSearchParams(location.search).get("step")),
    [location.search],
  );
  const stripeRequestedPlan = React.useMemo(
    () => parseBillingPlanCode(new URLSearchParams(location.search).get("plan")),
    [location.search],
  );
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
  const { pushToast } = useToast();
  const [context, setContext] = React.useState<OnboardingContext | null>(null);
  const [draft, setDraft] = React.useState<OnboardingDraft | null>(null);
  const [stepIndex, setStepIndex] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isBillingConfirmed, setIsBillingConfirmed] = React.useState(false);
  const [showEmailConfirmationBanner, setShowEmailConfirmationBanner] = React.useState<boolean>(
    (location.state as { emailJustConfirmed?: boolean } | null)?.emailJustConfirmed ?? false
  );

  React.useEffect(() => {
    if (!showEmailConfirmationBanner) return;
    const timer = setTimeout(() => {
      setShowEmailConfirmationBanner(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, [showEmailConfirmationBanner]);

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
    const supabaseClient = supabase;

    if (!isSupabaseConfigured || !supabaseClient) {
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
    setIsBillingConfirmed(false);

    loadOnboardingBootstrap(supabaseClient, user, window.localStorage, profile?.phone)
      .then(async (bootstrap) => {
        if (!active) return;
        if (!bootstrap) {
          setError("Impossible de préparer votre organisation premium.");
          return;
        }

        const nextDraft = stripeRequestedPlan ? { ...bootstrap.draft, billingPlan: stripeRequestedPlan } : bootstrap.draft;
        const firstIncompleteStepIndex = getFirstIncompleteStepIndex(nextDraft);
        let nextStepIndex = firstIncompleteStepIndex >= 4 ? 4 : firstIncompleteStepIndex;
        let nextBillingConfirmed = false;

        // After Stripe payment success, jump to requested step or default to summary (step 5)
        if (stripeCallbackStatus === "success") {
          if (stripeRequestedStep === "summary") {
            nextStepIndex = 5;
          } else if (stripeRequestedStep === "plans") {
            nextStepIndex = 4;
          } else if (firstIncompleteStepIndex >= 4) {
            nextStepIndex = 5;
          }
          const billingSync = await loadOnboardingBillingSnapshotWithRetry(supabaseClient, user, [0]);
          nextBillingConfirmed = billingSync.isReady;
        }

        setContext(bootstrap.context);
        setDraft(nextDraft);
        setStepIndex(nextStepIndex);
        setIsBillingConfirmed(nextBillingConfirmed);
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
  }, [isProfileLoading, profile?.phone, stripeCallbackStatus, stripeRequestedPlan, stripeRequestedStep, user]);

  React.useEffect(() => {
    if (!draft || !context || !user) return;
    writePersistedOnboardingDraft(window.localStorage, user.id, context, draft);
  }, [context, draft, user]);

  React.useEffect(() => {
    if (isBootstrapping) return;
    if (stepIndex < 4) return;
    if (stripeCallbackStatus === "cancelled") {
      setError("L'activation a été annulée. Choisissez un plan Bronze (sans CB) ou Silver / Gold pour reprendre.");
      setStepIndex(4);
      return;
    }
    if (stripeCallbackStatus === "success") {
      setError(null);
    }
  }, [isBootstrapping, stepIndex, stripeCallbackStatus]);

  React.useEffect(() => {
    if (isBootstrapping) return;
    if (stepIndex !== 5) return;
    if (stripeCallbackStatus !== "success") return;
    if (isBillingConfirmed) return;
    if (!supabase || !user) return;

    let active = true;

    loadOnboardingBillingSnapshotWithRetry(supabase, user, [0, 1800])
      .then((result) => {
        if (!active || !result.isReady) return;
        setIsBillingConfirmed(true);
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [isBillingConfirmed, isBootstrapping, stepIndex, stripeCallbackStatus, user]);

  // Auto-redirect to dashboard after billing confirmation (Bronze or Stripe)
  React.useEffect(() => {
    if (!isBillingConfirmed || stepIndex !== 5 || isBootstrapping || isProfileLoading) return;
    const timer = setTimeout(async () => {
      // Refresh profile one last time to ensure onboarding_completed_at is set before redirect
      await refreshProfile();
      navigate(redirectPath, { replace: true });
    }, 1500);
    return () => clearTimeout(timer);
  }, [isBillingConfirmed, stepIndex, isBootstrapping, isProfileLoading, navigate, redirectPath, refreshProfile]);

  const stepProgress = ((stepIndex + 1) / STEPS.length) * 100;
  const totalProbability = React.useMemo(
    () => (draft?.wheel.prizes ?? []).reduce((sum, prize) => sum + (Number.isFinite(prize.probability) ? prize.probability : 0), 0),
    [draft?.wheel.prizes],
  );
  const selectedPlan = React.useMemo(
    () => billingPlans.find((plan) => plan.code === draft?.billingPlan) ?? billingPlans[0],
    [billingPlans, draft?.billingPlan],
  );
  const socialChannelsLabel = React.useMemo(
    () => (draft ? getConfiguredSocialChannelsLabel(draft.social) : "Aucun canal complémentaire"),
    [draft],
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

  /**
   * Sélectionne un plan premium sans lancer immédiatement Stripe Checkout.
   *
   * @param {BillingPlanCode} planCode Code du plan retenu dans les cartes alignées.
   * @returns {void}
   * @throws {never} Ne lève pas d'erreur ; les échecs de persistance locale sont ignorés.
   * @example
   * handlePlanSelection("monthly_intro");
   */
  const handlePlanSelection = (planCode: BillingPlanCode) => {
    setDraft((current) => (current ? { ...current, billingPlan: planCode } : current));
    writeBillingPlanPreference(window.localStorage, planCode);
    setError(null);
  };

  /**
   * Valide le plan choisi à l'étape "Plans" : démarre l'essai Bronze sans Stripe
   * (aucune carte bancaire demandée) ou ouvre Stripe Checkout pour Silver / Gold.
   *
   * @param {BillingPlanCode} planCode Code du plan premium confirmé par l'utilisateur.
   * @returns {Promise<void>}
   * @throws {never} Les erreurs réseau sont capturées puis affichées dans l'interface.
   * @example
   * await handlePlanCheckout("yearly");
   */
  const handlePlanCheckout = async (planCode: BillingPlanCode) => {
    if (!session?.access_token) {
      setError("Session expirée. Reconnectez-vous pour choisir votre abonnement.");
      return;
    }

    handlePlanSelection(planCode);
    setIsSubmitting(true);

    try {
      if (planCode === "trial") {
        const result = await startBronzeTrial(session.access_token);
        setIsBillingConfirmed(true);
        pushToast({
          tone: "success",
          message: `Bronze activé : 7 jours d'essai offerts, sans carte bancaire. Expire le ${new Date(result.bronzeTrialEndsAt).toLocaleDateString("fr-FR")}.`,
        });
        setStepIndex(5);
        setIsSubmitting(false);
        // Refresh profile to update onboarding_completed_at before redirect
        await refreshProfile();
        return;
      }

      const result = await createCheckoutSession(session.access_token, {
        plan: planCode,
        returnPath: buildOnboardingBillingPath("summary", planCode),
        cancelPath: buildOnboardingBillingPath("plans", planCode),
      });

      window.location.assign(result.url);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Impossible d'activer votre plan.");
      setIsSubmitting(false);
    }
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

      if (stepIndex === 4) {
        throw new Error("Sélectionnez un plan puis cliquez sur Valider pour finaliser votre activation.");
      }

      const billingSync = await loadOnboardingBillingSnapshotWithRetry(
        supabase,
        user,
        isBillingConfirmed ? [0] : ONBOARDING_BILLING_SYNC_RETRY_DELAYS_MS,
      );
      if (!billingSync.isReady) {
        throw new Error("Le retour Stripe est bien reçu, mais la synchronisation de l'abonnement n'est pas encore terminée. Réessayez dans quelques secondes.");
      }
      setIsBillingConfirmed(true);

      const nextSnapshot = await finalizeOnboarding(supabase, window.localStorage, context, draft, user.id);
      setContext({ ...context, snapshot: nextSnapshot, gameId: nextSnapshot.gameId });
      writeBillingPlanPreference(window.localStorage, draft.billingPlan);
      clearPersistedOnboardingDraft(window.localStorage, user.id, context);

      try {
        await refreshProfile();
      } catch (refreshError) {
        console.error("Erreur lors de refreshProfile:", refreshError);
      }

      console.log("Navigation vers:", redirectPath);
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
      <div className="min-h-screen bg-[#FDF1E6] flex items-center justify-center">
        <img
          src="/icons/ninalogo-head.png"
          alt="Nina"
          className="mx-auto h-auto w-[140px] object-contain animate-vibrate"
        />
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-[#F5EFE7] p-3 md:p-4">
      <div className="mx-auto flex h-[calc(100vh-1.5rem)] max-w-7xl flex-col gap-4 overflow-hidden rounded-[36px] border border-[#E8DFD4] bg-white p-4 shadow-[0_40px_120px_rgba(92,46,46,0.18)] md:flex-row md:p-5">
        <aside className="w-full shrink-0 rounded-[28px] bg-gradient-to-br from-[#8B4545] via-[#7A3A3A] to-[#5C2E2E] p-5 text-white md:w-[300px]">
          <div className="mb-6">
            <img src="/icons/ninalogo-png.png" alt="Nina" className="h-12 w-auto object-contain drop-shadow-lg" />
            <p className="mt-4 text-sm leading-6 text-white/80">
              Finalisez maintenant l'activation premium pour débloquer votre tableau de bord admin, même pendant le bypass temporaire de la vérification téléphone.
            </p>
          </div>

          <Progress className="mb-3 h-2 bg-white/20 [&>div]:bg-white" value={stepProgress} />
          <p className="mb-6 text-xs uppercase tracking-[0.32em] text-white/70">
            Étape {stepIndex + 1} / {STEPS.length}
          </p>

          <div className="space-y-2.5">
            {STEPS.map((step, index) => {
              const isActive = stepIndex === index;
              const isDone = stepIndex > index;

              return (
                <div
                  key={step.id}
                  className={`rounded-[20px] border px-4 py-3 transition-all duration-200 ${
                    isActive ? "border-white/40 bg-white/15" : "border-white/10 bg-white/5"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                        isDone ? "bg-white text-[#5C2E2E]" : isActive ? "bg-white text-[#5C2E2E]" : "bg-white/10 text-white/80"
                      }`}
                    >
                      {isDone ? <CheckCircle2Icon className="h-4 w-4" /> : index + 1}
                    </div>
                    <div>
                      <p className="font-medium text-white">{step.title}</p>
                      <p className="mt-1 text-sm leading-5 text-white/70">{step.subtitle}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        <main className="flex min-h-0 flex-1 flex-col rounded-[28px] bg-white p-4 md:p-6">
          {showEmailConfirmationBanner && (
            <div className="mb-4 flex items-center justify-between gap-4 rounded-[18px] border border-emerald-200 bg-emerald-50 px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100">
                  <span className="text-lg font-bold text-emerald-600">✓</span>
                </div>
                <p className="text-sm font-medium text-emerald-700">Votre adresse e-mail a été confirmée avec succès!</p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmailConfirmationBanner(false)}
                className="text-emerald-600 hover:text-emerald-700 transition"
                aria-label="Fermer le message"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.32em] text-[#7b7396]">Activation premium</p>
              <h1 className="mt-2 text-3xl font-semibold text-[#1f1838]">{STEPS[stepIndex]?.title}</h1>
              <p className="mt-2 text-sm leading-6 text-[#625c7d]">{STEPS[stepIndex]?.subtitle}</p>
            </div>
            <div className="rounded-full bg-white px-4 py-2 text-xs font-medium text-[#5c5477] shadow-sm">
              Ouverture de l'accès administrateur après validation finale
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col rounded-[28px] border border-white bg-white p-5 shadow-[0_24px_60px_rgba(62,42,120,0.08)] md:p-6">
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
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
                    className="w-full rounded-[18px] border border-[#ece4f8] bg-[#791f1d] px-4 py-3 text-sm text-[#f4e8d7] outline-none transition placeholder:text-[#f4e8d7]/60 focus:border-[#c4bad9] focus:bg-[#791f1d]"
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
                    className="w-full rounded-[18px] border border-[#ece4f8] bg-[#791f1d] px-4 py-3 text-sm text-[#f4e8d7] outline-none transition placeholder:text-[#f4e8d7]/60 focus:border-[#c4bad9] focus:bg-[#791f1d]"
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
                    className="w-full rounded-[18px] border border-[#ece4f8] bg-[#791f1d] px-4 py-3 text-sm text-[#f4e8d7] outline-none transition placeholder:text-[#f4e8d7]/60 focus:border-[#c4bad9] focus:bg-[#791f1d]"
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
                    className="w-full rounded-[18px] border border-[#ece4f8] bg-[#791f1d] px-4 py-3 text-sm text-[#f4e8d7] outline-none transition placeholder:text-[#f4e8d7]/60 focus:border-[#c4bad9] focus:bg-[#791f1d]"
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
                    className="w-full rounded-[18px] border border-[#ece4f8] bg-[#791f1d] px-4 py-3 text-sm text-[#f4e8d7] outline-none transition placeholder:text-[#f4e8d7]/60 focus:border-[#c4bad9] focus:bg-[#791f1d]"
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
                      className="w-full rounded-[18px] border border-[#ece4f8] bg-[#791f1d] px-4 py-3 text-sm text-[#f4e8d7] outline-none transition placeholder:text-[#f4e8d7]/60 focus:border-[#c4bad9] focus:bg-[#791f1d]"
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
                      className="w-full rounded-[18px] border border-[#ece4f8] bg-[#791f1d] px-4 py-3 text-sm text-[#f4e8d7] outline-none transition placeholder:text-[#f4e8d7]/60 focus:border-[#c4bad9] focus:bg-[#791f1d]"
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
                      className="w-full rounded-[18px] border border-[#ece4f8] bg-[#791f1d] px-4 py-3 text-sm text-[#f4e8d7] outline-none transition placeholder:text-[#f4e8d7]/60 focus:border-[#c4bad9] focus:bg-[#791f1d]"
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
              <div className="flex h-full min-h-0 flex-col gap-6 pt-6 md:pt-10">
                <div className="max-w-3xl">
                  <p className="text-xs uppercase tracking-[0.32em] text-[#7b7396]">Étape Plans</p>
                  <h2 className="mt-3 text-2xl font-semibold text-[#1f1838]">Choisissez votre plan</h2>
                  <p className="mt-2 text-sm leading-6 text-[#625c7d]">
                    Bronze démarre votre essai <strong>sans carte bancaire</strong>. Silver et Gold ouvrent Stripe Checkout au clic sur Valider.
                  </p>
                </div>

                <div data-testid="onboarding-plans-grid" className="grid flex-1 items-stretch gap-4 md:grid-cols-3">
                  {billingPlans.map((plan) => {
                    const isActive = draft.billingPlan === plan.code;
                    const styles = getOnboardingPlanStyles(plan.code);
                    const tierLabel = getOnboardingPlanTier(plan.code);
                    const isBronze = isBronzePlanCode(plan.code);
                    return (
                      <button
                        key={plan.code}
                        data-testid={`onboarding-plan-card-${plan.code}`}
                        type="button"
                        onClick={() => handlePlanSelection(plan.code)}
                        aria-pressed={isActive}
                        aria-label={isBronze ? `${tierLabel} — sans carte bancaire, 7 jours d'essai` : tierLabel}
                        disabled={isSubmitting}
                        className={`flex h-full min-h-[340px] flex-col rounded-[28px] border p-5 text-left transition ${
                          isActive
                            ? "border-[#2a2146] bg-[#2a2146] text-white shadow-[0_22px_48px_rgba(42,33,70,0.18)]"
                            : `${styles.border} ${styles.surface} text-[#2d2448] hover:border-[#c4bad9] hover:bg-white`
                        } disabled:cursor-not-allowed disabled:opacity-70`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span
                            className={`rounded-full px-3 py-1 text-[14px] font-semibold ${
                              isActive ? "bg-white/14 text-white" : styles.badge
                            }`}
                          >
                            {tierLabel}
                          </span>
                          <div className="flex items-center gap-2">
                            {isBronze ? (
                              <span
                                data-testid="onboarding-plan-no-card-badge"
                                className={`rounded-full border px-3 py-1 text-[14px] font-bold uppercase tracking-[0.12em] ${
                                  isActive
                                    ? "border-emerald-200/60 bg-emerald-200/20 text-emerald-50"
                                    : "border-emerald-300 bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                Sans CB
                              </span>
                            ) : null}
                            <span
                              className={`rounded-full px-3 py-1 text-[14px] font-medium ${
                                isActive ? "border border-white/10 bg-white/10 text-white/80" : "border border-transparent bg-white/70 text-[#7a7293]"
                              }`}
                            >
                              {plan.badge}
                            </span>
                          </div>
                        </div>

                        <div className="mt-8">
                          <p className={`text-3xl font-semibold ${isActive ? "text-white" : styles.accent}`}>{tierLabel}</p>
                          <p className={`mt-3 text-sm font-medium ${isActive ? "text-white/84" : "text-[#2d2448]"}`}>{plan.label}</p>
                          <p className={`mt-3 text-sm leading-6 ${isActive ? "text-white/74" : "text-[#625c7d]"}`}>
                            {getOnboardingPlanCaption(plan)}
                          </p>
                        </div>

                        <div className="mt-auto pt-12">
                          <div className="flex items-center justify-between gap-3">
                            <span className={`text-[14px] font-medium uppercase tracking-[0.24em] ${isActive ? "text-white/62" : "text-[#8c84a6]"}`}>
                              Plan
                            </span>
                            <span className={`text-[14px] font-medium ${isActive ? "text-white/70" : "text-[#7a7293]"}`}>
                              {isActive ? "Sélectionné" : "Disponible"}
                            </span>
                          </div>
                          <p className={`mt-3 text-lg font-semibold ${isActive ? "text-white" : "text-[#1f1838]"}`}>{plan.priceLabel}</p>
                          <p className={`mt-3 text-xs leading-5 ${isActive ? "text-white/80" : "text-[#7b7396]"}`}>
                            {isActive
                              ? isBronze
                                ? "Valider pour activer Bronze (sans CB)"
                                : "Valider pour ouvrir Stripe Checkout"
                              : "Cliquer pour sélectionner"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {stepIndex === 5 ? (
              <div className="flex h-full min-h-0 flex-col gap-4">
                <div className="rounded-[24px] border border-emerald-200 bg-[linear-gradient(135deg,#e9fff5_0%,#ffffff_100%)] p-5">
                  <p className="text-xs uppercase tracking-[0.32em] text-emerald-700">
                    {isBronzePlanCode(selectedPlan.code) ? "Activation Bronze" : "Retour Stripe"}
                  </p>
                  <h2 className="mt-3 text-2xl font-semibold text-[#1f1838]">
                    {stripeCallbackStatus === "success" && isBillingConfirmed ? "Abonnement confirmé" : "Finalisez votre activation"}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[#5d5675]">
                    Votre plan <span className="font-semibold text-[#1f1838]">{getOnboardingPlanTier(selectedPlan.code)}</span> est prêt.
                    Le récap reste compact pour clôturer l'activation puis ouvrir le dashboard.
                  </p>
                </div>

                <div
                  data-testid="onboarding-billing-sync-card"
                  className={`rounded-[22px] border p-4 ${isBillingConfirmed ? "border-[#dff2e7] bg-[#f5fdf8]" : "border-[#efe5bf] bg-[#fff9e9]"}`}
                >
                  <p className={`text-sm font-semibold ${isBillingConfirmed ? "text-[#24613f]" : "text-[#8a6512]"}`}>{getBillingSyncLabel(isBillingConfirmed)}</p>
                  <p className={`mt-2 text-sm ${isBillingConfirmed ? "text-[#4a6a58]" : "text-[#7b631f]"}`}>{getBillingSyncDescription(isBillingConfirmed)}</p>
                  <p className="mt-3 text-xs leading-5 text-[#64816f]">
                    {isBronzePlanCode(selectedPlan.code)
                      ? "Bronze est activé sans carte bancaire : vous accédez directement à votre espace."
                      : "Le callback Stripe vous ramène bien sur l'étape 6 avant l'ouverture de l'espace admin."}
                  </p>
                </div>

                <div data-testid="onboarding-summary-grid" className="grid w-full flex-1 gap-3 md:grid-cols-2">
                  <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-4">
                    <p className="text-sm font-semibold text-[#2d2448]">Établissement</p>
                    <p className="mt-3 text-sm text-[#61597a]">{draft.business.name}</p>
                    <p className="mt-1 text-sm text-[#61597a]">{draft.business.address}</p>
                    <p className="mt-1 text-sm text-[#61597a]">{draft.business.phone}</p>
                  </div>
                  <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-4">
                    <p className="text-sm font-semibold text-[#2d2448]">Acquisition</p>
                    <p className="mt-3 break-all text-sm text-[#61597a]">{draft.google.reviewUrl || draft.google.placeId}</p>
                    <p className="mt-3 text-sm text-[#61597a]">{socialChannelsLabel}</p>
                  </div>
                  <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-4">
                    <p className="text-sm font-semibold text-[#2d2448]">Roue premium</p>
                    <p className="mt-3 text-sm text-[#61597a]">Probabilité sans gain : {draft.wheel.lossProbabilityPct}%</p>
                    <p className="mt-1 text-sm text-[#61597a]">Gains configurés : {draft.wheel.prizes.length}</p>
                    <p className="mt-1 text-sm text-[#61597a]">Probabilité totale : {formatProbabilityTotal(totalProbability)}</p>
                  </div>
                  <div className="rounded-[22px] border border-[#ede6f9] bg-[#faf8ff] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#2d2448]">Plan retenu</p>
                        <p className="mt-2 text-sm text-[#61597a]">{selectedPlan.label}</p>
                      </div>
                      <span className="rounded-full bg-[#efe9ff] px-3 py-1 text-[14px] font-semibold text-[#4d3f77]">
                        {selectedPlan.badge}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-[#61597a]">{selectedPlan.priceLabel}</p>
                    <p className="mt-1 text-sm text-[#61597a]">{selectedPlan.description}</p>
                  </div>
                </div>
              </div>
            ) : null}
            </div>
          </div>

          {error ? (
            <div className="mt-5 rounded-[18px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          <div className="mt-4 flex flex-col-reverse items-stretch justify-between gap-3 md:flex-row md:items-center">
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
              onClick={stepIndex === 4 ? () => void handlePlanCheckout(selectedPlan.code) : handleNext}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#791f1d] px-6 py-3 text-sm font-medium text-[#f4e8d7] transition hover:bg-[#5C2E2E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? stepIndex === 4
                  ? "Activation..."
                  : "Enregistrement..."
                : stepIndex === 4
                  ? isBronzePlanCode(selectedPlan.code)
                    ? "Activer Bronze (sans CB)"
                    : "Procéder au paiement"
                  : stepIndex === 5
                    ? getFinalStepButtonLabel(isBillingConfirmed)
                    : "Continuer"}
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        </main>
      </div>
    </div>
  );
};
