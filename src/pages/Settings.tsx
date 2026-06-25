import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCardIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  RefreshCwIcon,
  ShieldIcon,
  SparklesIcon,
  UserIcon,
} from "lucide-react";

import { Button } from "../components/ui/button";
import { PremiumHero, PremiumPage, PremiumPanel } from "../components/PremiumPage";
import { useAuth } from "../hooks/useAuth";
import {
  type BillingPlanCode,
  createCheckoutSession,
  createCustomerPortalSession,
  DEFAULT_BILLING_SNAPSHOT,
  formatBillingAmount,
  formatBillingDateLabel,
  getBillingIntervalLabel,
  getBillingPlanOptions,
  getBillingStatusLabel,
  getBillingStatusTone,
  loadBillingSnapshot,
  readBillingPlanPreference,
  resolveBillingPlanPreference,
  writeBillingPlanPreference,
} from "../lib/billing";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

type PasswordField = "current" | "new" | "confirm";

const actionButtonClassName =
  "app-shell-button h-auto min-h-[42px] rounded-[30px] px-4 py-2 text-[12px] font-medium normal-case";

/**
 * Retourne le libellé accessible du bouton d'affichage/masquage d'un mot de passe.
 *
 * @param {PasswordField} field Champ mot de passe concerné.
 * @param {boolean} isVisible Indique si la valeur est actuellement visible.
 * @returns {string} Texte d'aria-label en français adapté à l'état courant.
 * @example
 * getPasswordToggleLabel("current", false);
 */
const getPasswordToggleLabel = (field: PasswordField, isVisible: boolean): string => {
  const fieldLabels: Record<PasswordField, string> = {
    current: "le mot de passe actuel",
    new: "le nouveau mot de passe",
    confirm: "la confirmation du nouveau mot de passe",
  };

  return `${isVisible ? "Masquer" : "Afficher"} ${fieldLabels[field]}`;
};

/**
 * Page Paramètres affichant les informations de profil, la sécurité et la facturation Stripe synchronisée.
 *
 * @returns {JSX.Element} L'UI de la page Settings.
 * @throws {Error} Si le composant est rendu hors d'un `AuthProvider`.
 * @example
 * <Route path="/settings" element={<Settings />} />
 */
