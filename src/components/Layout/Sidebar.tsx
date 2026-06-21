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
      className={`fixed bottom-0 left-0 top-0 z-50 w-[280px] transition-all duration-300 lg:left-6 lg:top-6 lg:bottom-6 ${
        isMobileOpen ? "translate-x-0" : "-translate-x-full"
      } ${isCollapsed ? "lg:w-[86px]" : "lg:w-[268px]"} lg:translate-x-0`}
    >
      <nav className="flex h-full w-full flex-col border-r border-white/10 bg-[linear-gradient(180deg,#140f23_0%,#171227_40%,#120d20_100%)] shadow-[0_28px_90px_rgba(24,17,45,0.34)] lg:rounded-[30px] lg:border lg:border-white/8">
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
            className="ml-auto h-auto rounded-full border border-white/10 bg-white/5 p-2 text-[#cec6df] lg:hidden"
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
              <ChevronRightIcon className="h-3 w-3 text-[#cec6df]" />
            ) : (
              <ChevronLeftIcon className="h-3 w-3 text-[#cec6df]" />
            )}
          </Button>
        </div>

        {!isCollapsed && (
          <div className="px-5 pb-4">
            <div className="rounded-[22px] border border-white/10 bg-white/6 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white/45">Premium onboarding</p>
              <p className="mt-2 text-[12px] leading-5 text-[#cdc5df]">
                Votre espace premium Revyu. Configurez votre campagne et activez vos avis.
              </p>
            </div>
          </div>
        )}

        {!isCollapsed && (
          <div className="mx-4 mb-3 rounded-[22px] border border-white/10 bg-[linear-gradient(135deg,rgba(255,255,255,0.10),rgba(255,255,255,0.03))] px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white/45">Pilotage</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-[16px] border border-white/8 bg-black/10 px-3 py-2">
                <div className="text-[10px] uppercase tracking-[0.22em] text-white/35">Avis</div>
                <div className="mt-1 text-[14px] font-semibold text-white">Google</div>
              </div>
              <div className="rounded-[16px] border border-white/8 bg-black/10 px-3 py-2">
                <div className="text-[10px] uppercase tracking-[0.22em] text-white/35">Jeu</div>
                <div className="mt-1 text-[14px] font-semibold text-white">Loyalty</div>
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4">
          <div className="space-y-1.5">
            <Button
              variant="ghost"
              onClick={() => handleNavigation({ icon: LayoutDashboardIcon, label: "Mon tableau de bord", path: DASHBOARD_PATH })}
              className={`w-full ${isCollapsed ? 'justify-center px-2.5' : 'justify-start px-4'} h-auto py-3 text-[#d5cde3] hover:text-white hover:bg-white/10 ${
                isActive(DASHBOARD_PATH) ? "rounded-[20px] border border-white/15 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),rgba(255,255,255,0.08))] text-white shadow-[0_14px_30px_rgba(0,0,0,0.18)]" : "hover:rounded-[20px]"
              }`}
              title={isCollapsed ? "Mon tableau de bord" : undefined}
            >
              <LayoutDashboardIcon className={`h-5 w-5 ${isCollapsed ? '' : 'mr-3'} ${isActive(DASHBOARD_PATH) ? 'text-white' : ''}`} />
              {!isCollapsed && <span className="text-[13px] font-medium">Mon tableau de bord</span>}
            </Button>

            {!isCollapsed && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setShowLoyaltyMenu((v) => !v)}
                  className="flex w-full items-center justify-between rounded-[20px] border border-transparent px-4 py-3 text-[#d5cde3] transition-colors hover:bg-white/10 hover:text-white"
                >
                  <span className="text-[13px] font-medium">Fidélité & Jeux</span>
                  {showLoyaltyMenu ? (
                    <ChevronUpIcon className="h-4 w-4" />
                  ) : (
                    <ChevronDownIcon className="h-4 w-4" />
                  )}
                </button>

                {showLoyaltyMenu && (
                  <div className="mt-1 space-y-1.5 pl-2">
                    {loyaltyItems.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => handleNavigation({ icon: LayoutDashboardIcon, label: item.label, path: item.path })}
                        className={`w-full rounded-[18px] px-4 py-3 text-left text-[12px] ${
                          isActive(item.path) ? "border border-white/10 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),rgba(255,255,255,0.08))] text-white" : "text-[#d5cde3] hover:bg-white/8 hover:text-white"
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
                className={`w-full ${isCollapsed ? 'justify-center px-2.5' : 'justify-start px-4'} relative h-auto py-3 text-[#d5cde3] hover:bg-white/10 hover:text-white ${
                  isActive(item.path) ? "rounded-[20px] border border-white/15 bg-[linear-gradient(135deg,rgba(255,255,255,0.18),rgba(255,255,255,0.08))] text-white shadow-[0_14px_30px_rgba(0,0,0,0.18)]" : "hover:rounded-[20px]"
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <item.icon className={`h-5 w-5 ${isCollapsed ? '' : 'mr-3'} ${isActive(item.path) ? 'text-white' : ''}`} />
                {!isCollapsed && <span className="text-[13px]">{item.label}</span>}
              </Button>
            ))}
          </div>
        </div>

        {!isCollapsed ? (
          <div className="space-y-3 px-4 pb-4">
            <div className="relative">
              <div className="flex items-center space-x-3 rounded-[24px] border border-white/10 bg-[linear-gradient(135deg,rgba(255,255,255,0.12),rgba(255,255,255,0.06))] p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.16)]">
                <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#d9d0ec]">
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
                  <div className="text-[10px] uppercase tracking-[0.2em] text-[#d5cde3]">Utilisateur</div>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => navigate("/account")}
                  className="h-auto rounded-full p-1.5 hover:bg-white/10"
                  title="Paramètres du compte"
                  aria-label="Paramètres du compte"
                >
                  <SettingsIcon className="h-4 w-4 text-[#d5cde3] hover:text-white" />
                </Button>
              </div>
            </div>

            <div className="relative">
              <Button
                variant="ghost"
                onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                className="w-full justify-start rounded-[18px] border border-white/10 bg-white/4 px-3 py-2.5 text-[#d5cde3] hover:bg-white/10 hover:text-white"
              >
                <GlobeIcon className="mr-3 h-4 w-4" />
                <span className="text-[12px]">{(() => {
                  const currentLang = languages.find(lang => lang.code === language) || languages[1];
                  return `${currentLang.flag} ${currentLang.name}`;
                })()}</span>
                <ChevronDownIcon className="ml-auto h-3 w-3" />
              </Button>
              
              {showLanguageDropdown && (
                <div className="absolute bottom-full left-0 right-0 z-50 mb-1 rounded-[18px] border border-white/10 bg-[#23173f] shadow-lg">
                  {languages.map((language) => (
                    <button
                      key={language.code}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleLanguageSelect(language);
                      }}
                      className="flex w-full items-center space-x-3 px-3 py-2 text-[#d5cde3] hover:bg-white/10 hover:text-white first:rounded-t-[18px] last:rounded-b-[18px]"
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
              <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#d9d0ec]">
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
              onClick={() => handleNavigation(item)}
              className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start px-3'} h-auto py-2.5 text-[#bdb4cf] transition-all duration-200 hover:rounded-[19px] hover:bg-white/10 hover:text-white`}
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
