import {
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
import { Button } from "../ui/button";
import { useLanguage } from "../../contexts/LanguageContext";
import { useAuth } from "../../hooks/useAuth";
import { useTheme } from "../../contexts/ThemeContext";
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
  const { currentTheme } = useTheme();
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
          label: "Tableau de bord",
          path: SUPER_ADMIN_PATH,
          isCurrent: location.pathname === SUPER_ADMIN_PATH,
        },
        {
          icon: UserIcon,
          label: "Utilisateurs",
          path: SUPER_ADMIN_USERS_PATH,
          isCurrent: location.pathname === SUPER_ADMIN_USERS_PATH,
        },
        {
          icon: Building2Icon,
          label: "Prospection",
          path: SUPER_ADMIN_PROSPECTION_PATH,
          isCurrent: location.pathname === SUPER_ADMIN_PROSPECTION_PATH,
        },
      ]
    : [];

  const navigationItems: NavItem[] = isAdminShell
    ? []
    : [
        { icon: StarIcon, label: "Gérer les avis (réputation)", path: "/google-reviews" },
        { icon: UserIcon, label: "Mes utilisateurs", path: "/users" },
        { icon: Building2Icon, label: t('nav.business'), path: "/business" },
        { icon: HelpCircleIcon, label: t('nav.faq'), path: "/faq" },
      ];

  const loyaltyItems: Array<{ label: string; path: string }> = [
    { label: "Accueil & performance", path: "/loyalty/performance" },
    { label: "Actions à réaliser", path: "/loyalty/actions" },
    { label: "Jeu & personnalisation", path: "/loyalty/customization" },
    { label: "Gains & Conditions", path: "/loyalty/gains" },
    { label: "Aperçu & test", path: "/loyalty/preview" },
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

  return (
    <div
      className={`fixed bottom-0 left-0 top-0 z-50 w-[280px] transition-all duration-300 lg:left-6 lg:top-6 lg:bottom-6 ${
        isMobileOpen ? "translate-x-0" : "-translate-x-full"
      } ${isCollapsed ? "lg:w-[86px]" : "lg:w-[268px]"} lg:translate-x-0`}
    >
      <nav className="flex h-full w-full flex-col border-r shadow-[0_28px_90px_rgba(139,58,58,0.15)] lg:rounded-[30px] lg:border" style={{
        backgroundColor: currentTheme.colors.sidebar,
        borderColor: currentTheme.colors.sidebarHover,
      }}>
        <div
          className="flex items-center gap-4 px-5 pb-5 pt-6 lg:pt-[23px] lg:pl-[20px]"
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 1rem)" }}
        >
          {!isCollapsed && (
            <>
              <img
            className="h-auto w-[118px] object-contain"
                alt="Logo"
                src="/revyulogo.png"
              />
            </>
          )}
          {isCollapsed && (
            <img
            className="mx-auto h-auto w-[32px] object-contain"
              alt="Logo Icon"
              src="/revyulogo2.png"
            />
          )}
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-auto rounded-full border border-white/10 bg-white/5 p-2 text-white lg:hidden"
            onClick={() => onMobileClose?.()}
            aria-label="Fermer le menu"
          >
            <XIcon className="w-4 h-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className={`${isCollapsed ? 'mx-auto' : 'ml-auto mr-2'} hidden h-auto rounded-full border border-white/10 bg-white/5 p-2 lg:inline-flex`}
            onClick={handleToggleCollapse}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <ChevronRightIcon className="h-3 w-3 text-white" />
            ) : (
              <ChevronLeftIcon className="h-3 w-3 text-white" />
            )}
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-4">
          <div className="space-y-1.5">
            {!isAdminShell ? (
              <Button
                asChild
                variant="ghost"
                className={`w-full ${isCollapsed ? 'justify-center px-2.5' : 'justify-start px-4'} relative h-auto py-3 text-white hover:bg-white/10 hover:text-white ${
                  isActive(DASHBOARD_PATH) ? "rounded-[20px] border border-white/15 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),rgba(255,255,255,0.08))] text-white shadow-[0_14px_30px_rgba(0,0,0,0.18)]" : "hover:rounded-[20px]"
                }`}
                title={isCollapsed ? "Mon tableau de bord" : undefined}
              >
                <Link to={DASHBOARD_PATH} onClick={() => onMobileClose?.()}>
                  <LayoutDashboardIcon className={`h-5 w-5 ${isCollapsed ? '' : 'mr-3'} ${isActive(DASHBOARD_PATH) ? 'text-white' : ''}`} />
                  {!isCollapsed && <span className="text-[13px] font-medium">Mon tableau de bord</span>}
                </Link>
              </Button>
            ) : null}

            {primaryNavigationItems.map((item) => (
              <Button
                asChild
                key={item.label}
                variant="ghost"
                className={`w-full ${isCollapsed ? 'justify-center px-2.5' : 'justify-start px-4'} relative h-auto py-3 text-white hover:bg-white/10 hover:text-white ${
                  item.isCurrent ? "rounded-[20px] border border-white/15 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),rgba(255,255,255,0.08))] text-white shadow-[0_14px_30px_rgba(0,0,0,0.18)]" : "hover:rounded-[20px]"
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <Link to={item.path} onClick={() => onMobileClose?.()}>
                  <item.icon className={`h-5 w-5 ${isCollapsed ? '' : 'mr-3'} ${item.isCurrent ? 'text-white' : ''}`} />
                  {!isCollapsed && <span className="text-[13px]">{item.label}</span>}
                </Link>
              </Button>
            ))}

            {!isCollapsed && !isAdminShell && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowLoyaltyMenu((value) => !value)}
                  className="flex w-full items-center justify-between rounded-[20px] px-4 py-3 text-white transition-colors hover:bg-white/10 hover:text-white"
                >
                  <span className="text-[13px] font-medium">Fidélité & Jeux</span>
                  {showLoyaltyMenu ? <ChevronUpIcon className="h-4 w-4" /> : <ChevronDownIcon className="h-4 w-4" />}
                </button>

                {showLoyaltyMenu && (
                  <div className="mt-1 space-y-1.5 pl-2">
                    {loyaltyItems.map((item) => (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => onMobileClose?.()}
                        className={`block w-full rounded-[18px] px-4 py-3 text-left text-[12px] ${
                          isActive(item.path) ? "border border-white/10 bg-white/12 text-white" : "text-white hover:bg-white/8 hover:text-white"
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
              <Button
                asChild
                key={item.label}
                variant="ghost"
                className={`w-full ${isCollapsed ? 'justify-center px-2.5' : 'justify-start px-4'} relative h-auto py-3 text-white hover:bg-white/10 hover:text-white ${
                  isActive(item.path) ? "rounded-[20px] border border-white/15 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),rgba(255,255,255,0.08))] text-white shadow-[0_14px_30px_rgba(0,0,0,0.18)]" : "hover:rounded-[20px]"
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <Link to={item.path} onClick={() => onMobileClose?.()}>
                  <item.icon className={`h-5 w-5 ${isCollapsed ? '' : 'mr-3'} ${isActive(item.path) ? 'text-white' : ''}`} />
                  {!isCollapsed && <span className="text-[13px]">{item.label}</span>}
                </Link>
              </Button>
            ))}
          </div>
        </div>

        {!isCollapsed ? (
          <div className="space-y-3 px-4 pb-4">
            {isSuperAdmin && activeImpersonation ? (
              <div className="rounded-[24px] border border-white/20 bg-[#2a1d48] p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.16)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-white/90">
                      Impersonation active
                    </div>
                    <div className="mt-1 text-[12px] font-medium text-white">
                      {activeImpersonation.orgName ?? activeImpersonation.accountEmail ?? "Tenant"}
                    </div>
                    <div className="mt-1 text-[11px] text-white">{activeImpersonation.gameName ?? "Jeu principal"}</div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-auto rounded-full border border-white/10 bg-white/5 p-2 text-white hover:bg-white/10 hover:text-white"
                    onClick={handleStopImpersonation}
                    aria-label="Quitter l'impersonation"
                    title="Quitter l'impersonation"
                  >
                    <Undo2Icon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="relative">
              <div className="flex items-center space-x-3 rounded-[24px] border border-white/10 bg-[linear-gradient(135deg,rgba(255,255,255,0.12),rgba(255,255,255,0.06))] p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.16)]">
                <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white/30">
                  {userAvatarUrl ? (
                    <img
                      src={userAvatarUrl}
                      alt="Avatar"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon className="h-4 w-4 text-[#2d2d2d]" />
                  )}
                </div>
                <div className="flex-1 text-left">
                  <div className="text-[12px] font-medium text-white">{userDisplayName}</div>
                  <div className="text-[10px] uppercase tracking-[0.2em] text-white">{isAdminShell ? "ADMIN" : "PREMIUM"}</div>
                </div>
                <Button
                  asChild
                  variant="ghost"
                  className="h-auto rounded-full p-1.5 hover:bg-white/10"
                  title="Ouvrir les paramètres"
                  aria-label="Ouvrir les paramètres"
                >
                  <Link to="/settings" onClick={() => onMobileClose?.()}>
                    <SettingsIcon className="h-4 w-4 text-white hover:text-white" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="relative">
              <Button
                variant="ghost"
                onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                className="w-full justify-start rounded-[18px] border border-white/10 bg-white/4 px-3 py-2.5 text-white hover:bg-white/10 hover:text-white"
              >
                <GlobeIcon className="mr-3 h-4 w-4" />
                <span className="text-[12px]">{(() => {
                  const currentLang = languages.find(lang => lang.code === language) || languages[1];
                  return `${currentLang.flag} ${currentLang.name}`;
                })()}</span>
                <ChevronDownIcon className="ml-auto h-3 w-3" />
              </Button>
              
              {showLanguageDropdown && (
                <div className="absolute bottom-full left-0 right-0 z-50 mb-1 rounded-[18px] border border-white/10 bg-black/20 shadow-lg">
                  {languages.map((language) => (
                    <button
                      key={language.code}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleLanguageSelect(language);
                      }}
                      className="flex w-full items-center space-x-3 px-3 py-2 text-white hover:bg-white/10 hover:text-white first:rounded-t-[18px] last:rounded-b-[18px]"
                    >
                      <span className="text-sm">{language.flag}</span>
                      <span className="text-[12px]">{language.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="px-2 pb-4">
            <div className="flex justify-center">
              <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-white/30">
                {userAvatarUrl ? (
                  <img
                    src={userAvatarUrl}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <UserIcon className="h-4 w-4 text-[#2d2d2d]" />
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mx-4 mb-2 border-t border-white/10"></div>

        <div className="px-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] space-y-0 relative">
          {bottomItems.map((item) => (
            <Button
              key={item.label}
              variant="ghost"
              onClick={handleLogout}
              className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start px-3'} h-auto py-2.5 text-white/80 transition-all duration-200 hover:rounded-[19px] hover:bg-white/10 hover:text-white`}
              title={isCollapsed ? item.label : undefined}
            >
              <item.icon className={`h-5 w-5 ${isCollapsed ? '' : 'mr-4'}`} />
              {!isCollapsed && (
                <span className="text-[12.7px] font-normal tracking-[0] leading-[normal]">
                  {t('nav.logout')}
                </span>
              )}
            </Button>
          ))}
        </div>
      </nav>
    </div>
  );
};
