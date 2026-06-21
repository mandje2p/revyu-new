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
  UserIcon,
  StarIcon,
  ChevronUpIcon,
  XIcon,
} from "lucide-react";
import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import { useLanguage } from "../../contexts/LanguageContext";
import { useAuth } from "../../hooks/useAuth";
import { AUTH_ENTRY_PATH, DASHBOARD_PATH } from "../../lib/routes";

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
 * Barre latérale de navigation principale (collapsible) affichant les entrées clés et le sous-menu Fidélité.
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

  const userMetadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const userDisplayName = (() => {
    const fullName = userMetadata.full_name;
    if (typeof fullName === "string" && fullName.trim()) return fullName;
    const name = userMetadata.name;
    if (typeof name === "string" && name.trim()) return name;
    if (typeof user?.email === "string" && user.email.trim()) return user.email;
    return "Compte";
  })();

  const userAvatarUrl = (() => {
    const picture = userMetadata.picture;
    if (typeof picture === "string" && picture.trim()) return picture;
    const avatarUrl = userMetadata.avatar_url;
    if (typeof avatarUrl === "string" && avatarUrl.trim()) return avatarUrl;
    return null;
  })();

  const navigationItems: NavItem[] = [
    { icon: LayoutDashboardIcon, label: "Mon tableau de bord", path: DASHBOARD_PATH },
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
   * Gère le clic sur un item de navigation (route) ou d'action (déconnexion).
   *
   * @param {NavItem | BottomItem} item Item cliqué.
   * @returns {Promise<void>} Résout une fois la navigation (ou la déconnexion + redirection) traitée.
   * @throws {Error} Si `navigate` n'est pas disponible (composant hors `Router`).
   *
   * @remarks
   * La déconnexion est exécutée dans un `try/finally` afin de garantir la redirection vers `/`
   * même si `logout()` échoue (erreur réseau, session déjà expirée, etc.). L'erreur est volontairement
   * ignorée ici pour éviter de bloquer l'utilisateur dans un état intermédiaire.
   * @example
   * handleNavigation({ icon: LogOutIcon, label: "Déconnexion", action: "logout" });
   */
  const handleNavigation = async (item: NavItem | BottomItem) => {
    if ("action" in item && item.action === "logout") {
      try {
        await logout();
      } catch {
      } finally {
        onMobileClose?.();
        navigate(AUTH_ENTRY_PATH, { replace: true });
      }
      return;
    }
    if ("path" in item) {
      onMobileClose?.();
      navigate(item.path);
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

  const bottomItems: BottomItem[] = [
    {
      icon: LogOutIcon,
      label: t('nav.logout'),
      action: "logout",
    },
  ];

  return (
    <div
      className={`fixed left-0 top-0 bottom-0 z-50 w-[280px] transition-all duration-300 lg:left-4 lg:top-4 lg:bottom-4 ${
        isMobileOpen ? "translate-x-0" : "-translate-x-full"
      } ${isCollapsed ? "lg:w-[70px]" : "lg:w-[250px]"} lg:translate-x-0`}
    >
      <nav className="flex h-full w-full flex-col bg-[#212121] shadow-2xl lg:rounded-[20px]">
        <div
          className="flex items-center gap-4 px-5 pb-6 pt-6 lg:pt-[23px] lg:pl-[23px]"
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 1rem)" }}
        >
          {!isCollapsed && (
            <>
              <img
                className="w-[120px] h-auto object-contain"
                alt="Logo"
                src="/revyulogo.png"
              />
            </>
          )}
          {isCollapsed && (
            <img
              className="w-[32px] h-auto object-contain mx-auto"
              alt="Logo Icon"
              src="/revyulogo2.png"
            />
          )}
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto p-0 h-auto text-[#babab9] lg:hidden"
            onClick={() => onMobileClose?.()}
            aria-label="Fermer le menu"
          >
            <XIcon className="w-4 h-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className={`${isCollapsed ? 'mx-auto' : 'ml-auto mr-4'} hidden p-0 h-auto lg:inline-flex`}
            onClick={handleToggleCollapse}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <ChevronRightIcon className="w-3 h-3 text-[#babab9]" />
            ) : (
              <ChevronLeftIcon className="w-3 h-3 text-[#babab9]" />
            )}
          </Button>
        </div>

        <div className="px-4 flex-1 overflow-y-auto">
          <div className="space-y-1">
            <Button
              variant="ghost"
              onClick={() => handleNavigation({ icon: LayoutDashboardIcon, label: "Mon tableau de bord", path: DASHBOARD_PATH })}
              className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start px-3'} h-auto py-2.5 text-[#ababaa] hover:text-white hover:bg-[#323231] ${
                isActive(DASHBOARD_PATH) ? "bg-[#323231] rounded-[19px]" : "hover:rounded-[19px]"
              }`}
              title={isCollapsed ? "Mon tableau de bord" : undefined}
            >
              <LayoutDashboardIcon className={`w-5 h-5 ${isCollapsed ? '' : 'mr-6'} ${isActive(DASHBOARD_PATH) ? 'text-theme-icon' : ''}`} />
              {!isCollapsed && <span className="text-[12.7px]">Mon tableau de bord</span>}
            </Button>

            {!isCollapsed && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowLoyaltyMenu((v) => !v)}
                  className="w-full flex items-center justify-between px-3 py-2.5 text-[#ababaa] hover:text-white hover:bg-[#323231] rounded-[19px] transition-colors"
                >
                  <span className="text-[12.7px] font-medium">Fidélité & Jeux</span>
                  {showLoyaltyMenu ? (
                    <ChevronUpIcon className="w-4 h-4" />
                  ) : (
                    <ChevronDownIcon className="w-4 h-4" />
                  )}
                </button>

                {showLoyaltyMenu && (
                  <div className="mt-1 space-y-1 pl-2">
                    {loyaltyItems.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => handleNavigation({ icon: LayoutDashboardIcon, label: item.label, path: item.path })}
                        className={`w-full text-left px-3 py-2 rounded-[16px] text-[12px] ${
                          isActive(item.path) ? "bg-[#323231] text-white" : "text-[#ababaa] hover:bg-[#2a2a2a] hover:text-white"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {navigationItems.slice(1).map((item) => (
              <Button
                key={item.label}
                variant="ghost"
                onClick={() => handleNavigation(item)}
                className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start px-3'} h-auto py-2.5 text-[#ababaa] hover:text-white hover:bg-[#323231] relative ${
                  isActive(item.path) ? "bg-[#323231] rounded-[19px]" : ""
                } hover:rounded-[19px]`}
                title={isCollapsed ? item.label : undefined}
              >
                <item.icon className={`w-5 h-5 ${isCollapsed ? '' : 'mr-6'} ${isActive(item.path) ? 'text-theme-icon' : ''}`} />
                {!isCollapsed && <span className="text-[12.7px]">{item.label}</span>}
              </Button>
            ))}
          </div>
        </div>

        {!isCollapsed ? (
          <div className="px-4 pb-4 space-y-3">
            <div className="relative">
              <div className="flex items-center space-x-3 p-3 bg-[#323231] rounded-lg">
                <div className="w-8 h-8 bg-[#C4BAD9] rounded-full flex items-center justify-center overflow-hidden">
                  {userAvatarUrl ? (
                    <img
                      src={userAvatarUrl}
                      alt="Avatar"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 text-[#2d2d2d]" />
                  )}
                </div>
                <div className="flex-1 text-left">
                  <div className="text-white text-[12px] font-medium">{userDisplayName}</div>
                  <div className="text-[#ababaa] text-[10px]">Utilisateur</div>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => navigate("/account")}
                  className="p-1 h-auto hover:bg-[#404040] rounded"
                  title="Paramètres du compte"
                  aria-label="Paramètres du compte"
                >
                  <SettingsIcon className="w-4 h-4 text-[#ababaa] hover:text-white" />
                </Button>
              </div>
            </div>

            <div className="relative">
              <Button
                variant="ghost"
                onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                className="w-full justify-start px-3 py-2 text-[#ababaa] hover:text-white hover:bg-[#323231] rounded-lg"
              >
                <GlobeIcon className="w-4 h-4 mr-3" />
                <span className="text-[12px]">{(() => {
                  const currentLang = languages.find(lang => lang.code === language) || languages[1];
                  return `${currentLang.flag} ${currentLang.name}`;
                })()}</span>
                <ChevronDownIcon className="w-3 h-3 ml-auto" />
              </Button>
              
              {showLanguageDropdown && (
                <div className="absolute bottom-full left-0 right-0 mb-1 bg-[#323231] rounded-lg shadow-lg z-50 border border-[#30302f]">
                  {languages.map((language) => (
                    <button
                      key={language.code}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleLanguageSelect(language);
                      }}
                      className="w-full flex items-center space-x-3 px-3 py-2 text-[#ababaa] hover:text-white hover:bg-[#404040] first:rounded-t-lg last:rounded-b-lg"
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
              <div className="w-8 h-8 bg-[#C4BAD9] rounded-full flex items-center justify-center overflow-hidden">
                {userAvatarUrl ? (
                  <img
                    src={userAvatarUrl}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <UserIcon className="w-4 h-4 text-[#2d2d2d]" />
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mx-4 border-t border-[#323231] mb-2"></div>

        <div className="px-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] space-y-0 relative">
          {bottomItems.map((item) => (
            <Button
              key={item.label}
              variant="ghost"
              onClick={() => handleNavigation(item)}
              className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start px-3'} h-auto py-2.5 text-[#7d7e7d] hover:text-white hover:bg-[#323231] hover:rounded-[19px] transition-all duration-200`}
              title={isCollapsed ? item.label : undefined}
            >
              <item.icon className={`w-5 h-5 ${isCollapsed ? '' : 'mr-6'}`} />
              {!isCollapsed && (
                <span className="[font-family:'Inter',Helvetica] font-normal text-[12.7px] tracking-[0] leading-[normal]">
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
