import {
  BarChart3Icon,
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HelpCircleIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  SettingsIcon,
  GlobeIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  UserIcon,
  StarIcon,
  XIcon,
  Undo2Icon,
} from "lucide-react";
import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useLanguage } from "../../contexts/LanguageContext";
import { useAuth } from "../../hooks/useAuth";
import {
  AUTH_ENTRY_PATH,
  DASHBOARD_PATH,
  SUPER_ADMIN_PATH,
  SUPER_ADMIN_PROSPECTION_PATH,
  SUPER_ADMIN_USERS_PATH,
} from "../../lib/routes";
import {
  clearSuperAdminImpersonation,
  isSuperAdminEmail,
  readSuperAdminImpersonation,
} from "../../lib/superAdmin";

type IconType = React.ComponentType<{ className?: string }>;

type NavItem = {
  icon: IconType;
  label: string;
  path: string;
};

type BottomItem = {
  icon: IconType;
  label: string;
  action: "logout";
};

type SidebarProps = {
  onCollapseChange: (collapsed: boolean) => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
};

/**
 * Barre latérale de navigation principale (collapsible) affichant les entrées clés du produit.
 *
 * @param {SidebarProps} props Propriétés du composant.
 * @param {(collapsed: boolean) => void} props.onCollapseChange Callback déclenché lors du toggle de réduction/extension.
 * @param {boolean} [props.isMobileOpen=false] État d'ouverture du drawer mobile.
 * @param {() => void} [props.onMobileClose] Callback déclenché lors de la fermeture mobile.
 * @returns {JSX.Element} Le rendu de la sidebar (fixe à gauche).
 * @throws {Error} Si le composant est rendu hors d'un `Router` (hooks `useLocation`/`useNavigate`).
 * @throws {Error} Si le composant est rendu hors d'un `LanguageProvider` (hook `useLanguage`).
 * @example
 * <Sidebar onCollapseChange={(collapsed) => setSidebarCollapsed(collapsed)} isMobileOpen={false} />
 */