export const Settings = (): JSX.Element => {
  const { user, session } = useAuth();
  const billingPlans = useMemo(() => getBillingPlanOptions(), []);
  const [profile, setProfile] = useState({
    name: "",
    email: "",
  });
  const [billingSnapshot, setBillingSnapshot] = useState(DEFAULT_BILLING_SNAPSHOT);
  const [selectedPlan, setSelectedPlan] = useState<BillingPlanCode>("monthly");
  const [billingError, setBillingError] = useState("");
  const [billingMessage, setBillingMessage] = useState("");
  const [isBillingLoading, setIsBillingLoading] = useState(true);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [isPortalLoading, setIsPortalLoading] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPasswords, setShowPasswords] = useState<Record<PasswordField, boolean>>({
    current: false,
    new: false,
    confirm: false,
  });
  const [passwordErrors, setPasswordErrors] = useState({
    current: "",
    new: "",
    confirm: "",
    general: "",
  });
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const userMetadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const userDisplayName = (() => {
    const fullName = userMetadata.full_name;
    if (typeof fullName === "string" && fullName.trim()) return fullName;
    const name = userMetadata.name;
    if (typeof name === "string" && name.trim()) return name;
    return "";
  })();
  const userAvatarUrl = (() => {
    const picture = userMetadata.picture;
    if (typeof picture === "string" && picture.trim()) return picture;
    const avatarUrl = userMetadata.avatar_url;
    if (typeof avatarUrl === "string" && avatarUrl.trim()) return avatarUrl;
    return null;
  })();

  useEffect(() => {
    if (!user) return;

    setProfile({
      name: userDisplayName,
      email: user.email ?? "",
    });
  }, [user, user?.email, userDisplayName]);

  const refreshBilling = useCallback(async (): Promise<void> => {
    if (!user || !isSupabaseConfigured || !supabase) {
      setBillingSnapshot(DEFAULT_BILLING_SNAPSHOT);
      setBillingError(isSupabaseConfigured ? "" : "Supabase n'est pas configuré pour charger la facturation.");
      setIsBillingLoading(false);
      return;
    }

    setIsBillingLoading(true);
    try {
      const snapshot = await loadBillingSnapshot(supabase, user);
      setBillingSnapshot(snapshot);
      setBillingError("");
    } catch (error) {
      setBillingSnapshot(DEFAULT_BILLING_SNAPSHOT);
      setBillingError(error instanceof Error ? error.message : "Impossible de charger la facturation.");
    } finally {
      setIsBillingLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshBilling().catch(() => null);
  }, [refreshBilling]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const persistedPlan = readBillingPlanPreference(window.localStorage);
    setSelectedPlan(resolveBillingPlanPreference(billingSnapshot.billingInterval, persistedPlan));
  }, [billingSnapshot.billingInterval]);

  const handleBillingRedirect = useCallback((url: string): void => {
    window.location.assign(url);
  }, []);

  const handleCheckout = useCallback(async (): Promise<void> => {
    if (!session?.access_token) {
      setBillingError("Session invalide ou expirée.");
      return;
    }

    setIsCheckoutLoading(true);
    setBillingError("");
    setBillingMessage("");
    try {
      writeBillingPlanPreference(window.localStorage, selectedPlan);
      const result = await createCheckoutSession(session.access_token, { returnPath: "/settings", plan: selectedPlan });
      handleBillingRedirect(result.url);
    } catch (error) {
      setBillingError(error instanceof Error ? error.message : "Impossible de démarrer Stripe Checkout.");
    } finally {
      setIsCheckoutLoading(false);
    }
  }, [handleBillingRedirect, selectedPlan, session?.access_token]);

  const handlePortal = useCallback(async (): Promise<void> => {
    if (!session?.access_token) {
      setBillingError("Session invalide ou expirée.");
      return;
    }

    setIsPortalLoading(true);
    setBillingError("");
    setBillingMessage("");
    try {
      const result = await createCustomerPortalSession(session.access_token, { returnPath: "/settings" });
      handleBillingRedirect(result.url);
    } catch (error) {
      setBillingError(error instanceof Error ? error.message : "Impossible d'ouvrir le portail client Stripe.");
    } finally {
      setIsPortalLoading(false);
    }
  }, [handleBillingRedirect, session?.access_token]);

  const handlePasswordChange = (): void => {
    setPasswordErrors({
      current: "",
      new: "",
      confirm: "",
      general: "",
    });
    setPasswordSuccess("");

    if (!passwordData.currentPassword) {
      setPasswordErrors((prev) => ({
        ...prev,
        current: "Le mot de passe actuel est requis",
      }));
      return;
    }

    if (passwordData.newPassword.length < 8) {
      setPasswordErrors((prev) => ({
        ...prev,
        new: "Le mot de passe doit contenir au moins 8 caractères",
      }));
      return;
    }
    if (!/(?=.*[a-z])/.test(passwordData.newPassword)) {
      setPasswordErrors((prev) => ({
        ...prev,
        new: "Le mot de passe doit contenir au moins une minuscule",
      }));
      return;
    }
    if (!/(?=.*[A-Z])/.test(passwordData.newPassword)) {
      setPasswordErrors((prev) => ({
        ...prev,
        new: "Le mot de passe doit contenir au moins une majuscule",
      }));
      return;
    }
    if (!/(?=.*\d)/.test(passwordData.newPassword)) {
      setPasswordErrors((prev) => ({
        ...prev,
        new: "Le mot de passe doit contenir au moins un chiffre",
      }));
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordErrors((prev) => ({
        ...prev,
        confirm: "Les mots de passe ne correspondent pas",
      }));
      return;
    }

    setTimeout(() => {
      setPasswordSuccess("Mot de passe mis à jour avec succès.");
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    }, 1000);
  };

  const togglePasswordVisibility = (field: PasswordField): void => {
    setShowPasswords((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  const statusLabel = useMemo(() => getBillingStatusLabel(billingSnapshot.subscriptionStatus), [billingSnapshot.subscriptionStatus]);
  const statusTone = useMemo(() => getBillingStatusTone(billingSnapshot.subscriptionStatus), [billingSnapshot.subscriptionStatus]);
  const amountLabel = useMemo(
    () => formatBillingAmount(billingSnapshot.amountCents, billingSnapshot.currency),
    [billingSnapshot.amountCents, billingSnapshot.currency],
  );
  const nextBillingDateLabel = useMemo(
    () => formatBillingDateLabel(billingSnapshot.nextBillingAt),
    [billingSnapshot.nextBillingAt],
  );
  const billingIntervalLabel = useMemo(
    () => getBillingIntervalLabel(billingSnapshot.billingInterval),
    [billingSnapshot.billingInterval],
  );
  const hasPortalAccess = Boolean(billingSnapshot.stripeCustomerId);
  const selectedPlanOption = useMemo(
    () => billingPlans.find((plan) => plan.code === selectedPlan) ?? billingPlans[0],
    [billingPlans, selectedPlan],
  );
  const statusBadgeClassName = useMemo(() => {
    switch (statusTone) {
      case "success":
        return "border-emerald-200 bg-emerald-50 text-emerald-700";
      case "warning":
        return "border-amber-200 bg-amber-50 text-amber-700";
      case "danger":
        return "border-rose-200 bg-rose-50 text-rose-700";
      default:
        return "border-slate-200 bg-slate-50 text-slate-700";
    }
  }, [statusTone]);

  return (
    <PremiumPage>
      <PremiumHero
        eyebrow="Réglages premium"
        title="Paramètres du compte"
        description="Gérez votre profil, votre sécurité et la facturation Stripe synchronisée dans Supabase."
        badge="Sécurité & billing"
        className="px-4 py-3 sm:px-5 sm:py-4"
        meta={
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/10 px-3 py-1 text-[11px]">
              <SparklesIcon className="h-3.5 w-3.5" />
              Plan {billingSnapshot.planName}
            </span>
            <span className="inline-flex rounded-full border border-white/12 bg-white/10 px-3 py-1 text-[11px]">{statusLabel}</span>
          </>
        }
      />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
        <PremiumPanel className="p-3.5 sm:p-4 lg:p-5">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-[20px] font-semibold text-[#1f1838]">Profil administrateur</h2>
              <p className="mt-1 max-w-2xl text-[11px] leading-5 text-[#6c6485]">
                Gérez l'identité du compte et les coordonnées visibles dans votre espace premium.
              </p>
            </div>
            <Button className={`${actionButtonClassName} w-full sm:w-auto`}>Enregistrer les modifications</Button>
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-[200px_minmax(0,1fr)]">
            <div className="rounded-[20px] border border-[#ece6f6] bg-[#f7f4fb] p-3.5">
              <div className="flex flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-[#d9d0ec] shadow-[0_14px_28px_rgba(87,54,145,0.12)]">
                  {userAvatarUrl ? (
                    <img
                      src={userAvatarUrl}
                      alt="Avatar du compte"
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon className="h-7 w-7 text-[#2d2d2d]" />
                  )}
                </div>
                <div className="mt-2.5 text-[14px] font-semibold text-[#1f1838]">{profile.name || "Compte premium"}</div>
                <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#8a7ca8]">Premium</div>
                <div className="mt-2.5 w-full space-y-1.5 rounded-[18px] border border-white bg-white/90 p-2.5 text-left shadow-[0_10px_24px_rgba(87,54,145,0.08)]">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-[#8a7ca8]">Email principal</div>
                  <div className="break-all text-[12px] font-medium text-[#2d2d2d]">{profile.email || "—"}</div>
                </div>
                <div className="mt-2.5 flex w-full gap-2">
                  <Button type="button" className={`${actionButtonClassName} flex-1 px-3`}>
                    Téléverser
                  </Button>
                  <Button type="button" className={`${actionButtonClassName} flex-1 px-3`}>
                    Retirer
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid gap-3">
              <div className="rounded-[20px] border border-[#ece6f6] bg-white p-3.5 shadow-[0_10px_24px_rgba(87,54,145,0.06)]">
                <h3 className="flex items-center gap-2 text-[14px] font-semibold text-[#1f1838]">
                  <UserIcon className="h-4 w-4" />
                  Informations du profil
                </h3>
                <p className="mt-1 text-[11px] leading-5 text-[#6c6485]">
                  Conservez un compte à jour sans alourdir la navigation sur cette page.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="settings-full-name" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.18em] text-[#8a7ca8]">
                      Nom complet
                    </label>
                    <input
                      id="settings-full-name"
                      type="text"
                      value={profile.name}
                      className="w-full rounded-[16px] border border-[#ddd4ee] bg-[#fcfbff] px-3.5 py-2.5 text-[13px] text-[#2d2d2d] outline-none transition focus:border-[#b8a8d1] focus:ring-2 focus:ring-[#ece5f8]"
                      onChange={(event) => setProfile((prev) => ({ ...prev, name: event.target.value }))}
                    />
                  </div>

                  <div>
                    <label htmlFor="settings-email" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.18em] text-[#8a7ca8]">
                      Adresse e-mail
                    </label>
                    <input
                      id="settings-email"
                      type="email"
                      value={profile.email}
                      className="w-full rounded-[16px] border border-[#ddd4ee] bg-[#fcfbff] px-3.5 py-2.5 text-[13px] text-[#2d2d2d] outline-none transition focus:border-[#b8a8d1] focus:ring-2 focus:ring-[#ece5f8]"
                      onChange={(event) => setProfile((prev) => ({ ...prev, email: event.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-[20px] border border-[#ece6f6] bg-white p-3.5 shadow-[0_10px_24px_rgba(87,54,145,0.06)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-[14px] font-semibold text-[#1f1838]">
                      <CreditCardIcon className="h-4 w-4" />
                      Billing Stripe
                    </h3>
                    <p className="mt-1 text-[11px] leading-5 text-[#6c6485]">
                      Checkout, portail client et synchronisation Supabase via webhook existant.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => {
                      setBillingMessage("Synchronisation relancée.");
                      refreshBilling().catch(() => null);
                    }}
                    className={`${actionButtonClassName} shrink-0 px-3`}
                  >
                    <RefreshCwIcon className={`mr-2 h-4 w-4 ${isBillingLoading ? "animate-spin" : ""}`} />
                    Actualiser la synchro
                  </Button>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <div className="rounded-[18px] border border-[#ece6f6] bg-[#fcfbff] px-3.5 py-3">
                    <span className="text-[11px] text-[#6c6485]">Offre actuelle</span>
                    <p className="mt-1 text-[13px] font-semibold text-[#1f1838]">{billingSnapshot.planName}</p>
                    <p className="mt-1 text-[11px] text-[#7f7399]">{statusLabel}</p>
                  </div>
                  <div className="rounded-[18px] border border-[#ece6f6] bg-[#fcfbff] px-3.5 py-3">
                    <span className="text-[11px] text-[#6c6485]">Prochaine échéance</span>
                    <p className="mt-1 text-[13px] font-semibold text-[#1f1838]">{nextBillingDateLabel}</p>
                    <p className="mt-1 text-[11px] text-[#7f7399]">{billingIntervalLabel}</p>
                  </div>
                  <div className="rounded-[18px] border border-[#ece6f6] bg-[#fcfbff] px-3.5 py-3">
                    <span className="text-[11px] text-[#6c6485]">Montant</span>
                    <p className="mt-1 text-[13px] font-semibold text-[#1f1838]">{amountLabel}</p>
                    <p className="mt-1 text-[11px] text-[#7f7399]">
                      {billingSnapshot.lastWebhookReceivedAt
                        ? `Webhook reçu le ${formatBillingDateLabel(billingSnapshot.lastWebhookReceivedAt)}`
                        : "Webhook Stripe en attente"}
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-[18px] border border-[#ece6f6] bg-[#f8f5fc] p-3">
                  <p className="text-[12px] font-semibold text-[#1f1838]">État de synchronisation</p>
                  <p className="mt-1 text-[11px] leading-5 text-[#6c6485]">
                    Customer&nbsp;: {billingSnapshot.stripeCustomerId ?? "non synchronisé"} — Subscription&nbsp;:{" "}
                    {billingSnapshot.stripeSubscriptionId ?? "non synchronisée"}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${statusBadgeClassName}`}>
                      Statut billing · {statusLabel}
                    </span>
                    <span className="inline-flex rounded-full border border-[#e7def4] bg-white px-3 py-1 text-[11px] font-medium text-[#4d3f77]">
                      Plan checkout · {selectedPlanOption.shortLabel}
                    </span>
                  </div>
                  {billingSnapshot.cancelAtPeriodEnd ? (
                    <p className="mt-2 text-[11px] text-[#8f3d2a]">Résiliation en fin de période confirmée dans Stripe.</p>
                  ) : null}
                  {billingMessage ? <p className="mt-2 text-[11px] text-[#2d2448]">{billingMessage}</p> : null}
                  {billingError ? <p className="mt-2 text-[11px] text-red-600">{billingError}</p> : null}
                </div>

                <div className="mt-3 rounded-[18px] border border-[#ece6f6] bg-white p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-semibold text-[#1f1838]">Plan à utiliser au checkout</p>
                      <p className="mt-1 text-[11px] leading-5 text-[#6c6485]">
                        Le choix effectué à la fin de l'onboarding est repris ici et reste modifiable avant Stripe.
                      </p>
                    </div>
                    <span className="rounded-full bg-[#f3ecff] px-3 py-1 text-[11px] font-semibold text-[#4d3f77]">
                      {selectedPlanOption.badge}
                    </span>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {billingPlans.map((plan) => {
                      const isSelected = plan.code === selectedPlan;
                      return (
                        <button
                          key={plan.code}
                          type="button"
                          onClick={() => {
                            setSelectedPlan(plan.code);
                            writeBillingPlanPreference(window.localStorage, plan.code);
                          }}
                          className={`rounded-[16px] border px-3.5 py-3 text-left transition ${
                            isSelected
                              ? "border-[#2a2146] bg-[#2a2146] text-white shadow-[0_12px_24px_rgba(42,33,70,0.12)]"
                              : "border-[#ece6f6] bg-[#fcfbff] text-[#1f1838] hover:border-[#cdbce8]"
                          }`}
                          aria-pressed={isSelected}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="text-[13px] font-semibold">{plan.label}</div>
                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${isSelected ? "bg-white/15 text-white" : "bg-[#f2ecff] text-[#4d3f77]"}`}>
                              {plan.shortLabel}
                            </span>
                          </div>
                          <div className={`mt-2 text-[11px] ${isSelected ? "text-white/75" : "text-[#6c6485]"}`}>{plan.description}</div>
                          <div className={`mt-2 text-[11px] font-medium ${isSelected ? "text-white/86" : "text-[#4d3f77]"}`}>{plan.priceLabel}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    onClick={() => void handleCheckout()}
                    disabled={isCheckoutLoading}
                    className={`${actionButtonClassName} flex-1`}
                  >
                    <ExternalLinkIcon className="mr-2 h-4 w-4" />
                    {isCheckoutLoading ? "Ouverture du checkout..." : "Passer au checkout"}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => void handlePortal()}
                    disabled={isPortalLoading || !hasPortalAccess}
                    className={`${actionButtonClassName} flex-1`}
                  >
                    <CreditCardIcon className="mr-2 h-4 w-4" />
                    {isPortalLoading ? "Ouverture du portail..." : "Ouvrir le portail client"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </PremiumPanel>

        <PremiumPanel className="p-3.5 sm:p-4">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[#1f1838]">
            <ShieldIcon className="h-4 w-4" />
            Sécurité du mot de passe
          </h3>
          <p className="mt-1 text-[11px] leading-5 text-[#6c6485]">
            Renforcez la sécurité du compte avec un mot de passe renouvelé et conforme.
          </p>

          <div className="mt-3 space-y-2.5">
            <div>
              <label htmlFor="settings-current-password" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.18em] text-[#8a7ca8]">
                Mot de passe actuel
              </label>
              <div className="relative">
                <input
                  id="settings-current-password"
                  type={showPasswords.current ? "text" : "password"}
                  value={passwordData.currentPassword}
                  className={`w-full rounded-[16px] border bg-[#fcfbff] px-3.5 py-2.5 pr-12 text-[13px] text-[#2d2d2d] outline-none transition focus:ring-2 focus:ring-[#ece5f8] ${
                    passwordErrors.current ? "border-red-500" : "border-[#ddd4ee] focus:border-[#b8a8d1]"
                  }`}
                  onChange={(event) => setPasswordData((prev) => ({ ...prev, currentPassword: event.target.value }))}
                  placeholder="Saisissez le mot de passe actuel"
                />
                <button
                  type="button"
                  onClick={() => togglePasswordVisibility("current")}
                  aria-label={getPasswordToggleLabel("current", showPasswords.current)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] transition hover:bg-[#f3eefb] hover:text-[#1f1838]"
                >
                  {showPasswords.current ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {passwordErrors.current ? <p className="mt-2 text-[11px] text-red-600">{passwordErrors.current}</p> : null}
            </div>

            <div>
              <label htmlFor="settings-new-password" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.18em] text-[#8a7ca8]">
                Nouveau mot de passe
              </label>
              <div className="relative">
                <input
                  id="settings-new-password"
                  type={showPasswords.new ? "text" : "password"}
                  value={passwordData.newPassword}
                  className={`w-full rounded-[16px] border bg-[#fcfbff] px-3.5 py-2.5 pr-12 text-[13px] text-[#2d2d2d] outline-none transition focus:ring-2 focus:ring-[#ece5f8] ${
                    passwordErrors.new ? "border-red-500" : "border-[#ddd4ee] focus:border-[#b8a8d1]"
                  }`}
                  onChange={(event) => setPasswordData((prev) => ({ ...prev, newPassword: event.target.value }))}
                  placeholder="Saisissez le nouveau mot de passe"
                />
                <button
                  type="button"
                  onClick={() => togglePasswordVisibility("new")}
                  aria-label={getPasswordToggleLabel("new", showPasswords.new)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] transition hover:bg-[#f3eefb] hover:text-[#1f1838]"
                >
                  {showPasswords.new ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {passwordErrors.new ? <p className="mt-2 text-[11px] text-red-600">{passwordErrors.new}</p> : null}
            </div>

            <div>
              <label htmlFor="settings-confirm-password" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.18em] text-[#8a7ca8]">
                Confirmer le nouveau mot de passe
              </label>
              <div className="relative">
                <input
                  id="settings-confirm-password"
                  type={showPasswords.confirm ? "text" : "password"}
                  value={passwordData.confirmPassword}
                  className={`w-full rounded-[16px] border bg-[#fcfbff] px-3.5 py-2.5 pr-12 text-[13px] text-[#2d2d2d] outline-none transition focus:ring-2 focus:ring-[#ece5f8] ${
                    passwordErrors.confirm ? "border-red-500" : "border-[#ddd4ee] focus:border-[#b8a8d1]"
                  }`}
                  onChange={(event) => setPasswordData((prev) => ({ ...prev, confirmPassword: event.target.value }))}
                  placeholder="Confirmez le nouveau mot de passe"
                />
                <button
                  type="button"
                  onClick={() => togglePasswordVisibility("confirm")}
                  aria-label={getPasswordToggleLabel("confirm", showPasswords.confirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] transition hover:bg-[#f3eefb] hover:text-[#1f1838]"
                >
                  {showPasswords.confirm ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {passwordErrors.confirm ? <p className="mt-2 text-[11px] text-red-600">{passwordErrors.confirm}</p> : null}
            </div>

            <div className="rounded-[18px] border border-[#ece6f6] bg-[#f8f5fc] p-3 text-[11px] leading-5 text-[#6c6485]">
              <p className="font-medium text-[#1f1838]">Exigences du mot de passe :</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                <li>8 caractères minimum</li>
                <li>Au moins une majuscule et une minuscule</li>
                <li>Au moins un chiffre</li>
              </ul>
            </div>

            {passwordSuccess ? (
              <div className="rounded-[18px] border border-green-200 bg-green-50 p-3">
                <p className="text-[11px] text-green-700">{passwordSuccess}</p>
              </div>
            ) : null}

            {passwordErrors.general ? (
              <div className="rounded-[18px] border border-red-200 bg-red-50 p-3">
                <p className="text-[11px] text-red-700">{passwordErrors.general}</p>
              </div>
            ) : null}

            <Button onClick={handlePasswordChange} className={`${actionButtonClassName} w-full`}>
              Mettre à jour le mot de passe
            </Button>
          </div>
        </PremiumPanel>
      </div>
    </PremiumPage>
  );
};
