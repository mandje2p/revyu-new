import { useEffect, useState } from "react";
import { CreditCardIcon, EyeIcon, EyeOffIcon, ShieldIcon, SparklesIcon, UserIcon } from "lucide-react";

import { Button } from "../components/ui/button";
import { PremiumHero, PremiumPage, PremiumPanel } from "../components/PremiumPage";
import { useAuth } from "../hooks/useAuth";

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
 * Formate une date ISO pour l'affichage de la facturation en français court.
 *
 * @param {string} isoDate Date au format ISO (`YYYY-MM-DD`).
 * @returns {string} Date formatée pour l'interface française.
 * @example
 * getFrenchBillingDate("2026-07-15");
 */
const getFrenchBillingDate = (isoDate: string): string =>
  new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${isoDate}T00:00:00`));

/**
 * Page Paramètres affichant les informations de profil (issues de Supabase), la gestion du mot de passe et la facturation.
 *
 * @returns {JSX.Element} L'UI de la page Settings.
 * @throws {Error} Si le composant est rendu hors d'un `AuthProvider` (hook `useAuth`).
 * @example
 * // Route React Router
 * <Route path="/settings" element={<Settings />} />
 */
export const Settings = (): JSX.Element => {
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
  const nextBillingDateLabel = getFrenchBillingDate(settings.billing.nextBilling);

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
      return "Le mot de passe doit contenir au moins 8 caractères";
    }
    if (!/(?=.*[a-z])/.test(password)) {
      return "Le mot de passe doit contenir au moins une minuscule";
    }
    if (!/(?=.*[A-Z])/.test(password)) {
      return "Le mot de passe doit contenir au moins une majuscule";
    }
    if (!/(?=.*\d)/.test(password)) {
      return "Le mot de passe doit contenir au moins un chiffre";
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
        current: "Le mot de passe actuel est requis",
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
        title="Paramètres du compte"
        description="Gérez vos préférences de compte et vos réglages de sécurité."
        badge="Sécurité & facturation"
        className="px-4 py-3 sm:px-5 sm:py-4"
        meta={
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/10 px-3 py-1 text-[11px]">
              <SparklesIcon className="h-3.5 w-3.5" />
              Plan {settings.billing.plan}
            </span>
            <span className="inline-flex rounded-full border border-white/12 bg-white/10 px-3 py-1 text-[11px]">
              Compte administrateur sécurisé
            </span>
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
            <Button className={`${actionButtonClassName} w-full sm:w-auto`}>
              Enregistrer les modifications
            </Button>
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
                <div className="mt-2.5 text-[14px] font-semibold text-[#1f1838]">{settings.profile.name || "Compte premium"}</div>
                <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#8a7ca8]">Premium</div>
                <div className="mt-2.5 w-full space-y-1.5 rounded-[18px] border border-white bg-white/90 p-2.5 text-left shadow-[0_10px_24px_rgba(87,54,145,0.08)]">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-[#8a7ca8]">Email principal</div>
                  <div className="break-all text-[12px] font-medium text-[#2d2d2d]">{settings.profile.email || "—"}</div>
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
                      value={settings.profile.name}
                      className="w-full rounded-[16px] border border-[#ddd4ee] bg-[#fcfbff] px-3.5 py-2.5 text-[13px] text-[#2d2d2d] outline-none transition focus:border-[#b8a8d1] focus:ring-2 focus:ring-[#ece5f8]"
                      onChange={(event) => setSettings((prev) => ({
                        ...prev,
                        profile: { ...prev.profile, name: event.target.value },
                      }))}
                    />
                  </div>

                  <div>
                    <label htmlFor="settings-email" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.18em] text-[#8a7ca8]">
                      Adresse e-mail
                    </label>
                    <input
                      id="settings-email"
                      type="email"
                      value={settings.profile.email}
                      className="w-full rounded-[16px] border border-[#ddd4ee] bg-[#fcfbff] px-3.5 py-2.5 text-[13px] text-[#2d2d2d] outline-none transition focus:border-[#b8a8d1] focus:ring-2 focus:ring-[#ece5f8]"
                      onChange={(event) => setSettings((prev) => ({
                        ...prev,
                        profile: { ...prev.profile, email: event.target.value },
                      }))}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </PremiumPanel>

        <div className="space-y-3">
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
                    onChange={(event) => setPasswordData((prev) => ({
                      ...prev,
                      currentPassword: event.target.value,
                    }))}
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
                    onChange={(event) => setPasswordData((prev) => ({
                      ...prev,
                      newPassword: event.target.value,
                    }))}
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
                    onChange={(event) => setPasswordData((prev) => ({
                      ...prev,
                      confirmPassword: event.target.value,
                    }))}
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

              <Button
                onClick={handlePasswordChange}
                className={`${actionButtonClassName} w-full`}
              >
                Mettre à jour le mot de passe
              </Button>
            </div>
          </PremiumPanel>

          <PremiumPanel className="p-3.5 sm:p-4">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-[#1f1838]">
              <CreditCardIcon className="h-4 w-4" />
              Facturation
            </h3>
            <p className="mt-1 text-[11px] leading-5 text-[#6c6485]">
              Gardez un suivi rapide de votre offre, de l'échéance et du montant facturé.
            </p>

            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <div className="rounded-[18px] border border-[#ece6f6] bg-[#fcfbff] px-3.5 py-3">
                <span className="text-[11px] text-[#6c6485]">Offre actuelle</span>
                <p className="mt-1 text-[13px] font-semibold text-[#1f1838]">{settings.billing.plan}</p>
              </div>
              <div className="rounded-[18px] border border-[#ece6f6] bg-[#fcfbff] px-3.5 py-3">
                <span className="text-[11px] text-[#6c6485]">Prochaine échéance</span>
                <p className="mt-1 text-[13px] font-semibold text-[#1f1838]">{nextBillingDateLabel}</p>
              </div>
              <div className="rounded-[18px] border border-[#ece6f6] bg-[#fcfbff] px-3.5 py-3">
                <span className="text-[11px] text-[#6c6485]">Montant</span>
                <p className="mt-1 text-[13px] font-semibold text-[#1f1838]">{settings.billing.amount}</p>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Button className={`${actionButtonClassName} flex-1`}>
                Changer d'offre
              </Button>
              <Button className={`${actionButtonClassName} flex-1`}>
                Voir les factures
              </Button>
            </div>
          </PremiumPanel>
        </div>
      </div>
    </PremiumPage>
  );
};
