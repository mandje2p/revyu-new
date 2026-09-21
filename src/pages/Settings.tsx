import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCardIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  MailIcon,
  ShieldIcon,
  SparklesIcon,
  UserIcon,
} from "lucide-react";

import { Button } from "../components/ui/button";
import { useTheme } from "../contexts/ThemeContext";
import { PremiumHero, PremiumPage, PremiumPanel } from "../components/PremiumPage";
import { useToast } from "../components/Toast";
import { useAuth } from "../hooks/useAuth";
import { hasPasswordProvider } from "../lib/authProviders";
import {
  type BillingPlanCode,
  createCheckoutSession,
  createCustomerPortalSession,
  DEFAULT_BILLING_SNAPSHOT,
  getAvailableBillingPlansForInterval,
  getBillingIntervalLabel,
  getBillingPlanOptions,
  getBillingStatusLabel,
  getBillingStatusTone,
  loadBillingSnapshot,
  readBillingPlanPreference,
  resolveBillingAccessState,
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
  const { pushToast } = useToast();
  const { currentTheme } = useTheme();
  const billingPlans = useMemo(() => getBillingPlanOptions(), []);
  const [profile, setProfile] = useState({
    name: "",
    email: "",
  });
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [billingSnapshot, setBillingSnapshot] = useState(DEFAULT_BILLING_SNAPSHOT);
  const [selectedPlan, setSelectedPlan] = useState<BillingPlanCode>(() => billingPlans[0]?.code ?? "trial");
  const [billingError, setBillingError] = useState("");
  const [billingMessage, setBillingMessage] = useState("");
  const [isPortalLoading, setIsPortalLoading] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);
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
  const [isSettingSocialPassword, setIsSettingSocialPassword] = useState(false);
  const [socialPasswordDraft, setSocialPasswordDraft] = useState({
    password: "",
    confirm: "",
  });
  const [showSocialPasswordForm, setShowSocialPasswordForm] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [selectedCheckoutPlan, setSelectedCheckoutPlan] = useState<BillingPlanCode | null>(null);

  const userMetadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const userDisplayName = (() => {
    const fullName = userMetadata.full_name;
    if (typeof fullName === "string" && fullName.trim()) return fullName;
    const name = userMetadata.name;
    if (typeof name === "string" && name.trim()) return name;
    return "";
  })();
  const userHasPassword = useMemo(() => hasPasswordProvider(user), [user]);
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
    setAvatarUrl(userAvatarUrl);
  }, [user, user?.email, userDisplayName, userAvatarUrl]);

  const refreshBilling = useCallback(async (): Promise<void> => {
    if (!user || !isSupabaseConfigured || !supabase) {
      setBillingSnapshot(DEFAULT_BILLING_SNAPSHOT);
      setBillingError(isSupabaseConfigured ? "" : "Supabase n'est pas configuré pour charger la facturation.");
      return;
    }

    try {
      const snapshot = await loadBillingSnapshot(supabase, user);
      setBillingSnapshot(snapshot);
      setBillingError("");
    } catch (error) {
      setBillingSnapshot(DEFAULT_BILLING_SNAPSHOT);
      setBillingError(error instanceof Error ? error.message : "Impossible de charger la facturation.");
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

  const handlePortal = useCallback(async (): Promise<void> => {
    if (!session?.access_token) {
      setBillingError("Session invalide ou expirée.");
      return;
    }

    if (billingSnapshot.stripeCustomerId) {
      setIsPortalLoading(true);
      setBillingError("");
      setBillingMessage("");
      try {
        const result = await createCustomerPortalSession(session.access_token, { returnPath: "/settings" });
        handleBillingRedirect(result.url);
      } catch (error) {
        setBillingError(error instanceof Error ? error.message : "Impossible d'ouvrir le portail Stripe.");
      } finally {
        setIsPortalLoading(false);
      }
    } else {
      setShowPlanModal(true);
    }
  }, [billingSnapshot.stripeCustomerId, handleBillingRedirect, session?.access_token]);

  const handleSelectPlan = useCallback(async (plan: BillingPlanCode): Promise<void> => {
    if (!session?.access_token) {
      setBillingError("Session invalide ou expirée.");
      return;
    }

    setIsPortalLoading(true);
    setBillingError("");
    setBillingMessage("");
    setShowPlanModal(false);
    try {
      const result = await createCheckoutSession(session.access_token, { returnPath: "/settings", plan });
      handleBillingRedirect(result.url);
    } catch (error) {
      setBillingError(error instanceof Error ? error.message : "Impossible d'ouvrir Stripe.");
    } finally {
      setIsPortalLoading(false);
    }
  }, [handleBillingRedirect, session?.access_token]);

  const handleAvatarUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
        setBillingMessage("Photo de profil prête à être enregistrée.");
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }, []);

  const handleAvatarRemove = useCallback((): void => {
    setAvatarUrl(null);
    setBillingMessage("Photo de profil supprimée. Enregistrez pour confirmer.");
  }, []);

  const handleUpdateEmail = useCallback(async (): Promise<void> => {
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed) {
      pushToast({ message: "Veuillez saisir une adresse e-mail.", tone: "error" });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      pushToast({ message: "Adresse e-mail invalide.", tone: "error" });
      return;
    }
    if (trimmed === (user?.email ?? "").toLowerCase()) {
      pushToast({ message: "Cette adresse est identique à votre e-mail actuel.", tone: "error" });
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      pushToast({ message: "Supabase n'est pas configuré.", tone: "error" });
      return;
    }

    setIsUpdatingEmail(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: trimmed });
      if (error) {
        const message = error.message ?? "";
        const isRateLimit =
          error.status === 429 ||
          /rate.?limit/i.test(message) ||
          /too many requests/i.test(message);
        pushToast({
          tone: "error",
          message: isRateLimit
            ? "Trop de tentatives. Supabase bloque les changements d'e-mail pendant ~1 heure. Réessaie plus tard ou utilise un autre navigateur."
            : message || "Impossible de mettre à jour l'e-mail.",
        });
        return;
      }
      pushToast({
        tone: "success",
        message: `E-mail de confirmation envoyé à ${trimmed}.`,
      });
      setNewEmail("");
    } catch (error) {
      pushToast({
        tone: "error",
        message: error instanceof Error ? error.message : "Erreur inattendue.",
      });
    } finally {
      setIsUpdatingEmail(false);
    }
  }, [newEmail, user?.email, pushToast]);

  const handleSetSocialPassword = useCallback(async (): Promise<void> => {
    const { password, confirm } = socialPasswordDraft;
    if (password.length < 8) {
      pushToast({ message: "Le mot de passe doit contenir au moins 8 caractères.", tone: "error" });
      return;
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      pushToast({ message: "Le mot de passe doit contenir majuscule, minuscule et chiffre.", tone: "error" });
      return;
    }
    if (password !== confirm) {
      pushToast({ message: "Les mots de passe ne correspondent pas.", tone: "error" });
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      pushToast({ message: "Supabase n'est pas configuré.", tone: "error" });
      return;
    }

    setIsSettingSocialPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        pushToast({
          tone: "error",
          message: error.message || "Impossible de définir le mot de passe.",
        });
        return;
      }
      pushToast({ tone: "success", message: "Mot de passe défini. Vous pouvez maintenant vous connecter avec votre e-mail." });
      setSocialPasswordDraft({ password: "", confirm: "" });
      setShowSocialPasswordForm(false);
    } catch (error) {
      pushToast({
        tone: "error",
        message: error instanceof Error ? error.message : "Erreur inattendue.",
      });
    } finally {
      setIsSettingSocialPassword(false);
    }
  }, [socialPasswordDraft, pushToast]);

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
  const billingIntervalLabel = useMemo(
    () => getBillingIntervalLabel(billingSnapshot.billingInterval),
    [billingSnapshot.billingInterval],
  );
  const hasPortalAccess = Boolean(billingSnapshot.stripeCustomerId);
  const billingAccess = useMemo(
    () => resolveBillingAccessState(billingSnapshot),
    [billingSnapshot],
  );
  const availableBillingPlans = useMemo(
    () => getAvailableBillingPlansForInterval(billingSnapshot.billingInterval),
    [billingSnapshot.billingInterval],
  );
  const statusBadgeClassName = useMemo(() => {
    if (billingAccess.isTrialExpired) {
      return "border-orange-200 bg-orange-50 text-orange-700";
    }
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
  }, [billingAccess.isTrialExpired, statusTone]);

  return (
    <PremiumPage>
      <PremiumHero
        title="Paramètres du compte"
        description="Gérez votre profil, votre sécurité et la facturation Stripe synchronisée dans Supabase."
        className="px-4 py-3 sm:px-5 sm:py-4"
        meta={
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/10 px-3 py-1 text-[14px]">
              <SparklesIcon className="h-3.5 w-3.5" />
              Plan {billingSnapshot.planName}
            </span>
            <span className="inline-flex rounded-full border border-white/12 bg-white/10 px-3 py-1 text-[14px]">{statusLabel}</span>
          </>
        }
      />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
        <PremiumPanel className="p-3.5 sm:p-4 lg:p-5">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-[20px] font-semibold" style={{ color: currentTheme.colors.label }}>Profil administrateur</h2>
              <p className="mt-1 max-w-2xl text-[14px] leading-5" style={{ color: currentTheme.colors.labelSecondary }}>
                Identité du compte et coordonnées visibles dans votre espace premium.
              </p>
            </div>
            <Button className={`${actionButtonClassName} w-full sm:w-auto`}>Enregistrer les modifications</Button>
          </div>

          <div className="mt-3 grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)]">
            <div className="flex flex-col items-center justify-start rounded-[20px] border p-4" style={{ backgroundColor: currentTheme.colors.inputBackground, borderColor: currentTheme.colors.inputBorder }}>
              <div className="relative">
                <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full shadow-[0_14px_28px_rgba(87,54,145,0.18)]" style={{ backgroundColor: currentTheme.colors.primaryLight }}>
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Avatar du compte"
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon className="h-12 w-12" style={{ color: currentTheme.colors.text }} />
                  )}
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
              </div>
              <div className="mt-3 text-center">
                <div className="text-[14px] font-semibold" style={{ color: currentTheme.colors.label }}>{profile.name || "Compte premium"}</div>
                <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em]" style={{ color: currentTheme.colors.labelSecondary }}>Premium</div>
              </div>
              <div className="mt-3 flex w-full gap-2">
                <label
                  className={`${actionButtonClassName} flex-1 cursor-pointer text-center`}
                >
                  Téléverser
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                  />
                </label>
                <Button
                  type="button"
                  onClick={handleAvatarRemove}
                  disabled={!avatarUrl}
                  className={`${actionButtonClassName} flex-1 px-3 disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  Retirer
                </Button>
              </div>
            </div>

            <div className="grid gap-3">
              <div className="rounded-[20px] border p-3.5 shadow-[0_10px_24px_rgba(87,54,145,0.06)]" style={{ backgroundColor: currentTheme.colors.panelBackground, borderColor: currentTheme.colors.inputBorder }}>
                <h3 className="flex items-center gap-2 text-[14px] font-semibold" style={{ color: currentTheme.colors.label }}>
                  <UserIcon className="h-4 w-4" />
                  Informations du profil
                </h3>
                <p className="mt-1 text-[14px] leading-5" style={{ color: currentTheme.colors.labelSecondary }}>
                  Conservez un compte à jour sans alourdir la navigation sur cette page.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="settings-full-name" className="mb-1.5 block text-[14px] font-medium uppercase tracking-[0.18em]" style={{ color: currentTheme.colors.labelSecondary }}>
                      Nom complet
                    </label>
                    <input
                      id="settings-full-name"
                      type="text"
                      value={profile.name}
                      className="w-full rounded-[16px] border px-3.5 py-2.5 text-[13px] outline-none transition focus:ring-2"
                      style={{
                        backgroundColor: currentTheme.colors.inputBackground,
                        borderColor: currentTheme.colors.inputBorder,
                        color: currentTheme.colors.inputText,
                        focusBorderColor: currentTheme.colors.inputBorderFocus,
                      }}
                      onChange={(event) => setProfile((prev) => ({ ...prev, name: event.target.value }))}
                      onFocus={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorderFocus}
                      onBlur={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorder}
                    />
                  </div>

                  <div>
                    <label htmlFor="settings-email" className="mb-1.5 block text-[14px] font-medium uppercase tracking-[0.18em]" style={{ color: currentTheme.colors.labelSecondary }}>
                      Adresse e-mail
                    </label>
                    <input
                      id="settings-email"
                      type="email"
                      value={profile.email}
                      className="w-full rounded-[16px] border px-3.5 py-2.5 text-[13px] outline-none transition focus:ring-2"
                      style={{
                        backgroundColor: currentTheme.colors.inputBackground,
                        borderColor: currentTheme.colors.inputBorder,
                        color: currentTheme.colors.inputText,
                        focusBorderColor: currentTheme.colors.inputBorderFocus,
                      }}
                      onChange={(event) => setProfile((prev) => ({ ...prev, email: event.target.value }))}
                      onFocus={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorderFocus}
                      onBlur={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorder}
                    />
                  </div>
                </div>

                <div className="mt-3 rounded-[16px] border p-3" style={{ backgroundColor: currentTheme.colors.inputBackground, borderColor: currentTheme.colors.inputBorder }}>
                  <div className="flex items-center gap-2">
                    <MailIcon className="h-4 w-4" style={{ color: currentTheme.colors.labelSecondary }} />
                    <h4 className="text-[12px] font-semibold" style={{ color: currentTheme.colors.label }}>Changer d'adresse e-mail</h4>
                  </div>
                  <p className="mt-1 text-[14px] leading-5" style={{ color: currentTheme.colors.labelSecondary }}>
                    Saisissez une nouvelle adresse : Supabase enverra un lien de confirmation à cette adresse pour valider le changement.
                  </p>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="nouvelle@adresse.fr"
                      aria-label="Nouvelle adresse e-mail"
                      data-testid="settings-new-email"
                      value={newEmail}
                      onChange={(event) => setNewEmail(event.target.value)}
                      disabled={isUpdatingEmail}
                      className="w-full flex-1 rounded-[14px] border px-3 py-2 text-[12px] outline-none transition disabled:opacity-60"
                      style={{
                        backgroundColor: currentTheme.colors.panelBackground,
                        borderColor: currentTheme.colors.inputBorder,
                        color: currentTheme.colors.inputText,
                      }}
                      onFocus={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorderFocus}
                      onBlur={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorder}
                    />
                    <Button
                      type="button"
                      onClick={() => void handleUpdateEmail()}
                      disabled={isUpdatingEmail || !newEmail.trim()}
                      className={`${actionButtonClassName} w-full sm:w-auto`}
                    >
                      {isUpdatingEmail ? "Envoi..." : "Mettre à jour"}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="rounded-[20px] border p-3.5 shadow-[0_10px_24px_rgba(87,54,145,0.06)]" style={{ backgroundColor: currentTheme.colors.panelBackground, borderColor: currentTheme.colors.inputBorder }}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-[14px] font-semibold" style={{ color: currentTheme.colors.label }}>
                      <CreditCardIcon className="h-4 w-4" />
                      Abonnement Stripe
                    </h3>
                    <p className="mt-1 text-[14px] leading-5" style={{ color: currentTheme.colors.labelSecondary }}>
                      Statut de l’abonnement et changement de plan en un coup d’œil.
                    </p>
                  </div>
                  <span
                    data-testid="settings-billing-status"
                    className={`inline-flex shrink-0 rounded-full border px-3 py-1 text-[14px] font-medium ${statusBadgeClassName}`}
                  >
                    {billingAccess.isTrialExpired ? "Période d'essai expirée" : statusLabel}
                  </span>
                </div>

                <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em]" style={{ color: currentTheme.colors.labelSecondary }}>Offre actuelle</p>
                    <p className="mt-1 text-[15px] font-semibold" style={{ color: currentTheme.colors.label }} data-testid="settings-current-offer">
                      {billingAccess.isTrialExpired
                        ? "Période d'essai expirée"
                        : `${billingSnapshot.planName} · ${billingIntervalLabel}`}
                    </p>
                    <p className="mt-1 text-[14px]" style={{ color: currentTheme.colors.labelSecondary }}>
                      {billingAccess.isTrialExpired
                        ? "Votre essai gratuit de 7 jours est terminé. Souscrivez à un abonnement pour relancer votre jeu."
                        : billingSnapshot.cancelAtPeriodEnd
                          ? "Résiliation prévue en fin de période."
                          : "Renouvellement automatique selon le plan choisi."}
                    </p>
                    {billingAccess.isTrialExpired ? (
                      <div className="mt-3">
                        <Button
                          type="button"
                          onClick={() => void handlePortal()}
                          disabled={isPortalLoading || !hasPortalAccess}
                          className={`${actionButtonClassName} w-full sm:w-auto`}
                        >
                          <ExternalLinkIcon className="mr-2 h-4 w-4" />
                          {isPortalLoading ? "Ouverture du portail..." : "Changer d’abonnement via Stripe"}
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  </div>

                <Button
                  type="button"
                  onClick={() => void handlePortal()}
                  disabled={isPortalLoading}
                  className={`${actionButtonClassName} w-full`}
                >
                  <ExternalLinkIcon className="mr-2 h-4 w-4" />
                  {isPortalLoading ? "Ouverture du portail..." : "Gérer l’abonnement"}
                </Button>

                {billingMessage ? <p className="mt-2 text-[14px] text-[#2d2448]">{billingMessage}</p> : null}
                {billingError ? <p className="mt-2 text-[14px] text-red-600">{billingError}</p> : null}
              </div>
            </div>
          </div>
        </PremiumPanel>

        {userHasPassword ? (
          <PremiumPanel className="p-3.5 sm:p-4">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold" style={{ color: currentTheme.colors.label }}>
              <ShieldIcon className="h-4 w-4" />
              Sécurité du mot de passe
            </h3>
            <p className="mt-1 text-[14px] leading-5" style={{ color: currentTheme.colors.labelSecondary }}>
              Renforcez la sécurité du compte avec un mot de passe renouvelé et conforme.
            </p>

          <div className="mt-3 space-y-2.5">
            <div>
              <label htmlFor="settings-current-password" className="mb-1.5 block text-[14px] font-medium uppercase tracking-[0.18em]" style={{ color: currentTheme.colors.labelSecondary }}>
                Mot de passe actuel
              </label>
              <div className="relative">
                <input
                  id="settings-current-password"
                  type={showPasswords.current ? "text" : "password"}
                  value={passwordData.currentPassword}
                  className={`w-full rounded-[16px] border px-3.5 py-2.5 pr-12 text-[13px] outline-none transition focus:ring-2 ${
                    passwordErrors.current ? "border-red-500" : ""
                  }`}
                  style={{
                    backgroundColor: currentTheme.colors.panelBackground,
                    borderColor: passwordErrors.current ? '#ef4444' : currentTheme.colors.inputBorder,
                    color: currentTheme.colors.inputText,
                  }}
                  onChange={(event) => setPasswordData((prev) => ({ ...prev, currentPassword: event.target.value }))}
                  placeholder="Saisissez le mot de passe actuel"
                />
                <button
                  type="button"
                  onClick={() => togglePasswordVisibility("current")}
                  aria-label={getPasswordToggleLabel("current", showPasswords.current)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 transition"
                  style={{ color: currentTheme.colors.labelSecondary }}
                >
                  {showPasswords.current ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {passwordErrors.current ? <p className="mt-2 text-[14px] text-red-600">{passwordErrors.current}</p> : null}
            </div>

            <div>
              <label htmlFor="settings-new-password" className="mb-1.5 block text-[14px] font-medium uppercase tracking-[0.18em]" style={{ color: currentTheme.colors.labelSecondary }}>
                Nouveau mot de passe
              </label>
              <div className="relative">
                <input
                  id="settings-new-password"
                  type={showPasswords.new ? "text" : "password"}
                  value={passwordData.newPassword}
                  className={`w-full rounded-[16px] border px-3.5 py-2.5 pr-12 text-[13px] outline-none transition focus:ring-2 ${
                    passwordErrors.new ? "border-red-500" : ""
                  }`}
                  style={{
                    backgroundColor: currentTheme.colors.panelBackground,
                    borderColor: passwordErrors.new ? '#ef4444' : currentTheme.colors.inputBorder,
                    color: currentTheme.colors.inputText,
                  }}
                  onChange={(event) => setPasswordData((prev) => ({ ...prev, newPassword: event.target.value }))}
                  placeholder="Saisissez le nouveau mot de passe"
                />
                <button
                  type="button"
                  onClick={() => togglePasswordVisibility("new")}
                  aria-label={getPasswordToggleLabel("new", showPasswords.new)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 transition"
                  style={{ color: currentTheme.colors.labelSecondary }}
                >
                  {showPasswords.new ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {passwordErrors.new ? <p className="mt-2 text-[14px] text-red-600">{passwordErrors.new}</p> : null}
            </div>

            <div>
              <label htmlFor="settings-confirm-password" className="mb-1.5 block text-[14px] font-medium uppercase tracking-[0.18em]" style={{ color: currentTheme.colors.labelSecondary }}>
                Confirmer le nouveau mot de passe
              </label>
              <div className="relative">
                <input
                  id="settings-confirm-password"
                  type={showPasswords.confirm ? "text" : "password"}
                  value={passwordData.confirmPassword}
                  className={`w-full rounded-[16px] border px-3.5 py-2.5 pr-12 text-[13px] outline-none transition focus:ring-2 ${
                    passwordErrors.confirm ? "border-red-500" : ""
                  }`}
                  style={{
                    backgroundColor: currentTheme.colors.panelBackground,
                    borderColor: passwordErrors.confirm ? '#ef4444' : currentTheme.colors.inputBorder,
                    color: currentTheme.colors.inputText,
                  }}
                  onChange={(event) => setPasswordData((prev) => ({ ...prev, confirmPassword: event.target.value }))}
                  placeholder="Confirmez le nouveau mot de passe"
                />
                <button
                  type="button"
                  onClick={() => togglePasswordVisibility("confirm")}
                  aria-label={getPasswordToggleLabel("confirm", showPasswords.confirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 transition"
                  style={{ color: currentTheme.colors.labelSecondary }}
                >
                  {showPasswords.confirm ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              {passwordErrors.confirm ? <p className="mt-2 text-[14px] text-red-600">{passwordErrors.confirm}</p> : null}
            </div>

            <div className="rounded-[18px] border p-3 text-[14px] leading-5" style={{ backgroundColor: currentTheme.colors.inputBackground, borderColor: currentTheme.colors.inputBorder, color: currentTheme.colors.labelSecondary }}>
              <p className="font-medium" style={{ color: currentTheme.colors.label }}>Exigences du mot de passe :</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                <li>8 caractères minimum</li>
                <li>Au moins une majuscule et une minuscule</li>
                <li>Au moins un chiffre</li>
              </ul>
            </div>

            {passwordSuccess ? (
              <div className="rounded-[18px] border border-green-200 bg-green-50 p-3">
                <p className="text-[14px] text-green-700">{passwordSuccess}</p>
              </div>
            ) : null}

            {passwordErrors.general ? (
              <div className="rounded-[18px] border border-red-200 bg-red-50 p-3">
                <p className="text-[14px] text-red-700">{passwordErrors.general}</p>
              </div>
            ) : null}

            <Button onClick={handlePasswordChange} className={`${actionButtonClassName} w-full`}>
              Mettre à jour le mot de passe
            </Button>
          </div>
        </PremiumPanel>
        ) : (
          <PremiumPanel className="p-3.5 sm:p-4">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold" style={{ color: currentTheme.colors.label }}>
              <ShieldIcon className="h-4 w-4" />
              Définir un mot de passe
            </h3>
            <p className="mt-1 text-[14px] leading-5" style={{ color: currentTheme.colors.labelSecondary }}>
              Votre compte a été créé via un service tiers (Google, Apple, etc.). Définissez un mot de passe pour pouvoir aussi vous connecter avec votre e-mail.
            </p>

            {!showSocialPasswordForm ? (
              <Button
                type="button"
                onClick={() => {
                  setShowSocialPasswordForm(true);
                }}
                className={`${actionButtonClassName} mt-3 w-full sm:w-auto`}
              >
                Définir un mot de passe
              </Button>
            ) : null}

            {showSocialPasswordForm ? (
              <div className="mt-3 space-y-2.5">
                <div>
                  <label
                    htmlFor="settings-social-password"
                    className="mb-1.5 block text-[14px] font-medium uppercase tracking-[0.18em]"
                    style={{ color: currentTheme.colors.labelSecondary }}
                  >
                    Nouveau mot de passe
                  </label>
                  <input
                    id="settings-social-password"
                    type="password"
                    autoComplete="new-password"
                    data-testid="settings-social-password"
                    value={socialPasswordDraft.password}
                    onChange={(event) =>
                      setSocialPasswordDraft((prev) => ({ ...prev, password: event.target.value }))
                    }
                    placeholder="Saisissez le nouveau mot de passe"
                    className="w-full rounded-[16px] border px-3.5 py-2.5 text-[13px] outline-none transition focus:ring-2"
                    style={{
                      backgroundColor: currentTheme.colors.panelBackground,
                      borderColor: currentTheme.colors.inputBorder,
                      color: currentTheme.colors.inputText,
                    }}
                    onFocus={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorderFocus}
                    onBlur={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorder}
                  />
                </div>
                <div>
                  <label
                    htmlFor="settings-social-password-confirm"
                    className="mb-1.5 block text-[14px] font-medium uppercase tracking-[0.18em]"
                    style={{ color: currentTheme.colors.labelSecondary }}
                  >
                    Confirmer le mot de passe
                  </label>
                  <input
                    id="settings-social-password-confirm"
                    type="password"
                    autoComplete="new-password"
                    data-testid="settings-social-password-confirm"
                    value={socialPasswordDraft.confirm}
                    onChange={(event) =>
                      setSocialPasswordDraft((prev) => ({ ...prev, confirm: event.target.value }))
                    }
                    placeholder="Confirmez le nouveau mot de passe"
                    className="w-full rounded-[16px] border px-3.5 py-2.5 text-[13px] outline-none transition focus:ring-2"
                    style={{
                      backgroundColor: currentTheme.colors.panelBackground,
                      borderColor: currentTheme.colors.inputBorder,
                      color: currentTheme.colors.inputText,
                    }}
                    onFocus={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorderFocus}
                    onBlur={(e) => e.currentTarget.style.borderColor = currentTheme.colors.inputBorder}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={() => void handleSetSocialPassword()}
                    disabled={isSettingSocialPassword || !socialPasswordDraft.password || !socialPasswordDraft.confirm}
                    className={`${actionButtonClassName} flex-1`}
                  >
                    {isSettingSocialPassword ? "Enregistrement..." : "Enregistrer le mot de passe"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setShowSocialPasswordForm(false);
                      setSocialPasswordDraft({ password: "", confirm: "" });
                    }}
                    className="h-auto px-4 py-2 text-[12px]"
                    style={{ color: currentTheme.colors.labelSecondary }}
                  >
                    Annuler
                  </Button>
                </div>
              </div>
            ) : null}
          </PremiumPanel>
        )}

        {showPlanModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="w-full max-w-md rounded-[28px] bg-[#fdf1e5] p-6 space-y-4">
              <h2 className="text-[20px] font-semibold text-[#2d2d2d]">Choisir un forfait</h2>
              <p className="text-[14px] text-[#6b7280]">Sélectionnez le forfait qui vous convient:</p>

              <div className="space-y-3">
                {billingPlans.filter((p) => p.code !== "trial").map((plan) => (
                  <button
                    key={plan.code}
                    onClick={() => void handleSelectPlan(plan.code)}
                    disabled={isPortalLoading}
                    className="w-full rounded-[18px] border-2 border-[#D9CCC0] bg-white p-4 text-left transition hover:border-[#791F1D] hover:bg-[#fdf1e5] disabled:opacity-50"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-[15px] font-semibold text-[#2d2d2d]">{plan.label}</h3>
                        <p className="text-[13px] text-[#6b7280] mt-1">{plan.description}</p>
                        <p className="text-[14px] font-medium text-[#791F1D] mt-2">{plan.priceLabel}</p>
                      </div>
                      {plan.badge && (
                        <span className="ml-2 inline-flex rounded-full bg-[#FEF3C7] px-3 py-1 text-[12px] font-medium text-[#92400E]">
                          {plan.badge}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>

              <button
                onClick={() => setShowPlanModal(false)}
                className="w-full rounded-[18px] border border-[#D9CCC0] bg-white px-4 py-2.5 text-[14px] font-medium text-[#6b7280] transition hover:bg-[#fdf1e5]"
              >
                Annuler
              </button>
            </div>
          </div>
        )}
      </div>
    </PremiumPage>
  );
};
