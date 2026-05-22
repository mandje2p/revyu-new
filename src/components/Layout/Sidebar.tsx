import {
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  HelpCircleIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  SettingsIcon,
  GlobeIcon,
  ChevronDownIcon,
  UserIcon,
  StarIcon,
  ChevronUpIcon,
  MessageSquareIcon,
} from "lucide-react";
import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import { useLanguage } from "../../contexts/LanguageContext";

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

export const Sidebar = ({ onCollapseChange }: { onCollapseChange: (collapsed: boolean) => void }): JSX.Element => {
  const location = useLocation();
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [showLoyaltyMenu, setShowLoyaltyMenu] = useState(true);

  const navigationItems: NavItem[] = [
    { icon: LayoutDashboardIcon, label: "Mon tableau de bord", path: "/" },
    { icon: StarIcon, label: "Gérer les avis (réputation)", path: "/google-reviews" },
    { icon: MessageSquareIcon, label: "Communications clients", path: "/communications" },
    { icon: UserIcon, label: "Mes utilisateurs", path: "/users" },
    { icon: Building2Icon, label: t('nav.business'), path: "/business" },
    { icon: HelpCircleIcon, label: t('nav.faq'), path: "/faq" },
  ];

  const loyaltyItems: Array<{ label: string; path: string }> = [
    { label: "Accueil & performance", path: "/loyalty/performance" },
    { label: "Configuration du jeu", path: "/loyalty/game-config" },
    { label: "Actions à réaliser", path: "/loyalty/actions" },
    { label: "Jeu & personnalisation", path: "/loyalty/customization" },
    { label: "Gains & Conditions", path: "/loyalty/gains" },
    { label: "Aperçu & test", path: "/loyalty/preview" },
  ];

  const handleNavigation = (item: NavItem | BottomItem) => {
    if ("action" in item && item.action === "logout") {
      navigate('/auth');
      return;
    }
    if ("path" in item) {
      navigate(item.path);
    }
  };

  const isActive = (path: string) => {
    if (path === "/") {
      return location.pathname === "/";
    }
    return location.pathname.startsWith(path);
  };

  const languages = [
    { code: 'en', name: 'English', flag: '🇺🇸' },
    { code: 'fr', name: 'Français', flag: '🇫🇷' },
    { code: 'es', name: 'Español', flag: '🇪🇸' },
  ];

  const handleLanguageSelect = (selectedLang: any) => {
    setLanguage(selectedLang.code);
    setShowLanguageDropdown(false);
  };

  const handleToggleCollapse = () => {
    const newCollapsedState = !isCollapsed;
    setIsCollapsed(newCollapsedState);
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
    <div className={`fixed left-4 top-4 bottom-4 ${isCollapsed ? 'w-[70px]' : 'w-[250px]'} z-50 transition-all duration-300`}>
      <nav className="w-full h-full bg-[#212121] rounded-[20px] flex flex-col shadow-2xl">
        <div className="flex items-center gap-4 pt-[23px] pl-[23px] pb-6">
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
            className={`${isCollapsed ? 'mx-auto' : 'ml-auto mr-4'} p-0 h-auto`}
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
              onClick={() => navigate("/todo-now")}
              className={`w-full ${isCollapsed ? "justify-center px-2" : "justify-between px-3"} h-auto py-2.5 text-[#ababaa] hover:text-white hover:bg-[#323231] ${
                isActive("/todo-now") ? "bg-[#323231] rounded-[19px]" : "hover:rounded-[19px]"
              }`}
              title={isCollapsed ? "À faire maintenant" : undefined}
            >
              <span className={`inline-flex items-center ${isCollapsed ? "" : "gap-3"} min-w-0`}>
                <CheckCircleIcon className={`w-5 h-5 ${isActive("/todo-now") ? "text-theme-icon" : ""}`} />
                {!isCollapsed && <span className="text-[12.7px] truncate">À faire maintenant</span>}
              </span>
              {!isCollapsed && (
                <span className="text-[10px] font-semibold text-white bg-red-500 rounded-full w-5 h-5 flex items-center justify-center">
                  1
                </span>
              )}
            </Button>

            <Button
              variant="ghost"
              onClick={() => navigate("/")}
              className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start px-3'} h-auto py-2.5 text-[#ababaa] hover:text-white hover:bg-[#323231] ${
                isActive("/") ? "bg-[#323231] rounded-[19px]" : "hover:rounded-[19px]"
              }`}
              title={isCollapsed ? "Mon tableau de bord" : undefined}
            >
              <LayoutDashboardIcon className={`w-5 h-5 ${isCollapsed ? '' : 'mr-6'} ${isActive("/") ? 'text-theme-icon' : ''}`} />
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
                        onClick={() => navigate(item.path)}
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

            {!isCollapsed && (
              <div className="mt-2 px-3 py-2.5 rounded-[19px] text-[#6b7280] flex items-center justify-between bg-[#1a1a1a] border border-[#2b2b2b]">
                <span className="text-[12px]">Whatsapp Order</span>
                <span className="text-[10px] px-2 py-1 rounded-full bg-[#2a2a2a] text-[#9ca3af]">
                  Bientôt disponible
                </span>
              </div>
            )}
          </div>
        </div>

        {!isCollapsed ? (
          <div className="px-4 pb-4 space-y-3">
            <div className="flex items-center space-x-3 p-3 bg-[#323231] rounded-lg">
              <div className="w-8 h-8 bg-[#C4BAD9] rounded-full flex items-center justify-center">
                <UserIcon className="w-4 h-4 text-[#2d2d2d]" />
              </div>
              <div className="flex-1">
                <div className="text-white text-[12px] font-medium">Lingkan</div>
                <div className="text-[#ababaa] text-[10px]">Admin</div>
              </div>
              <Button
                variant="ghost"
                onClick={() => navigate('/settings')}
                className="p-1 h-auto hover:bg-[#404040] rounded"
                title="Settings"
              >
                <SettingsIcon className="w-4 h-4 text-[#ababaa] hover:text-white" />
              </Button>
            </div>
            
            <div className="space-y-1">
              <Button
                variant="ghost"
                onClick={() => navigate('/settings')}
                className="w-full justify-between px-3 py-2 text-[#ababaa] hover:text-white hover:bg-[#323231] rounded-lg"
              >
                <span className="inline-flex items-center gap-3">
                  <UserIcon className="w-4 h-4" />
                  <span className="text-[12px]">Compte</span>
                </span>
                <ChevronRightIcon className="w-4 h-4" />
              </Button>

              <Button
                variant="ghost"
                onClick={() => navigate('/settings')}
                className="w-full justify-between px-3 py-2 text-[#ababaa] hover:text-white hover:bg-[#323231] rounded-lg"
              >
                <span className="inline-flex items-center gap-3">
                  <SettingsIcon className="w-4 h-4" />
                  <span className="text-[12px]">Paramètres</span>
                </span>
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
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
              <div className="w-8 h-8 bg-[#C4BAD9] rounded-full flex items-center justify-center">
                <UserIcon className="w-4 h-4 text-[#2d2d2d]" />
              </div>
            </div>
          </div>
        )}

        <div className="mx-4 border-t border-[#323231] mb-2"></div>

        <div className="px-2 pb-2 space-y-0 relative">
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
