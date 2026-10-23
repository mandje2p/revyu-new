import React from "react";
import { CheckCircle2Icon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, Trash2Icon, XIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { GooglePlaceSearchInput } from "../components/GooglePlaceSearchInput";
import { Button, Field, Input, PhoneWheelPreview, SegmentedControl, Select, Tag, Toggle } from "../components/nina";
import { useAuth } from "../hooks/useAuth";
import { sendVerificationEmailOnce } from "../lib/verificationEmail";
import {
  createCheckoutSession,
  getBillingPlanOptions,
  getBillingPlanOption,
  isComingSoonFeature,
  formatAed,
  planCodeFor,
  type BillingCycle,
  isOnboardingBillingStatus,
  loadBillingSnapshot,
  syncCheckoutSession,
  parseBillingPlanCode,
  writeBillingPlanPreference,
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
import { isDbConfigured, db } from "../lib/dbClient";
import { GOOGLE_REVIEW_LINK_PLACEHOLDER, GoogleReviewLinkGuide } from "../components/GoogleReviewLinkGuide";
import { balanceProbabilities, fillLastTo100 } from "../lib/probabilities";
import {
  AUTH_ALIAS_PATH,
  AUTH_CALLBACK_PATH,
  AUTH_ENTRY_PATH,
  LANDING_PATH,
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
    subtitle: "Démarrez l'essai gratuit, ou choisissez Starter ou Pro, au mois ou à l'année.",
  },
  { id: "summary", title: "Récap", subtitle: "Vérifiez votre activation puis accédez à votre espace Nina." },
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

/** Nom de la formule affiché dans l'onboarding (« Essai gratuit », « Starter », « Pro »). */
function getOnboardingPlanTier(planCode: BillingPlanCode): string {
  return getBillingPlanOption(planCode).tierLabel;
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
 * @param {Parameters<typeof loadBillingSnapshot>[0]} client Client de données front authentifié.
 * @param {Parameters<typeof loadBillingSnapshot>[1]} user Utilisateur connecté.
 * @param {readonly number[]} retryDelaysMs Délais cumulés entre les tentatives de lecture.
 * @returns {Promise<{ snapshot: BillingSnapshot | null; isReady: boolean }>} Snapshot le plus récent et indicateur de synchronisation réussie, y compris si le checkout est déjà marqué complété avant l'activation finale.
 * @throws {never} Ne lève pas d'erreur ; les échecs de lecture sont convertis en `snapshot: null`.
 * @example
 * const result = await loadOnboardingBillingSnapshotWithRetry(db, user, [0, 1200, 2400]);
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
    : "Le retour Stripe est bien reçu. Nina termine la synchronisation avant l'ouverture du dashboard.";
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
  return isBillingConfirmed ? "Accéder à Nina" : "Vérifier l'activation puis accéder à Nina";
}


/**
 * Indique si le code de plan correspond à l'essai gratuit.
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
  const stripeSessionId = React.useMemo(() => new URLSearchParams(location.search).get("session_id"), [location.search]);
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
          LANDING_PATH,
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
  /** Relit la session Stripe côté serveur (rattrape un webhook en retard ou absent). Ne lève jamais. */
  const syncStripeReturn = React.useCallback(async () => {
    if (stripeCallbackStatus !== "success" || !session?.access_token) return;
    await syncCheckoutSession(session.access_token, stripeSessionId).catch((syncError) =>
      console.error("Synchronisation Stripe au retour :", syncError),
    );
  }, [session?.access_token, stripeCallbackStatus, stripeSessionId]);
  // Lu par l'effet de chargement sans le relancer quand la session se rafraîchit.
  const syncStripeReturnRef = React.useRef(syncStripeReturn);
  syncStripeReturnRef.current = syncStripeReturn;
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
    const dataClient = db;

    if (!isDbConfigured || !dataClient) {
      setError("Base de données indisponible. Impossible de lancer l'onboarding.");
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

    loadOnboardingBootstrap(dataClient, user, window.localStorage, profile?.phone)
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
          // Retour de Stripe : relit le paiement chez Stripe sans attendre le webhook.
          await syncStripeReturnRef.current();
          const billingSync = await loadOnboardingBillingSnapshotWithRetry(dataClient, user, [0]);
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
      setError("L'activation a été annulée. Choisissez l'essai gratuit, Starter ou Pro pour reprendre.");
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
    if (!db || !user) return;

    let active = true;

    syncStripeReturn()
      .then(() => loadOnboardingBillingSnapshotWithRetry(db, user, [0, 1800]))
      .then((result) => {
        if (!active || !result.isReady) return;
        setIsBillingConfirmed(true);
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [isBillingConfirmed, isBootstrapping, stepIndex, stripeCallbackStatus, syncStripeReturn, user]);


  const stepProgress = ((stepIndex + 1) / STEPS.length) * 100;
  const wheelPreviewSnapshot = React.useMemo(
    () =>
      context && draft
        ? {
            ...context.snapshot,
            prizes: draft.wheel.prizes.filter((prize) => prize.name.trim()),
            wheel: { ...context.snapshot.wheel, lossProbabilityPct: draft.wheel.lossProbabilityPct },
          }
        : null,
    [context, draft],
  );

  const totalProbability = React.useMemo(
    () => (draft?.wheel.prizes ?? []).reduce((sum, prize) => sum + (Number.isFinite(prize.probability) ? prize.probability : 0), 0),
    [draft?.wheel.prizes],
  );
  const selectedPlan = React.useMemo(
    () => billingPlans.find((plan) => plan.code === draft?.billingPlan) ?? billingPlans[0],
    [billingPlans, draft?.billingPlan],
  );
  // Cadence affichée par le toggle Mensuel / Annuel (l'essai gratuit n'en a pas).
  const [billingCycle, setBillingCycle] = React.useState<BillingCycle>("month");
  React.useEffect(() => {
    if (selectedPlan.tier !== "trial") setBillingCycle(selectedPlan.interval);
  }, [selectedPlan.tier, selectedPlan.interval]);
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

  /** Le total des gains reste à 100 % : le dernier gain (ou l'avant-dernier) complète automatiquement. */
  const setPrizeProbability = (prizeIndex: number, value: number) => {
    setDraft((current) =>
      current ? { ...current, wheel: { ...current.wheel, prizes: balanceProbabilities(current.wheel.prizes, prizeIndex, value) } } : current,
    );
  };

  const removePrize = (prizeIndex: number) => {
    setDraft((current) => {
      if (!current) return current;
      const nextPrizes = fillLastTo100(current.wheel.prizes.filter((_, index) => index !== prizeIndex));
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
   * handlePlanSelection("starter_monthly");
   */
  const handlePlanSelection = (planCode: BillingPlanCode) => {
    setDraft((current) => (current ? { ...current, billingPlan: planCode } : current));
    writeBillingPlanPreference(window.localStorage, planCode);
    setError(null);
  };

  /**
   * Valide le plan choisi à l'étape "Plans" : démarre l'essai gratuit sans Stripe
   * (aucune carte bancaire demandée) ou ouvre Stripe Checkout pour Starter / Pro.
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
    if (!draft || !context || !db || !user) return;

    setError(null);
    setIsSubmitting(true);

    try {
      if (stepIndex === 0) {
        if (!isBusinessStepComplete(draft.business)) {
          throw new Error("Complétez le nom, l'adresse, le téléphone et la langue par défaut.");
        }
        await persistBusinessStep(db, context, draft.business);
        setStepIndex(1);
        return;
      }

      if (stepIndex === 1) {
        const nextGoogle = {
          ...draft.google,
          // Seul le « Lien de l'avis » collé par l'établissement est enregistré (jamais un lien généré).
          reviewUrl: draft.google.reviewUrl.trim(),
        };
        if (!isGoogleStepComplete(nextGoogle)) {
          throw new Error("Ajoutez un Google Place ID ou une URL d'avis Google.");
        }
        await persistGoogleStep(db, context, nextGoogle);
        setDraft((current) => (current ? { ...current, google: nextGoogle } : current));
        setStepIndex(2);
        return;
      }

      if (stepIndex === 2) {
        if (!isSocialStepComplete(draft.social)) {
          throw new Error("Renseignez au moins un réseau social ou un lien Tripadvisor.");
        }
        await persistSocialStep(db, context, draft.social);
        setStepIndex(3);
        return;
      }

      if (stepIndex === 3) {
        if (!isWheelStepComplete(draft.wheel)) {
          throw new Error("Ajoutez au moins un gain valide avec un nom, une probabilité et un stock cohérent.");
        }
        const nextSnapshot = await persistWheelStep(db, window.localStorage, context, draft.wheel);
        setContext({ ...context, snapshot: nextSnapshot, gameId: nextSnapshot.gameId });
        setStepIndex(4);
        return;
      }

      if (stepIndex === 4) {
        throw new Error("Sélectionnez un plan puis cliquez sur Valider pour finaliser votre activation.");
      }

      if (!isBillingConfirmed) await syncStripeReturn();
      const billingSync = await loadOnboardingBillingSnapshotWithRetry(
        db,
        user,
        isBillingConfirmed ? [0] : ONBOARDING_BILLING_SYNC_RETRY_DELAYS_MS,
      );
      if (!billingSync.isReady) {
        throw new Error("Le retour Stripe est bien reçu, mais la synchronisation de l'abonnement n'est pas encore terminée. Réessayez dans quelques secondes.");
      }
      setIsBillingConfirmed(true);

      const nextSnapshot = await finalizeOnboarding(db, window.localStorage, context, draft, user.id);
      setContext({ ...context, snapshot: nextSnapshot, gameId: nextSnapshot.gameId });
      writeBillingPlanPreference(window.localStorage, draft.billingPlan);
      clearPersistedOnboardingDraft(window.localStorage, user.id, context);

      if (!user.emailVerified) {
        await sendVerificationEmailOnce(user.id).catch((emailError) =>
          console.error("Erreur lors de l'envoi du mail de confirmation:", emailError),
        );
      }

      try {
        await refreshProfile();
      } catch (refreshError) {
        console.error("Erreur lors de refreshProfile:", refreshError);
      }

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
      <div className="flex min-h-screen items-center justify-center bg-nina-bg">
        <img src="/icons/ninalogo-head.png" alt="Nina" className="mx-auto h-auto w-[140px] object-contain animate-vibrate" />
      </div>
    );
  }

  const setBusiness = (patch: Partial<OnboardingDraft["business"]>) =>
    setDraft((current) => (current ? { ...current, business: { ...current.business, ...patch } } : current));


  return (
    <div className="nina-scope min-h-screen bg-nina-bg p-3 md:h-[calc(100dvh-var(--imp-bar))] md:min-h-0 md:overflow-hidden md:p-4">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 md:h-full md:flex-row">
        {/* Colonne gauche : marque + étapes */}
        {/* Mobile : bandeau compact pour laisser les champs visibles */}
        <div className="flex shrink-0 flex-col gap-2.5 rounded-[22px] bg-nina-bordeaux px-4 py-3 text-nina-card md:hidden">
          <div className="flex items-center justify-between gap-3">
            <img src="/icons/ninalogo-png.png" alt="Nina" className="h-7 w-auto object-contain" />
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-nina-tint/80">
              Étape {stepIndex + 1} / {STEPS.length}
            </p>
          </div>
          <div className="flex items-center gap-1.5" aria-label={`Étape ${stepIndex + 1} sur ${STEPS.length} : ${STEPS[stepIndex]?.title ?? ""}`}>
            {STEPS.map((step, index) => (
              <span
                key={step.id}
                className={`h-1.5 flex-1 rounded-full transition-colors ${index <= stepIndex ? "bg-nina-card" : "bg-white/15"}`}
              />
            ))}
          </div>
        </div>

        <aside className="hidden w-[300px] shrink-0 flex-col overflow-y-auto rounded-[28px] bg-nina-bordeaux p-6 text-nina-card md:flex">
          <img src="/icons/ninalogo-png.png" alt="Nina" className="h-12 w-auto self-start object-contain" />
          <p className="mt-4 text-[14px] leading-relaxed text-nina-tint">
            Quelques étapes pour configurer votre établissement et lancer votre premier jeu.
          </p>

          <div className="mt-6">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-nina-card transition-all duration-500" style={{ width: `${stepProgress}%` }} />
            </div>
            <p className="mt-2 text-[12px] font-bold uppercase tracking-[0.18em] text-nina-tint/80">
              Étape {stepIndex + 1} / {STEPS.length}
            </p>
          </div>

          <ol className="mt-5 flex flex-col gap-1.5">
            {STEPS.map((step, index) => {
              const isActive = stepIndex === index;
              const isDone = stepIndex > index;
              return (
                <li
                  key={step.id}
                  className={`flex items-center gap-3 rounded-[20px] px-3 py-2.5 transition-colors ${isActive ? "bg-nina-card text-nina-bordeaux" : "text-nina-tint"}`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-bold ${
                      isActive ? "bg-nina-bordeaux text-nina-card" : isDone ? "bg-nina-card text-nina-bordeaux" : "bg-white/10 text-nina-tint"
                    }`}
                  >
                    {isDone ? <CheckIcon className="h-4 w-4" strokeWidth={3} /> : index + 1}
                  </span>
                  <span className="text-[15px] font-bold">{step.title}</span>
                </li>
              );
            })}
          </ol>
        </aside>

        {/* Colonne droite : étape courante */}
        <main className="flex min-h-0 flex-1 flex-col rounded-[28px] bg-nina-card p-5 md:p-8">
          {showEmailConfirmationBanner && (
            <div className="mb-4 flex items-center justify-between gap-4 rounded-[20px] bg-nina-sage-bg px-4 py-3 text-nina-sage-ink">
              <div className="flex items-center gap-3 text-[14px] font-bold">
                <CheckCircle2Icon className="h-5 w-5" strokeWidth={2.5} />
                Votre adresse e-mail a été confirmée avec succès !
              </div>
              <button
                type="button"
                onClick={() => setShowEmailConfirmationBanner(false)}
                className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/50"
                aria-label="Fermer le message"
              >
                <XIcon className="h-4 w-4" strokeWidth={2.75} />
              </button>
            </div>
          )}

          <div key={stepIndex} className="nina-reveal mb-5">
            <div className="text-[13px] font-bold text-nina-bordeaux">Activation</div>
            <h1 className="mt-1 font-display text-[32px] font-normal leading-tight sm:text-[40px]">{STEPS[stepIndex]?.title}</h1>
            <p className="mt-1 text-[15px] text-nina-muted">{STEPS[stepIndex]?.subtitle}</p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {stepIndex === 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Nom de l'établissement" htmlFor="business-name" className="md:col-span-2">
                  <Input id="business-name" value={draft.business.name} onChange={(event) => setBusiness({ name: event.target.value })} placeholder="Ex : Café Nina République" />
                </Field>
                <Field className="md:col-span-2">
                  <GooglePlaceSearchInput
                    id="business-address"
                    label="Adresse"
                    placeholder="Recherchez votre établissement..."
                    placeId={draft.google.placeId}
                    onPlaceIdChange={(placeId, address) => {
                      setDraft((current) =>
                        current ? {
                          ...current,
                          google: { ...current.google, placeId },
                          business: { ...current.business, address: address || current.business.address }
                        } : current
                      );
                    }}
                  />
                </Field>
                <Field label="Téléphone public" htmlFor="business-phone">
                  <Input id="business-phone" value={draft.business.phone} onChange={(event) => setBusiness({ phone: event.target.value })} placeholder="+33 6 12 34 56 78" />
                </Field>
                <Field label="Langue par défaut" htmlFor="business-language">
                  <Select
                    id="business-language"
                    value={draft.business.defaultLanguage}
                    onChange={(event) => setBusiness({ defaultLanguage: event.target.value as OnboardingDraft["business"]["defaultLanguage"] })}
                  >
                    <option value="fr">🇫🇷 Français</option>
                    <option value="en">🇺🇸 English</option>
                    <option value="es">🇪🇸 Español</option>
                  </Select>
                </Field>
              </div>
            ) : null}

            {stepIndex === 1 ? (
              <div className="flex flex-col gap-4">
                <div className="rounded-[20px] bg-nina-sand px-4 py-3 text-[14px] leading-relaxed text-nina-ink">
                  Recherchez votre établissement, puis récupérez votre « Lien de l'avis » sur Google avec le bouton ci-dessous et collez-le ici.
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
                            },
                          }
                        : current,
                    )
                  }
                  disabled={isSubmitting}
                />
                <Field label="URL d'avis Google" htmlFor="google-review-url">
                  <Input
                    id="google-review-url"
                    value={draft.google.reviewUrl}
                    onChange={(event) => setDraft((current) => (current ? { ...current, google: { ...current.google, reviewUrl: event.target.value } } : current))}
                    placeholder={GOOGLE_REVIEW_LINK_PLACEHOLDER}
                  />
                </Field>
                <GoogleReviewLinkGuide
                  value={draft.google.reviewUrl}
                  searchQuery={[draft.business.name, draft.business.address].filter(Boolean).join(" ")}
                />
              </div>
            ) : null}

            {stepIndex === 2 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[
                  ["Instagram", "instagramUrl", "https://instagram.com/votre-marque"],
                  ["Facebook", "facebookUrl", "https://facebook.com/votre-page"],
                  ["TikTok", "tiktokUrl", "https://tiktok.com/@votrecompte"],
                  ["Tripadvisor", "tripadvisorUrl", "https://tripadvisor.com/..."],
                ].map(([label, key, placeholder]) => (
                  <Field key={key} label={label} htmlFor={key}>
                    <Input
                      id={key}
                      value={draft.social[key as keyof OnboardingDraft["social"]]}
                      onChange={(event) =>
                        setDraft((current) => (current ? { ...current, social: { ...current.social, [key]: event.target.value } } : current))
                      }
                      placeholder={placeholder}
                    />
                  </Field>
                ))}
              </div>
            ) : null}

            {stepIndex === 3 ? (
              <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_250px]">
              <div className="flex min-w-0 flex-col gap-4">
                <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
                  <Field label="Nom de la campagne" htmlFor="wheel-game-name">
                    <Input
                      id="wheel-game-name"
                      value={draft.wheel.gameName}
                      onChange={(event) => setDraft((current) => (current ? { ...current, wheel: { ...current.wheel, gameName: event.target.value } } : current))}
                      placeholder="Ex : Roue été 2026"
                    />
                  </Field>
                  <Field label="Probabilité « Perdu » (%)" htmlFor="loss-probability">
                    <Input
                      id="loss-probability"
                      type="number"
                      min={0}
                      max={100}
                      value={draft.wheel.lossProbabilityPct}
                      onChange={(event) =>
                        setDraft((current) =>
                          current
                            ? { ...current, wheel: { ...current.wheel, lossProbabilityPct: Math.max(0, Math.min(100, Number(event.target.value) || 0)) } }
                            : current,
                        )
                      }
                    />
                  </Field>
                </div>

                <div className="flex items-center justify-between rounded-[20px] bg-nina-field px-4 py-3 text-[14px]">
                  <span className="text-nina-muted">Probabilité cumulée des gains</span>
                  <Tag tone={Math.round(totalProbability) === 100 ? "sage" : "tint"} className="px-3 py-1.5 text-[13px]">
                    {formatProbabilityTotal(totalProbability)}
                  </Tag>
                </div>

                <div className="flex flex-col gap-2">
                  {draft.wheel.prizes.map((prize, prizeIndex) => (
                    <div key={prize.id} className="rounded-[22px] bg-nina-field p-4">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <p className="text-[15px] font-bold">Gain {prizeIndex + 1}</p>
                        <Button
                          variant="icon"
                          onClick={() => removePrize(prizeIndex)}
                          disabled={draft.wheel.prizes.length <= 1}
                          aria-label="Supprimer"
                          title="Supprimer"
                        >
                          <Trash2Icon className="h-4 w-4" strokeWidth={2.5} />
                        </Button>
                      </div>
                      <div className="grid gap-3 md:grid-cols-4">
                        <Field label="Nom du gain" className="md:col-span-2">
                          <Input surface="card" value={prize.name} onChange={(event) => updatePrize(prizeIndex, { name: event.target.value })} placeholder="Ex : Café offert" />
                        </Field>
                        <Field label="Probabilité (%)">
                          <Input
                            surface="card"
                            type="number"
                            min={1}
                            max={100}
                            value={prize.probability}
                            onChange={(event) => setPrizeProbability(prizeIndex, Number(event.target.value))}
                          />
                        </Field>
                        <Field label="Stock">
                          <Input
                            surface="card"
                            value={prize.stockInitial}
                            onChange={(event) => updatePrize(prizeIndex, { stockInitial: event.target.value })}
                            disabled={prize.stockUnlimited}
                            placeholder="20"
                          />
                        </Field>
                      </div>
                      <div className="mt-3 flex items-center gap-3 text-[14px] font-bold">
                        <Toggle
                          label="Stock illimité"
                          checked={prize.stockUnlimited}
                          onChange={(checked) =>
                            updatePrize(prizeIndex, {
                              stockUnlimited: checked,
                              stockInitial: checked ? "-" : prize.stockInitial === "-" ? "20" : prize.stockInitial,
                            })
                          }
                        />
                        Stock illimité
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col items-center gap-2 xl:sticky xl:top-0 xl:self-start">
                <PhoneWheelPreview snapshot={wheelPreviewSnapshot} logoDataUrl={context?.snapshot.branding.logoDataUrl ?? null} placeName={draft.business.name || null} />
                <p className="text-center text-[12px] text-nina-muted">Aperçu : cliquez sur « Jouer » pour faire tourner la roue.</p>
              </div>
              </div>
            ) : null}

            {stepIndex === 4 ? (
              <div className="flex h-full min-h-0 flex-col gap-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <p className="text-[14px] text-nina-muted">
                    L'essai est gratuit pendant 7 jours. Le paiement est sécurisé par Stripe.
                  </p>
                  <SegmentedControl<BillingCycle>
                    ariaLabel="Cadence de facturation"
                    value={billingCycle}
                    onChange={(cycle) => {
                      setBillingCycle(cycle);
                      if (selectedPlan.tier !== "trial") handlePlanSelection(planCodeFor(selectedPlan.tier, cycle));
                    }}
                    options={[
                      { value: "month", label: "Mensuel" },
                      {
                        value: "year",
                        label: "Annuel",
                        badge: (
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${billingCycle === "year" ? "bg-nina-card text-nina-bordeaux" : "bg-nina-sage-bg text-nina-sage-ink"}`}>
                            2 mois offerts
                          </span>
                        ),
                      },
                    ]}
                    className="shrink-0 self-start md:self-auto"
                  />
                </div>
                <div data-testid="onboarding-plans-grid" className="grid flex-1 items-stretch gap-3 md:grid-cols-3">
                  {(["trial", "starter", "pro"] as const).map((tier) => {
                    const plan = getBillingPlanOption(planCodeFor(tier, billingCycle));
                    const isActive = selectedPlan.tier === tier;
                    const isTrial = tier === "trial";
                    const monthlyEquivalent = plan.interval === "year" ? plan.priceAed / 12 : null;
                    return (
                      <button
                        key={tier}
                        data-testid={`onboarding-plan-card-${plan.code}`}
                        type="button"
                        onClick={() => handlePlanSelection(plan.code)}
                        aria-pressed={isActive}
                        aria-label={isTrial ? "Essai gratuit — 7 jours" : `${plan.tierLabel} — ${plan.priceLabel}`}
                        disabled={isSubmitting}
                        className={`relative flex h-full min-h-[300px] flex-col rounded-[28px] p-6 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${
                          isActive ? "bg-nina-bordeaux text-nina-card" : "bg-nina-field text-nina-ink hover:bg-nina-sand"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Tag tone={isActive ? "neutral" : tier === "pro" ? "gold" : tier === "trial" ? "sage" : "sand"} className={isActive ? "bg-nina-card text-nina-bordeaux" : ""}>
                            {plan.badge}
                          </Tag>
                        </div>
                        <p className="mt-5 font-display text-[34px] leading-none">{plan.tierLabel}</p>
                        <div className="mt-3">
                          {isTrial ? (
                            <p className="font-display text-[26px] leading-tight">7 jours offerts</p>
                          ) : (
                            <>
                              <p className="font-display text-[26px] leading-tight">
                                {formatAed(plan.priceAed)}
                                <span className={`ml-1 font-figtree text-[14px] font-bold ${isActive ? "text-nina-tint" : "text-nina-muted"}`}>
                                  / {plan.interval === "year" ? "an" : "mois"}
                                </span>
                              </p>
                              <p className={`mt-0.5 text-[13px] font-semibold ${isActive ? "text-nina-tint" : "text-nina-muted"}`}>
                                {monthlyEquivalent ? `soit ${formatAed(Math.round(monthlyEquivalent * 100) / 100)} / mois` : "Sans engagement"}
                              </p>
                            </>
                          )}
                        </div>
                        <ul className="mt-4 flex list-none flex-col gap-1.5 p-0">
                          {plan.features.map((feature) => (
                            <li key={feature} className={`flex gap-2 text-[13px] leading-snug ${isActive ? "text-nina-card" : "text-nina-brown"}`}>
                              <CheckIcon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${isActive ? "text-nina-card" : "text-nina-bordeaux"}`} strokeWidth={3} />
                              <span>
                                {feature}
                                {isComingSoonFeature(feature) ? (
                                  <span
                                    className={`ml-1.5 inline-block rounded-full px-2 py-0.5 align-middle text-[10px] font-extrabold ${
                                      isActive ? "bg-nina-gold text-nina-bordeaux-ink" : "bg-nina-sand text-nina-bordeaux"
                                    }`}
                                  >
                                    Bientôt disponible
                                  </span>
                                ) : null}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <p className={`mt-auto pt-5 text-[13px] font-bold ${isActive ? "text-nina-tint" : "text-nina-bordeaux"}`}>
                          {isActive ? "Sélectionné" : "Choisir ce plan"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {stepIndex === 5 ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-4 rounded-[28px] bg-nina-bordeaux p-6 text-nina-card">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-nina-card text-nina-bordeaux">
                    <CheckIcon className="h-5 w-5" strokeWidth={3} />
                  </span>
                  <div>
                    <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-nina-tint">
                      {isBronzePlanCode(selectedPlan.code) ? "Activation de l'essai" : "Retour Stripe"}
                    </div>
                    <div className="font-display text-[26px] leading-tight">
                      {stripeCallbackStatus === "success" && isBillingConfirmed ? "Abonnement confirmé" : "Finalisez votre activation"}
                    </div>
                    <div className="mt-1 text-[14px] text-nina-tint">
                      Votre plan <span className="font-bold text-nina-card">{getOnboardingPlanTier(selectedPlan.code)}</span> est prêt.
                    </div>
                  </div>
                </div>

                <div
                  data-testid="onboarding-billing-sync-card"
                  className={`rounded-[20px] px-4 py-3 ${isBillingConfirmed ? "bg-nina-sage-bg text-nina-sage-ink" : "bg-nina-gold/40 text-nina-bordeaux-ink"}`}
                >
                  <p className="text-[14px] font-bold">{getBillingSyncLabel(isBillingConfirmed)}</p>
                  <p className="mt-1 text-[13px]">{getBillingSyncDescription(isBillingConfirmed)}</p>
                </div>

                <div data-testid="onboarding-summary-grid" className="grid w-full gap-3 md:grid-cols-2">
                  <div className="rounded-[20px] bg-nina-field p-4">
                    <p className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-nina-bordeaux">Établissement</p>
                    <p className="mt-2 text-[15px] font-bold">{draft.business.name}</p>
                    <p className="text-[14px] text-nina-muted">{draft.business.address}</p>
                    <p className="text-[14px] text-nina-muted">{draft.business.phone}</p>
                  </div>
                  <div className="rounded-[20px] bg-nina-field p-4">
                    <p className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-nina-bordeaux">Avis & réseaux</p>
                    <p className="mt-2 break-all text-[14px] text-nina-muted">{draft.google.reviewUrl || draft.google.placeId}</p>
                    <p className="mt-1 text-[14px] font-bold">{socialChannelsLabel}</p>
                  </div>
                  <div className="rounded-[20px] bg-nina-field p-4">
                    <p className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-nina-bordeaux">Roue</p>
                    <p className="mt-2 text-[14px] text-nina-muted">Probabilité « Perdu » : {draft.wheel.lossProbabilityPct} %</p>
                    <p className="text-[14px] text-nina-muted">Gains configurés : {draft.wheel.prizes.length}</p>
                    <p className="text-[14px] text-nina-muted">Probabilité totale : {formatProbabilityTotal(totalProbability)}</p>
                  </div>
                  <div className="rounded-[20px] bg-nina-field p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-nina-bordeaux">Plan retenu</p>
                      <Tag tone="gold">{selectedPlan.badge}</Tag>
                    </div>
                    <p className="mt-2 text-[15px] font-bold">{selectedPlan.label}</p>
                    <p className="text-[14px] text-nina-muted">{selectedPlan.priceLabel}</p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {error ? <div className="mt-4 rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{error}</div> : null}

          <div className="mt-5 flex flex-col-reverse items-stretch justify-between gap-3 md:flex-row md:items-center">
            <Button variant="secondary" onClick={handleBack} disabled={stepIndex === 0 || isSubmitting}>
              <ChevronLeftIcon className="h-4 w-4" strokeWidth={2.75} />
              Retour
            </Button>
            <Button onClick={stepIndex === 4 ? () => void handlePlanCheckout(selectedPlan.code) : handleNext} disabled={isSubmitting}>
              {isSubmitting
                ? stepIndex === 4
                  ? "Activation..."
                  : "Enregistrement..."
                : stepIndex === 4
                  ? isBronzePlanCode(selectedPlan.code)
                    ? "Démarrer l'essai gratuit"
                    : "Procéder au paiement"
                  : stepIndex === 5
                    ? getFinalStepButtonLabel(isBillingConfirmed)
                    : "Continuer"}
              <ChevronRightIcon className="h-4 w-4" strokeWidth={2.75} />
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
};
