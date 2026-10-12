import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCardIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  MailIcon,
  ShieldIcon,
  SparklesIcon,
} from "lucide-react";

import { useLanguage } from "../contexts/LanguageContext";
import { Button, Card, Field, Input, Modal, NinaPage, PageHeader, Tag, ninaButtonClasses, ninaInputClasses } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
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
  formatBillingDateLabel,
  getBillingStatusTone,
  loadBillingSnapshot,
  readBillingPlanPreference,
  resolveBillingAccessState,
  resolveBillingPlanPreference,
  writeBillingPlanPreference,
} from "../lib/billing";
import { isDbConfigured, db } from "../lib/dbClient";

type PasswordField = "current" | "new" | "confirm";

/**
 * Retourne le libellé accessible du bouton d'affichage/masquage d'un mot de passe.
 * Utilise la langue active pour générer le label aria-label approprié.
 *
 * @param {PasswordField} field Champ mot de passe concerné.
 * @param {boolean} isVisible Indique si la valeur est actuellement visible.
 * @param {function} t Fonction de traduction.
 * @returns {string} Texte d'aria-label adapté à l'état courant et à la langue.
 * @example
 * getPasswordToggleLabel("current", false, t);
 */
const getPasswordToggleLabel = (field: PasswordField, isVisible: boolean, t: (key: string) => string): string => {
  const fieldLabels: Record<PasswordField, string> = {
    current: t("settings.password.current"),
    new: t("settings.password.new"),
    confirm: t("settings.password.confirm"),
  };

  return `${isVisible ? t("common.hide") : t("common.show")} ${fieldLabels[field]}`;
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
  const { t } = useLanguage();
  const reveal = useStaggeredReveal();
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
  // Lien « finaliser mon abonnement » (e-mail de relance) : ouvre directement le choix de la formule.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("abonnement") === "1") setShowPlanModal(true);
  }, []);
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
    if (!user || !isDbConfigured || !db) {
      setBillingSnapshot(DEFAULT_BILLING_SNAPSHOT);
      setBillingError(isDbConfigured ? "" : t("error.billingNotConfigured"));
      return;
    }

    try {
      const snapshot = await loadBillingSnapshot(db, user);
      setBillingSnapshot(snapshot);
      setBillingError("");
    } catch (error) {
      setBillingSnapshot(DEFAULT_BILLING_SNAPSHOT);
      setBillingError(error instanceof Error ? error.message : t("error.billingLoadFailed"));
    }
  }, [user, t]);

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
      setBillingError(t("error.sessionInvalid"));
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
        setBillingError(error instanceof Error ? error.message : t("error.stripPortalFailed"));
      } finally {
        setIsPortalLoading(false);
      }
    } else {
      setShowPlanModal(true);
    }
  }, [billingSnapshot.stripeCustomerId, handleBillingRedirect, session?.access_token, t]);

  const handleSelectPlan = useCallback(async (plan: BillingPlanCode): Promise<void> => {
    if (!session?.access_token) {
      setBillingError(t("error.sessionInvalid"));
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
      setBillingError(error instanceof Error ? error.message : t("error.stripeCheckoutFailed"));
    } finally {
      setIsPortalLoading(false);
    }
  }, [handleBillingRedirect, session?.access_token, t]);

  const handleAvatarUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
        setBillingMessage(t("settings.avatar.readyToSave"));
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }, [t]);

  const handleAvatarRemove = useCallback((): void => {
    setAvatarUrl(null);
    setBillingMessage(t("settings.avatar.removed"));
  }, [t]);

  const handleUpdateEmail = useCallback(async (): Promise<void> => {
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed) {
      pushToast({ message: t("validation.emailRequired"), tone: "error" });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      pushToast({ message: t("validation.emailInvalid"), tone: "error" });
      return;
    }
    if (trimmed === (user?.email ?? "").toLowerCase()) {
      pushToast({ message: t("validation.emailSameAsCurrent"), tone: "error" });
      return;
    }
    if (!isDbConfigured || !db) {
      pushToast({ message: t("error.dbNotConfigured"), tone: "error" });
      return;
    }

    setIsUpdatingEmail(true);
    try {
      const { error } = await db.auth.updateUser({ email: trimmed });
      if (error) {
        const message = error.message ?? "";
        const isRateLimit =
          error.status === 429 ||
          /rate.?limit/i.test(message) ||
          /too many requests/i.test(message);
        pushToast({
          tone: "error",
          message: isRateLimit
            ? t("error.emailRateLimit")
            : message || t("error.emailUpdateFailed"),
        });
        return;
      }
      pushToast({
        tone: "success",
        message: t("success.emailConfirmationSent").replace("{email}", trimmed),
      });
      setNewEmail("");
    } catch (error) {
      pushToast({
        tone: "error",
        message: error instanceof Error ? error.message : t("error.unexpected"),
      });
    } finally {
      setIsUpdatingEmail(false);
    }
  }, [newEmail, user?.email, pushToast, t]);

  const handleSetSocialPassword = useCallback(async (): Promise<void> => {
    const { password, confirm } = socialPasswordDraft;
    if (password.length < 8) {
      pushToast({ message: t("validation.passwordTooShort"), tone: "error" });
      return;
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      pushToast({ message: t("validation.passwordWeak"), tone: "error" });
      return;
    }
    if (password !== confirm) {
      pushToast({ message: t("validation.passwordMismatch"), tone: "error" });
      return;
    }
    if (!isDbConfigured || !db) {
      pushToast({ message: t("error.dbNotConfigured"), tone: "error" });
      return;
    }

    setIsSettingSocialPassword(true);
    try {
      const { error } = await db.auth.updateUser({ password });
      if (error) {
        pushToast({
          tone: "error",
          message: error.message || t("settings.socialPassword.setSuccess"),
        });
        return;
      }
      pushToast({ tone: "success", message: t("settings.socialPassword.setSuccess") });
      setSocialPasswordDraft({ password: "", confirm: "" });
      setShowSocialPasswordForm(false);
    } catch (error) {
      pushToast({
        tone: "error",
        message: error instanceof Error ? error.message : t("error.unexpected"),
      });
    } finally {
      setIsSettingSocialPassword(false);
    }
  }, [socialPasswordDraft, pushToast, t]);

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
        current: t("settings.passwordSecurity.errors.currentRequired"),
      }));
      return;
    }

    if (passwordData.newPassword.length < 8) {
      setPasswordErrors((prev) => ({
        ...prev,
        new: t("settings.passwordSecurity.errors.tooShort"),
      }));
      return;
    }
    if (!/(?=.*[a-z])/.test(passwordData.newPassword)) {
      setPasswordErrors((prev) => ({
        ...prev,
        new: t("settings.passwordSecurity.errors.needsLowercase"),
      }));
      return;
    }
    if (!/(?=.*[A-Z])/.test(passwordData.newPassword)) {
      setPasswordErrors((prev) => ({
        ...prev,
        new: t("settings.passwordSecurity.errors.needsUppercase"),
      }));
      return;
    }
    if (!/(?=.*\d)/.test(passwordData.newPassword)) {
      setPasswordErrors((prev) => ({
        ...prev,
        new: t("settings.passwordSecurity.errors.needsDigit"),
      }));
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordErrors((prev) => ({
        ...prev,
        confirm: t("settings.passwordSecurity.errors.mismatch"),
      }));
      return;
    }

    setTimeout(() => {
      setPasswordSuccess(t("settings.passwordSecurity.success"));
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

  const getToggleLabel = (field: PasswordField): string =>
    getPasswordToggleLabel(field, showPasswords[field], t);

  const statusLabel = useMemo(() => getBillingStatusLabel(billingSnapshot.subscriptionStatus), [billingSnapshot.subscriptionStatus]);
  const statusTone = useMemo(() => getBillingStatusTone(billingSnapshot.subscriptionStatus), [billingSnapshot.subscriptionStatus]);
  const billingIntervalLabel = useMemo(
    () => getBillingIntervalLabel(billingSnapshot.billingInterval),
    [billingSnapshot.billingInterval],
  );
  const hasPortalAccess = Boolean(billingSnapshot.stripeCustomerId);
  // Formule « Test » ouverte par l'équipe Nina : pas de facturation, seulement une date de fin.
  const isTestPlan = billingSnapshot.planName === "Test" && billingSnapshot.subscriptionStatus === "trialing";
  const billingAccess = useMemo(
    () => resolveBillingAccessState(billingSnapshot),
    [billingSnapshot],
  );
  const availableBillingPlans = useMemo(
    () => getAvailableBillingPlansForInterval(billingSnapshot.billingInterval),
    [billingSnapshot.billingInterval],
  );
  const statusTagTone = billingAccess.isTrialExpired
    ? ("tint" as const)
    : statusTone === "success"
      ? ("sage" as const)
      : statusTone === "danger"
        ? ("tint" as const)
        : ("gold" as const);

  const passwordInput = (
    id: string,
    field: PasswordField,
    value: string,
    onChange: (value: string) => void,
    placeholder: string,
    error: string,
  ) => (
    <div>
      <div className="relative">
        <input
          id={id}
          type={showPasswords[field] ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={`${ninaInputClasses()} pr-14 ${error ? "ring-2 ring-nina-bordeaux" : ""}`}
        />
        <button
          type="button"
          onClick={() => togglePasswordVisibility(field)}
          aria-label={getToggleLabel(field)}
          className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-nina-bordeaux hover:bg-nina-sand"
        >
          {showPasswords[field] ? <EyeOffIcon className="h-4 w-4" strokeWidth={2.5} /> : <EyeIcon className="h-4 w-4" strokeWidth={2.5} />}
        </button>
      </div>
      {error ? <p className="mt-1.5 pl-5 text-[13px] font-semibold text-nina-bordeaux">{error}</p> : null}
    </div>
  );

  const initial = (profile.name || profile.email || "?").trim().charAt(0).toUpperCase();

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        tags={
          <>
            <Tag tone="gold" icon={<SparklesIcon className="h-3.5 w-3.5" strokeWidth={2.5} />}>
              Plan {billingSnapshot.planName}
              {billingIntervalLabel && !isTestPlan ? ` ${billingIntervalLabel.toLowerCase()}` : ""}
            </Tag>
            <Tag tone={statusTagTone}>{billingAccess.isTrialExpired ? t("settings.billing.trialExpired") : statusLabel}</Tag>
          </>
        }
        title={t("settings.title")}
        description={t("settings.description")}
        actions={<Button>{t("settings.profileSection.save")}</Button>}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card {...reveal("lg:col-span-7 self-start")}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-nina-bordeaux font-display text-[32px] text-nina-card">
              {avatarUrl ? (
                <img src={avatarUrl} alt={t("settings.profileSection.title")} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                initial
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[22px] font-normal leading-tight">{t("settings.profileSection.title")}</h2>
              <p className="text-[14px] text-nina-muted">{t("settings.profileSection.description")}</p>
            </div>
            <div className="flex gap-2">
              <label className={`${ninaButtonClasses("primary", "sm")} cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-nina-bordeaux`}>
                {t("settings.profileSection.upload")}
                <input type="file" accept="image/*" className="sr-only" onChange={handleAvatarUpload} />
              </label>
              <Button variant="secondary" size="sm" onClick={handleAvatarRemove} disabled={!avatarUrl}>
                {t("settings.profileSection.remove")}
              </Button>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label={t("settings.profile.fullName")} htmlFor="settings-full-name">
              <Input
                id="settings-full-name"
                type="text"
                value={profile.name}
                placeholder={t("settings.profileSection.defaultName")}
                onChange={(event) => setProfile((prev) => ({ ...prev, name: event.target.value }))}
              />
            </Field>
            <Field label={t("settings.profile.email")} htmlFor="settings-email">
              <Input id="settings-email" type="email" value={profile.email} readOnly className="cursor-default text-nina-muted" />
            </Field>
          </div>

          <div className="mt-5 rounded-[22px] bg-nina-field p-5">
            <div className="flex items-center gap-2">
              <MailIcon className="h-4 w-4 text-nina-bordeaux" strokeWidth={2.5} />
              <h3 className="text-[15px] font-bold">{t("settings.email.title")}</h3>
            </div>
            <p className="mt-1 text-[13px] text-nina-muted">{t("settings.email.description")}</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                surface="card"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t("settings.email.placeholder")}
                aria-label={t("settings.email.title")}
                data-testid="settings-new-email"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                disabled={isUpdatingEmail}
                className="flex-1"
              />
              <Button onClick={() => void handleUpdateEmail()} disabled={isUpdatingEmail || !newEmail.trim()}>
                {isUpdatingEmail ? t("settings.email.updating") : t("settings.email.update")}
              </Button>
            </div>
          </div>
        </Card>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card tone="bordeaux" {...reveal()}>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-[13px] font-bold text-nina-tint">
                <CreditCardIcon className="h-4 w-4" strokeWidth={2.5} />
                {t("settings.billing.title")}
              </span>
              <span data-testid="settings-billing-status">
                <Tag tone={statusTagTone}>{billingAccess.isTrialExpired ? t("settings.billing.trialExpired") : statusLabel}</Tag>
              </span>
            </div>
            <p className="mt-4 font-display text-[28px] leading-tight" data-testid="settings-current-offer">
              {billingAccess.isTrialExpired
                ? t("settings.billing.trialExpired")
                : isTestPlan
                  ? `Test · jusqu'au ${formatBillingDateLabel(billingSnapshot.currentPeriodEnd)}`
                  : `${billingSnapshot.planName} · ${billingIntervalLabel}`}
            </p>
            <p className="mt-1 text-[14px] text-nina-tint">
              {billingAccess.isTrialExpired
                ? t("settings.billing.trialEndedMessage")
                : isTestPlan
                  ? "Accès complet offert pour tester Nina, sans carte bancaire."
                  : billingSnapshot.cancelAtPeriodEnd
                  ? t("settings.billing.cancelledAtPeriodEnd")
                  : t("settings.billing.autoRenewal")}
            </p>
            {billingAccess.isTrialExpired ? (
              <Button variant="secondary" className="mt-4 w-full" onClick={() => void handlePortal()} disabled={isPortalLoading}>
                <ExternalLinkIcon className="h-4 w-4" strokeWidth={2.5} />
                {isPortalLoading
                  ? t("settings.billing.openingPortal")
                  : hasPortalAccess
                    ? t("settings.billing.changeSubscription")
                    : "Procéder au paiement"}
              </Button>
            ) : null}
            {billingAccess.isTrialExpired && !hasPortalAccess ? null : (
              <Button variant="light" className="mt-4 w-full" onClick={() => void handlePortal()} disabled={isPortalLoading}>
                <ExternalLinkIcon className="h-4 w-4" strokeWidth={2.5} />
                {isPortalLoading
                  ? t("settings.billing.openingPortal")
                  : hasPortalAccess
                    ? t("settings.billing.manageSubscription")
                    : "Choisir un forfait"}
              </Button>
            )}
            {billingMessage ? <p className="mt-3 text-[13px] font-semibold text-nina-card">{billingMessage}</p> : null}
            {billingError ? <p className="mt-3 rounded-[16px] bg-nina-card px-3 py-2 text-[13px] font-semibold text-nina-bordeaux">{billingError}</p> : null}
          </Card>

          {userHasPassword ? (
            <Card {...reveal()}>
              <div className="flex items-center gap-2">
                <ShieldIcon className="h-4 w-4 text-nina-bordeaux" strokeWidth={2.5} />
                <h2 className="font-display text-[22px] font-normal leading-tight">{t("settings.passwordSecurity.title")}</h2>
              </div>
              <p className="mt-1 text-[14px] text-nina-muted">{t("settings.passwordSecurity.description")}</p>
              <div className="mt-4 flex flex-col gap-3">
                <label htmlFor="settings-current-password" className="sr-only">{t("settings.passwordSecurity.current")}</label>
                {passwordInput(
                  "settings-current-password",
                  "current",
                  passwordData.currentPassword,
                  (value) => setPasswordData((prev) => ({ ...prev, currentPassword: value })),
                  t("settings.passwordSecurity.currentPlaceholder"),
                  passwordErrors.current,
                )}
                <label htmlFor="settings-new-password" className="sr-only">{t("settings.passwordSecurity.new")}</label>
                {passwordInput(
                  "settings-new-password",
                  "new",
                  passwordData.newPassword,
                  (value) => setPasswordData((prev) => ({ ...prev, newPassword: value })),
                  t("settings.passwordSecurity.newPlaceholder"),
                  passwordErrors.new,
                )}
                <label htmlFor="settings-confirm-password" className="sr-only">{t("settings.passwordSecurity.confirm")}</label>
                {passwordInput(
                  "settings-confirm-password",
                  "confirm",
                  passwordData.confirmPassword,
                  (value) => setPasswordData((prev) => ({ ...prev, confirmPassword: value })),
                  t("settings.passwordSecurity.confirmPlaceholder"),
                  passwordErrors.confirm,
                )}
                <div className="rounded-[20px] bg-nina-field px-4 py-3 text-[13px] text-nina-muted">
                  <p className="font-bold text-nina-ink">{t("settings.passwordSecurity.requirements")}</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    <li>{t("settings.passwordSecurity.req1")}</li>
                    <li>{t("settings.passwordSecurity.req2")}</li>
                    <li>{t("settings.passwordSecurity.req3")}</li>
                  </ul>
                </div>
                {passwordSuccess ? (
                  <div className="rounded-[20px] bg-nina-sage-bg px-4 py-3 text-[14px] font-semibold text-nina-sage-ink">{passwordSuccess}</div>
                ) : null}
                {passwordErrors.general ? (
                  <div className="rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{passwordErrors.general}</div>
                ) : null}
                <Button variant="secondary" className="w-full" onClick={handlePasswordChange}>
                  {t("settings.passwordSecurity.update")}
                </Button>
              </div>
            </Card>
          ) : (
            <Card {...reveal()}>
              <div className="flex items-center gap-2">
                <ShieldIcon className="h-4 w-4 text-nina-bordeaux" strokeWidth={2.5} />
                <h2 className="font-display text-[22px] font-normal leading-tight">{t("settings.socialPassword.title")}</h2>
              </div>
              <p className="mt-1 text-[14px] leading-relaxed text-nina-muted">{t("settings.socialPassword.description")}</p>
              {!showSocialPasswordForm ? (
                <Button variant="secondary" className="mt-4 w-full" onClick={() => setShowSocialPasswordForm(true)}>
                  {t("settings.socialPassword.save")}
                </Button>
              ) : (
                <div className="mt-4 flex flex-col gap-3">
                  <Field label={t("settings.socialPassword.newPassword")} htmlFor="settings-social-password">
                    <Input
                      id="settings-social-password"
                      type="password"
                      autoComplete="new-password"
                      data-testid="settings-social-password"
                      value={socialPasswordDraft.password}
                      onChange={(event) => setSocialPasswordDraft((prev) => ({ ...prev, password: event.target.value }))}
                      placeholder={t("settings.socialPassword.newPlaceholder")}
                    />
                  </Field>
                  <Field label={t("settings.socialPassword.confirm")} htmlFor="settings-social-password-confirm">
                    <Input
                      id="settings-social-password-confirm"
                      type="password"
                      autoComplete="new-password"
                      data-testid="settings-social-password-confirm"
                      value={socialPasswordDraft.confirm}
                      onChange={(event) => setSocialPasswordDraft((prev) => ({ ...prev, confirm: event.target.value }))}
                      placeholder={t("settings.socialPassword.confirmPlaceholder")}
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      className="flex-1"
                      onClick={() => void handleSetSocialPassword()}
                      disabled={isSettingSocialPassword || !socialPasswordDraft.password || !socialPasswordDraft.confirm}
                    >
                      {isSettingSocialPassword ? t("settings.socialPassword.saving") : t("settings.socialPassword.save")}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setShowSocialPasswordForm(false);
                        setSocialPasswordDraft({ password: "", confirm: "" });
                      }}
                    >
                      {t("common.cancel")}
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={showPlanModal}
        onClose={() => setShowPlanModal(false)}
        title={t("settings.planModal.title")}
        description={t("settings.planModal.description")}
      >
        <div className="flex flex-col gap-2">
          {billingPlans
            .filter((p) => p.code !== "trial")
            .map((plan) => (
              <button
                type="button"
                key={plan.code}
                onClick={() => void handleSelectPlan(plan.code)}
                disabled={isPortalLoading}
                className="flex w-full items-start justify-between gap-3 rounded-[20px] bg-nina-field p-4 text-left transition-colors hover:bg-nina-sand disabled:opacity-50"
              >
                <div>
                  <h3 className="text-[15px] font-bold">{plan.label}</h3>
                  <p className="mt-1 text-[13px] text-nina-muted">{plan.description}</p>
                  <p className="mt-2 text-[14px] font-bold text-nina-bordeaux">{plan.priceLabel}</p>
                </div>
                {plan.badge ? <Tag tone="gold">{plan.badge}</Tag> : null}
              </button>
            ))}
        </div>
        <Button variant="secondary" className="mt-4 w-full" onClick={() => setShowPlanModal(false)}>
          {t("common.cancel")}
        </Button>
      </Modal>
    </NinaPage>
  );
};
