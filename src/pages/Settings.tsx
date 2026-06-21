import React, { useEffect, useState } from "react";
import { CreditCardIcon, EyeIcon, EyeOffIcon, ShieldIcon, SparklesIcon, UserIcon } from "lucide-react";

import { Button } from "../components/ui/button";
import { PremiumHero, PremiumPage, PremiumPanel } from "../components/PremiumPage";
import { useLanguage } from "../contexts/LanguageContext";
import { useAuth } from "../hooks/useAuth";

type PasswordField = "current" | "new" | "confirm";

/**
 * Page Paramètres affichant les informations de profil (issues de Supabase), la gestion du mot de passe et la facturation.
 *
 * @returns {JSX.Element} L'UI de la page Settings.
 * @throws {Error} Si le composant est rendu hors d'un `LanguageProvider` (hook `useLanguage`).
 * @throws {Error} Si le composant est rendu hors d'un `AuthProvider` (hook `useAuth`).
 * @example
 * // Route React Router
 * <Route path="/settings" element={<Settings />} />
 */
export const Settings = (): JSX.Element => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [settings, setSettings] = useState(() => ({
    profile: {
      name: "",
      email: "",
    },
    billing: {
      plan: "Premium",
      nextBilling: "2026-07-15",
      amount: "€49.99",
    },
  }));

  /**
   * Métadonnées utilisateur Supabase (provider OAuth, profil, etc.) utilisées pour enrichir l'UI.
   * Les champs observés ici sont notamment `full_name`, `name`, `picture` et `avatar_url`.
   *
   * @type {Record<string, unknown>}
   */
  const userMetadata = (user?.user_metadata ?? {}) as Record<string, unknown>;

  /**
   * Nom d'affichage dérivé des métadonnées Supabase (`full_name` ou `name`).
   *
   * @type {string}
   */
  const userDisplayName = (() => {
    const fullName = userMetadata.full_name;
    if (typeof fullName === "string" && fullName.trim()) return fullName;
    const name = userMetadata.name;
    if (typeof name === "string" && name.trim()) return name;
    return "";
  })();

  /**
   * URL d'avatar dérivée des métadonnées Supabase (`picture` ou `avatar_url`).
   *
   * @type {string | null}
   */
  const userAvatarUrl = (() => {
    const picture = userMetadata.picture;
    if (typeof picture === "string" && picture.trim()) return picture;
    const avatarUrl = userMetadata.avatar_url;
    if (typeof avatarUrl === "string" && avatarUrl.trim()) return avatarUrl;
    return null;
  })();

  useEffect(() => {
    if (!user) return;

    setSettings((prev) => ({
      ...prev,
      profile: {
        name: userDisplayName || prev.profile.name,
        email: user.email ?? prev.profile.email,
      },
    }));
  }, [user, user?.email, userDisplayName]);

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

  /**
   * Valide un mot de passe selon des règles minimales (longueur, minuscules, majuscules, chiffres).
   *
   * @param {string} password Mot de passe à valider.
   * @returns {string} Message d'erreur si invalide, sinon une chaîne vide.
   * @example
   * const error = validatePassword("Test1234");
   * if (error) console.error(error);
   */
  const validatePassword = (password: string): string => {
    if (password.length < 8) {
      return "Password must be at least 8 characters long";
    }
    if (!/(?=.*[a-z])/.test(password)) {
      return "Password must contain at least one lowercase letter";
    }
    if (!/(?=.*[A-Z])/.test(password)) {
      return "Password must contain at least one uppercase letter";
    }
    if (!/(?=.*\d)/.test(password)) {
      return "Password must contain at least one number";
    }
    return "";
  };

  /**
   * Lance la procédure de changement de mot de passe côté UI (validation puis feedback utilisateur).
   *
   * @returns {void}
   * @remarks
   * Actuellement, le changement est simulé via `setTimeout`. Dans une implémentation réelle,
   * cette fonction doit appeler une API (ex: Supabase `updateUser`) et renseigner `passwordErrors.general`
   * en cas d'échec serveur.
   * @example
   * <Button onClick={handlePasswordChange}>Change Password</Button>
   */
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
        current: "Current password is required",
      }));
      return;
    }

    const newPasswordError = validatePassword(passwordData.newPassword);
    if (newPasswordError) {
      setPasswordErrors((prev) => ({
        ...prev,
        new: newPasswordError,
      }));
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordErrors((prev) => ({
        ...prev,
        confirm: "Passwords do not match",
      }));
      return;
    }

    setTimeout(() => {
      setPasswordSuccess("Password changed successfully!");
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    }, 1000);
  };

  /**
   * Alterne l'affichage (masqué/visible) d'un champ mot de passe.
   *
   * @param {PasswordField} field Le champ concerné.
   * @returns {void}
   * @example
   * togglePasswordVisibility("new");
   */
  const togglePasswordVisibility = (field: PasswordField): void => {
    setShowPasswords((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  return (
    <PremiumPage>
      <PremiumHero
        eyebrow="Réglages premium"
        title={t('settings.title')}
        description={t('settings.subtitle')}
        badge="Sécurité & facturation"
        meta={
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/10 px-3 py-1">
              <SparklesIcon className="h-3.5 w-3.5" />
              Plan {settings.billing.plan}
            </span>
            <span className="inline-flex rounded-full border border-white/12 bg-white/10 px-3 py-1">
              Profil sécurisé
            </span>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <PremiumPanel className="p-5 sm:p-6 lg:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-[22px] font-semibold text-[#1f1838]">Profil administrateur</h2>
              <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[#6c6485]">
                Centralisez vos informations de compte et gardez une présentation homogène avec le reste du cockpit premium.
              </p>
            </div>
            <Button className="rounded-[18px] bg-[#1f1838] px-5 py-2.5 text-[12px] text-white hover:bg-[#2a2146]">
              Save Changes
            </Button>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
            <div className="rounded-[24px] border border-[#ece6f6] bg-[#f7f4fb] p-5">
              <div className="flex flex-col items-center text-center">
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[#d9d0ec] shadow-[0_18px_40px_rgba(87,54,145,0.12)]">
                  {userAvatarUrl ? (
                    <img
                      src={userAvatarUrl}
                      alt="Avatar"
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon className="h-8 w-8 text-[#2d2d2d]" />
                  )}
                </div>
                <div className="mt-4 text-[16px] font-semibold text-[#1f1838]">{settings.profile.name || "Compte premium"}</div>
                <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8a7ca8]">PREMIUM</div>
                <div className="mt-4 w-full space-y-2 rounded-[18px] border border-white bg-white/90 p-4 text-left shadow-[0_10px_30px_rgba(87,54,145,0.08)]">
                  <div className="text-[11px] uppercase tracking-[0.24em] text-[#8a7ca8]">Email principal</div>
                  <div className="break-all text-[13px] font-medium text-[#2d2d2d]">{settings.profile.email || "—"}</div>
                </div>
                <div className="mt-4 flex w-full gap-2">
                  <Button type="button" variant="outline" className="flex-1 rounded-[16px] border-[#ddd4ee] bg-white text-[12px] text-[#1f1838] hover:bg-[#f5f1fb]">
                    Upload
                  </Button>
                  <Button type="button" variant="outline" className="flex-1 rounded-[16px] border-[#ddd4ee] bg-white text-[12px] text-[#1f1838] hover:bg-[#f5f1fb]">
                    Remove
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid gap-4">
              <div className="rounded-[22px] border border-[#ece6f6] bg-white p-5 shadow-[0_12px_35px_rgba(87,54,145,0.06)]">
                <h3 className="flex items-center gap-2 text-[14px] font-semibold text-[#1f1838]">
                  <UserIcon className="h-4 w-4" />
                  Profile Information
                </h3>
                <p className="mt-2 text-[12px] leading-5 text-[#6c6485]">
                  Mettez à jour les informations utilisées dans votre espace administrateur premium.
                </p>
              </div>

              <div className="rounded-[22px] border border-[#ece6f6] bg-white p-5 shadow-[0_12px_35px_rgba(87,54,145,0.06)]">
                <div>
                  <label className="mb-2 block text-[11px] font-medium uppercase tracking-[0.2em] text-[#8a7ca8]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={settings.profile.name}
                    className="w-full rounded-[16px] border border-[#ddd4ee] bg-[#fcfbff] px-4 py-3 text-[13px] text-[#2d2d2d] outline-none transition focus:border-[#b8a8d1] focus:ring-2 focus:ring-[#ece5f8]"
                    onChange={(event) => setSettings((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, name: event.target.value },
                    }))}
                  />
                </div>
              </div>

              <div className="rounded-[22px] border border-[#ece6f6] bg-white p-5 shadow-[0_12px_35px_rgba(87,54,145,0.06)]">
                <div>
                  <label className="mb-2 block text-[11px] font-medium uppercase tracking-[0.2em] text-[#8a7ca8]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={settings.profile.email}
                    className="w-full rounded-[16px] border border-[#ddd4ee] bg-[#fcfbff] px-4 py-3 text-[13px] text-[#2d2d2d] outline-none transition focus:border-[#b8a8d1] focus:ring-2 focus:ring-[#ece5f8]"
                    onChange={(event) => setSettings((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, email: event.target.value },
                    }))}
                  />
                </div>
              </div>
            </div>
          </div>
        </PremiumPanel>

        <div className="space-y-6">
          <PremiumPanel className="p-5 sm:p-6">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[#1f1838]">
              <ShieldIcon className="h-4 w-4" />
              Password Settings
            </h3>
            <p className="mt-2 text-[12px] leading-5 text-[#6c6485]">
              Renforcez la sécurité du compte en mettant à jour votre mot de passe administrateur.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-2 block text-[11px] font-medium uppercase tracking-[0.2em] text-[#8a7ca8]">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showPasswords.current ? "text" : "password"}
                    value={passwordData.currentPassword}
                    className={`w-full rounded-[16px] border bg-[#fcfbff] px-4 py-3 pr-12 text-[13px] text-[#2d2d2d] outline-none transition focus:ring-2 focus:ring-[#ece5f8] ${
                      passwordErrors.current ? "border-red-500" : "border-[#ddd4ee] focus:border-[#b8a8d1]"
                    }`}
                    onChange={(event) => setPasswordData((prev) => ({
                      ...prev,
                      currentPassword: event.target.value,
                    }))}
                    placeholder="Enter current password"
                  />
                  <button
                    type="button"
                    onClick={() => togglePasswordVisibility("current")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] transition hover:bg-[#f3eefb] hover:text-[#1f1838]"
                  >
                    {showPasswords.current ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                  </button>
                </div>
                {passwordErrors.current ? <p className="mt-2 text-[11px] text-red-600">{passwordErrors.current}</p> : null}
              </div>

              <div>
                <label className="mb-2 block text-[11px] font-medium uppercase tracking-[0.2em] text-[#8a7ca8]">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPasswords.new ? "text" : "password"}
                    value={passwordData.newPassword}
                    className={`w-full rounded-[16px] border bg-[#fcfbff] px-4 py-3 pr-12 text-[13px] text-[#2d2d2d] outline-none transition focus:ring-2 focus:ring-[#ece5f8] ${
                      passwordErrors.new ? "border-red-500" : "border-[#ddd4ee] focus:border-[#b8a8d1]"
                    }`}
                    onChange={(event) => setPasswordData((prev) => ({
                      ...prev,
                      newPassword: event.target.value,
                    }))}
                    placeholder="Enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => togglePasswordVisibility("new")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] transition hover:bg-[#f3eefb] hover:text-[#1f1838]"
                  >
                    {showPasswords.new ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                  </button>
                </div>
                {passwordErrors.new ? <p className="mt-2 text-[11px] text-red-600">{passwordErrors.new}</p> : null}
              </div>

              <div>
                <label className="mb-2 block text-[11px] font-medium uppercase tracking-[0.2em] text-[#8a7ca8]">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showPasswords.confirm ? "text" : "password"}
                    value={passwordData.confirmPassword}
                    className={`w-full rounded-[16px] border bg-[#fcfbff] px-4 py-3 pr-12 text-[13px] text-[#2d2d2d] outline-none transition focus:ring-2 focus:ring-[#ece5f8] ${
                      passwordErrors.confirm ? "border-red-500" : "border-[#ddd4ee] focus:border-[#b8a8d1]"
                    }`}
                    onChange={(event) => setPasswordData((prev) => ({
                      ...prev,
                      confirmPassword: event.target.value,
                    }))}
                    placeholder="Confirm new password"
                  />
                  <button
                    type="button"
                    onClick={() => togglePasswordVisibility("confirm")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] transition hover:bg-[#f3eefb] hover:text-[#1f1838]"
                  >
                    {showPasswords.confirm ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                  </button>
                </div>
                {passwordErrors.confirm ? <p className="mt-2 text-[11px] text-red-600">{passwordErrors.confirm}</p> : null}
              </div>

              <div className="rounded-[18px] border border-[#ece6f6] bg-[#f8f5fc] p-4 text-[12px] leading-6 text-[#6c6485]">
                <p className="font-medium text-[#1f1838]">Password requirements:</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  <li>At least 8 characters long</li>
                  <li>Contains uppercase and lowercase letters</li>
                  <li>Contains at least one number</li>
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

              <Button
                onClick={handlePasswordChange}
                className="w-full rounded-[18px] bg-[#1f1838] px-4 py-3 text-[12px] text-white hover:bg-[#2a2146]"
              >
                Change Password
              </Button>
            </div>
          </PremiumPanel>

          <PremiumPanel className="p-5 sm:p-6">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[#1f1838]">
              <CreditCardIcon className="h-4 w-4" />
              Billing Information
            </h3>
            <p className="mt-2 text-[12px] leading-5 text-[#6c6485]">
              Suivez votre abonnement premium et les prochaines échéances depuis le même niveau de finition que les autres pages.
            </p>

            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-between rounded-[18px] border border-[#ece6f6] bg-[#fcfbff] px-4 py-3">
                <span className="text-[12px] text-[#6c6485]">Current Plan</span>
                <span className="text-[12px] font-semibold text-[#1f1838]">{settings.billing.plan}</span>
              </div>
              <div className="flex items-center justify-between rounded-[18px] border border-[#ece6f6] bg-[#fcfbff] px-4 py-3">
                <span className="text-[12px] text-[#6c6485]">Next Billing Date</span>
                <span className="text-[12px] font-semibold text-[#1f1838]">{settings.billing.nextBilling}</span>
              </div>
              <div className="flex items-center justify-between rounded-[18px] border border-[#ece6f6] bg-[#fcfbff] px-4 py-3">
                <span className="text-[12px] text-[#6c6485]">Amount</span>
                <span className="text-[12px] font-semibold text-[#1f1838]">{settings.billing.amount}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Button className="flex-1 rounded-[18px] bg-[#1f1838] px-4 py-3 text-[12px] text-white hover:bg-[#2a2146]">
                Upgrade Plan
              </Button>
              <Button variant="outline" className="flex-1 rounded-[18px] border-[#ddd4ee] bg-white px-4 py-3 text-[12px] text-[#1f1838] hover:bg-[#f5f1fb]">
                View Invoices
              </Button>
            </div>
          </PremiumPanel>
        </div>
      </div>
    </PremiumPage>
  );
};