export const Sidebar = ({ onCollapseChange, isMobileOpen = false, onMobileClose }: SidebarProps): JSX.Element => {
  const location = useLocation();
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();
  const { logout, user } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [showLoyaltyMenu, setShowLoyaltyMenu] = useState(true);

  const activeImpersonation =
    typeof window === "undefined" ? null : readSuperAdminImpersonation(window.localStorage);
  const userMetadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const baseUserDisplayName = (() => {
    const fullName = userMetadata.full_name;
    if (typeof fullName === "string" && fullName.trim()) return fullName;
    const name = userMetadata.name;
    if (typeof name === "string" && name.trim()) return name;
    if (typeof user?.email === "string" && user.email.trim()) return user.email;
    return "Compte";
  })();
  const userDisplayName = activeImpersonation?.accountEmail ?? baseUserDisplayName;

  const userAvatarUrl = (() => {
    const picture = userMetadata.picture;
    if (typeof picture === "string" && picture.trim()) return picture;
    const avatarUrl = userMetadata.avatar_url;
    if (typeof avatarUrl === "string" && avatarUrl.trim()) return avatarUrl;
    return null;
  })();
  const isSuperAdmin = isSuperAdminEmail(user?.email);
  const isAdminShell = isSuperAdmin && !activeImpersonation;

  const primaryNavigationItems: Array<NavItem & { isCurrent?: boolean }> = isAdminShell
    ? [
        {
          icon: LayoutDashboardIcon,
          label: t('nav.dashboard'),
          path: SUPER_ADMIN_PATH,
          isCurrent: location.pathname === SUPER_ADMIN_PATH,
        },
        {
          icon: UserIcon,
          label: t('nav.users'),
          path: SUPER_ADMIN_USERS_PATH,
          isCurrent: location.pathname === SUPER_ADMIN_USERS_PATH,
        },
        {
          icon: Building2Icon,
          label: t('nav.prospection'),
          path: SUPER_ADMIN_PROSPECTION_PATH,
          isCurrent: location.pathname === SUPER_ADMIN_PROSPECTION_PATH,
        },
      ]
    : [];

  const navigationItems: NavItem[] = isAdminShell
    ? []
    : [
        { icon: StarIcon, label: t('nav.manageReviews'), path: "/google-reviews" },
        { icon: UserIcon, label: t('nav.users'), path: "/users" },
        { icon: Building2Icon, label: t('nav.business'), path: "/business" },
        { icon: HelpCircleIcon, label: t('nav.faq'), path: "/faq" },
      ];

  const loyaltyItems: Array<{ label: string; path: string }> = [
    { label: t('nav.loyaltyPerformance'), path: "/loyalty/performance" },
    { label: t('nav.loyaltyActions'), path: "/loyalty/actions" },
    { label: t('nav.loyaltyCustomization'), path: "/loyalty/customization" },
    { label: t('nav.loyaltyGains'), path: "/loyalty/gains" },
    { label: t('nav.loyaltyPreview'), path: "/loyalty/preview" },
  ];

  /**
   * Déconnecte l'utilisateur puis le redirige vers l'entrée publique.
   *
   * @returns {Promise<void>} Résout après tentative de déconnexion et redirection.
   * @throws {Error} Si `navigate` n'est pas disponible (composant hors `Router`).
   * @example
   * await handleLogout();
   */
  const handleLogout = async () => {
    try {
      await logout();
    } catch {
    } finally {
      onMobileClose?.();
      navigate(AUTH_ENTRY_PATH, { replace: true });
    }
  };

  /**
   * Détermine si une route doit être considérée active, en supportant les sous-routes.
   *
   * @param {string} path Préfixe/route de référence (ex: `/loyalty` ou `/dashboard`).
   * @returns {boolean} `true` si la route courante correspond au chemin.
   * @example
   * isActive("/dashboard"); // true si location.pathname === "/dashboard"
   */
  const isActive = (path: string) => {
    if (path === DASHBOARD_PATH) {
      return location.pathname === DASHBOARD_PATH;
    }
    return location.pathname.startsWith(path);
  };

  const languages = [
    { code: 'en', name: 'English', flag: '🇺🇸' },
    { code: 'fr', name: 'Français', flag: '🇫🇷' },
    { code: 'es', name: 'Español', flag: '🇪🇸' },
  ];

  /**
   * Applique la langue sélectionnée et ferme le dropdown.
   *
   * @param {{ code: string }} selectedLang Langue sélectionnée (au minimum un `code`).
   * @returns {void}
   * @throws {Error} Si `setLanguage` n'est pas disponible (composant hors `LanguageProvider`).
   * @example
   * handleLanguageSelect({ code: "en" });
   */
  const handleLanguageSelect = (selectedLang: any) => {
    setLanguage(selectedLang.code);
    setShowLanguageDropdown(false);
  };

  /**
   * Alterne l'état réduit/étendu de la sidebar et notifie le parent.
   *
   * @returns {void}
   * @throws {Error} Si `onCollapseChange` lève une exception (prop invalide).
   * @example
   * handleToggleCollapse();
   */
  const handleToggleCollapse = () => {
    const newCollapsedState = !isCollapsed;
    setIsCollapsed(newCollapsedState);
    if (newCollapsedState) {
      setShowLanguageDropdown(false);
    }
    onCollapseChange(newCollapsedState);
  };

  /**
   * Coupe l'impersonation super-admin active puis renvoie vers le cockpit de supervision.
   *
   * @returns {void}
   * @throws {Error} Si `navigate` n'est pas disponible hors `Router`.
   * @example
   * handleStopImpersonation();
   */
  const handleStopImpersonation = () => {
    if (typeof window !== "undefined") {
      clearSuperAdminImpersonation(window.localStorage);
    }
    onMobileClose?.();
    navigate(SUPER_ADMIN_PATH, { replace: true });
  };

  const bottomItems: BottomItem[] = [
    {
      icon: LogOutIcon,
      label: t('nav.logout'),
      action: "logout",
    },
  ];

  const navItemClass = (active: boolean) =>
    `flex h-[46px] w-full flex-none items-center gap-3 rounded-full ${
      isCollapsed ? "justify-center px-0" : "px-[14px]"
    } text-left text-[15px] font-semibold transition-colors duration-200 ${
      active ? "bg-nina-card text-nina-bordeaux" : "text-nina-tint hover:bg-white/[0.07]"
    }`;

  const avatar = (size: string) => (
    <div className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-nina-card font-display text-[16px] text-nina-bordeaux`}>
      {userAvatarUrl ? (
        <img src={userAvatarUrl} alt="Avatar" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
      ) : userDisplayName && userDisplayName !== "Compte" ? (
        userDisplayName.trim().charAt(0).toUpperCase()
      ) : (
        <UserIcon className="h-4 w-4" strokeWidth={2.5} />
      )}
    </div>
  );

  return (
    <div
      className={`nina-scope fixed bottom-0 left-0 top-0 z-50 w-[280px] transition-all duration-300 lg:bottom-4 lg:left-4 lg:top-4 ${
        isMobileOpen ? "translate-x-0" : "-translate-x-full"
      } ${isCollapsed ? "lg:w-[88px]" : "lg:w-[272px]"} lg:translate-x-0`}
    >
      <nav className="flex h-full w-full flex-col gap-1 overflow-y-auto bg-nina-bordeaux px-[14px] pb-4 pt-5 text-nina-tint lg:rounded-[28px]">
        <div className={`flex flex-none items-center ${isCollapsed ? "flex-col gap-3" : "justify-between"} px-1 pb-4`}>
          {!isCollapsed ? (
            <img className="h-[52px] w-[150px] object-contain object-left" alt="Logo" src="/icons/ninalogo-png.png" />
          ) : (
            <img className="mx-auto h-auto w-[56px] object-contain animate-vibrate" alt="Logo Icon" src="/icons/ninalogo-head.png" />
          )}
          <button
            type="button"
            className="grid h-[34px] w-[34px] flex-none place-items-center rounded-full bg-nina-card/[0.12] text-nina-card hover:bg-nina-card/[0.22] lg:hidden"
            onClick={() => onMobileClose?.()}
            aria-label="Fermer le menu"
          >
            <XIcon className="h-4 w-4" strokeWidth={2.75} />
          </button>
          <button
            type="button"
            className="hidden h-[34px] w-[34px] flex-none place-items-center rounded-full bg-nina-card/[0.12] text-nina-card hover:bg-nina-card/[0.22] lg:grid"
            onClick={handleToggleCollapse}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <ChevronRightIcon className="h-4 w-4" strokeWidth={2.75} />
            ) : (
              <ChevronLeftIcon className="h-4 w-4" strokeWidth={2.75} />
            )}
          </button>
        </div>

        {!isAdminShell ? (
          <Link
            to={DASHBOARD_PATH}
            onClick={() => onMobileClose?.()}
            className={navItemClass(isActive(DASHBOARD_PATH))}
            title={isCollapsed ? t('nav.myDashboard') : undefined}
          >
            <LayoutDashboardIcon className="h-[18px] w-[18px] shrink-0" strokeWidth={2.5} />
            {!isCollapsed && <span>{t('nav.myDashboard')}</span>}
          </Link>
        ) : null}

        {primaryNavigationItems.map((item) => (
          <Link
            key={item.label}
            to={item.path}
            onClick={() => onMobileClose?.()}
            className={navItemClass(Boolean(item.isCurrent))}
            title={isCollapsed ? item.label : undefined}
          >
            <item.icon className="h-[18px] w-[18px] shrink-0" />
            {!isCollapsed && <span>{item.label}</span>}
          </Link>
        ))}

        {!isCollapsed && !isAdminShell && (
          <div className="flex-none">
            <button
              type="button"
              onClick={() => setShowLoyaltyMenu((value) => !value)}
              aria-expanded={showLoyaltyMenu}
              className="flex h-[46px] w-full items-center gap-3 rounded-full px-[14px] text-left text-[15px] font-semibold text-nina-tint hover:bg-white/[0.07]"
            >
              <BarChart3Icon className="h-[18px] w-[18px]" strokeWidth={2.5} />
              <span className="flex-1">{t('nav.loyaltyPerformanceMenu')}</span>
              {showLoyaltyMenu ? <ChevronUpIcon className="h-4 w-4" strokeWidth={2.75} /> : <ChevronDownIcon className="h-4 w-4" strokeWidth={2.75} />}
            </button>

            {showLoyaltyMenu && (
              <div className="ml-[23px] mt-1 flex flex-col gap-1 border-l-2 border-nina-card/20 py-1 pl-3">
                {loyaltyItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => onMobileClose?.()}
                    className={`flex h-[38px] flex-none items-center rounded-full px-[14px] text-[14px] font-bold transition-colors duration-200 ${
                      isActive(item.path) ? "bg-nina-card text-nina-bordeaux" : "text-nina-tint hover:bg-white/[0.07]"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {navigationItems.map((item) => (
          <Link
            key={item.label}
            to={item.path}
            onClick={() => onMobileClose?.()}
            className={navItemClass(isActive(item.path))}
            title={isCollapsed ? item.label : undefined}
          >
            <item.icon className="h-[18px] w-[18px] shrink-0" />
            {!isCollapsed && <span>{item.label}</span>}
          </Link>
        ))}

        <div className="min-h-4 flex-1" />

        {isSuperAdmin && activeImpersonation && !isCollapsed ? (
          <div className="flex flex-none items-start justify-between gap-3 rounded-[22px] bg-black/20 p-3.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-nina-tint/90">Impersonation active</div>
              <div className="mt-1 truncate text-[13px] font-bold text-nina-card">
                {activeImpersonation.orgName ?? activeImpersonation.accountEmail ?? "Tenant"}
              </div>
              <div className="mt-0.5 truncate text-[13px] text-nina-tint">{activeImpersonation.gameName ?? "Jeu principal"}</div>
            </div>
            <button
              type="button"
              className="grid h-9 w-9 flex-none place-items-center rounded-full bg-nina-card/[0.12] text-nina-card hover:bg-nina-card/[0.22]"
              onClick={handleStopImpersonation}
              aria-label="Quitter l'impersonation"
              title="Quitter l'impersonation"
            >
              <Undo2Icon className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {!isCollapsed ? (
          <>
            <div className="mt-2 flex flex-none items-center gap-3 rounded-[22px] bg-white/[0.08] p-2.5 pr-2">
              {avatar("h-10 w-10")}
              <div className="min-w-0 flex-1 text-left">
                <div className="truncate text-[13px] font-bold text-nina-card">{userDisplayName}</div>
                <span className="mt-0.5 inline-block rounded-full bg-nina-gold px-2 py-0.5 text-[10px] font-extrabold tracking-[0.1em] text-nina-bordeaux-ink">
                  {isAdminShell ? "ADMIN" : "PREMIUM"}
                </span>
              </div>
              <Link
                to="/settings"
                onClick={() => onMobileClose?.()}
                title="Ouvrir les paramètres"
                aria-label="Ouvrir les paramètres"
                className={`grid h-9 w-9 flex-none place-items-center rounded-full transition-colors ${
                  isActive("/settings") ? "bg-nina-card text-nina-bordeaux" : "text-nina-card hover:bg-white/[0.12]"
                }`}
              >
                <SettingsIcon className="h-4 w-4" strokeWidth={2.5} />
              </Link>
            </div>

            <div className="mt-2 flex flex-none items-center gap-2">
              <div className="relative flex-1">
                <button
                  type="button"
                  onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                  className="flex h-10 w-full items-center gap-2 rounded-full bg-white/[0.08] px-3.5 text-[13px] font-bold text-nina-card hover:bg-white/[0.12]"
                >
                  <GlobeIcon className="h-4 w-4" strokeWidth={2.5} />
                  <span>{(() => {
                    const currentLang = languages.find(lang => lang.code === language) || languages[1];
                    return `${currentLang.flag} ${currentLang.name}`;
                  })()}</span>
                  <ChevronDownIcon className="ml-auto h-4 w-4" strokeWidth={2.75} />
                </button>

                {showLanguageDropdown && (
                  <div className="absolute bottom-full left-0 right-0 z-50 mb-2 overflow-hidden rounded-[18px] bg-nina-card p-1 text-nina-ink">
                    {languages.map((language) => (
                      <button
                        type="button"
                        key={language.code}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLanguageSelect(language);
                        }}
                        className="flex w-full items-center gap-3 rounded-full px-3 py-2 text-[13px] font-bold hover:bg-nina-field"
                      >
                        <span>{language.flag}</span>
                        <span>{language.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {bottomItems.map((item) => (
                <button
                  type="button"
                  key={item.label}
                  onClick={handleLogout}
                  className="grid h-10 w-10 flex-none place-items-center rounded-full bg-white/[0.08] text-nina-card hover:bg-white/[0.14]"
                  title={item.label}
                  aria-label={item.label}
                >
                  <item.icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-none flex-col items-center gap-2 pt-2">
            {avatar("h-10 w-10")}
            <Link
              to="/settings"
              onClick={() => onMobileClose?.()}
              title="Ouvrir les paramètres"
              aria-label="Ouvrir les paramètres"
              className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08] text-nina-card hover:bg-white/[0.14]"
            >
              <SettingsIcon className="h-4 w-4" strokeWidth={2.5} />
            </Link>
            {bottomItems.map((item) => (
              <button
                type="button"
                key={item.label}
                onClick={handleLogout}
                className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08] text-nina-card hover:bg-white/[0.14]"
                title={item.label}
                aria-label={item.label}
              >
                <item.icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        )}
      </nav>
    </div>
  );
};
