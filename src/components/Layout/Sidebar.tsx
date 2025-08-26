import {
  BarChart3Icon,
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Gamepad2Icon,
  HelpCircleIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  SettingsIcon,
  GlobeIcon,
  ChevronDownIcon,
  UserIcon,
} from "lucide-react";
import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import { useLanguage } from "../../contexts/LanguageContext";
import { useTheme } from "../../contexts/ThemeContext";

const bottomItems = [
  {
    icon: LogOutIcon,
    label: "Log out",
    action: "logout",
  },
];

export const Sidebar = ({ onCollapseChange }: { onCollapseChange: (collapsed: boolean) => void }): JSX.Element => {
  const location = useLocation();
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();
  const { currentTheme, setTheme, themes } = useTheme();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [showThemeDropdown, setShowThemeDropdown] = useState(false);

  const navigationItems = [
    {
      icon: LayoutDashboardIcon,
      label: t('nav.dashboard'),
      path: "/",
    },
    {
      icon: Gamepad2Icon,
      label: t('nav.games'),
      path: "/games",
    },
    {
      icon: Building2Icon,
      label: t('nav.business'),
      path: "/business",
    },
    {
      icon: HelpCircleIcon,
      label: t('nav.faq'),
      path: "/faq",
    },
  ];

  const handleNavigation = (item: any) => {
    if (item.action === "logout") {
      // Navigate to auth landing page on logout
      navigate('/auth');
      return;
    }
    navigate(item.path);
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
    onCollapseChange(newCollapsedState);
  };

  return (
    <div className={`fixed left-4 top-4 bottom-4 ${isCollapsed ? 'w-[70px]' : 'w-[218px]'} z-50 transition-all duration-300`}>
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
          >
            {isCollapsed ? (
              <ChevronRightIcon className="w-3 h-3 text-[#babab9]" />
            ) : (
              <ChevronLeftIcon className="w-3 h-3 text-[#babab9]" />
            )}
          </Button>
        </div>

        <div className="px-4 space-y-1 flex-1">
          {navigationItems.map((item) => (
            <Button
              key={item.label}
              variant="ghost"
              onClick={() => handleNavigation(item)}
              className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start px-3'} h-auto py-2.5 text-[#ababaa] hover:text-white hover:bg-[#323231] relative ${
                isActive(item.path)
                  ? "bg-[#323231] rounded-[19px]"
                  : ""
              } hover:rounded-[19px]`}
              title={isCollapsed ? item.label : undefined}
            >
              <item.icon className={`w-5 h-5 ${isCollapsed ? '' : 'mr-6'} ${
                  isActive(item.path) ? 'text-theme-icon' : ''
              }`} />
              {!isCollapsed && (
                <span className="[font-family:'Inter',Helvetica] font-normal text-[12.7px] tracking-[0] leading-[normal]">
                  {item.label}
                </span>
              )}
            </Button>
          ))}
        </div>

        {/* User Profile Section */}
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
              {/* Menu Navigation Changes: Settings gear icon added to user section */}
              <Button
                variant="ghost"
                onClick={() => navigate('/settings')}
                className="p-1 h-auto hover:bg-[#404040] rounded"
                title="Settings"
              >
                <SettingsIcon className="w-4 h-4 text-[#ababaa] hover:text-white" />
              </Button>
            </div>
            
            {/* Language Selection Enhancement: Relocated below username and settings */}
            <div className="relative">
              <Button
                variant="ghost"
                onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                className="w-full justify-start px-3 py-2 text-[#ababaa] hover:text-white hover:bg-[#323231] rounded-lg"
              >
                <GlobeIcon className="w-4 h-4 mr-3" />
                <span className="text-[12px]">
                  {(() => {
                    const currentLang = languages.find(lang => lang.code === language) || languages[1];
                    return `${currentLang.flag} ${currentLang.name}`;
                  })()}
                </span>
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
            
            {/* Theme Selection */}
            <div className="relative">
              <Button
                variant="ghost"
                onClick={() => setShowThemeDropdown(!showThemeDropdown)}
                className="w-full justify-start px-3 py-2 text-[#ababaa] hover:text-white hover:bg-[#323231] rounded-lg"
              >
                <div 
                  className="w-4 h-4 mr-3 rounded border border-gray-400"
                  style={{ backgroundColor: currentTheme.colors.primary }}
                />
                <span className="text-[12px]">
                  {currentTheme.name}
                </span>
                <ChevronDownIcon className="w-3 h-3 ml-auto" />
              </Button>
              
              {showThemeDropdown && (
                <div className="absolute bottom-full left-0 right-0 mb-1 bg-[#323231] rounded-lg shadow-lg z-50 border border-[#30302f]">
                  {themes.map((theme) => (
                    <button
                      key={theme.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setTheme(theme.id);
                        setShowThemeDropdown(false);
                      }}
                      className="w-full flex items-center space-x-3 px-3 py-2 text-[#ababaa] hover:text-white hover:bg-[#404040] first:rounded-t-lg last:rounded-b-lg"
                    >
                      <div 
                        className="w-4 h-4 rounded border border-gray-400"
                        style={{ backgroundColor: theme.colors.primary }}
                      />
                      <span className="text-[12px]">{theme.name}</span>
                      {currentTheme.id === theme.id && (
                        <div className="w-2 h-2 bg-white rounded-full ml-auto" />
                      )}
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

        {/* Separator */}
        <div className="mx-4 border-t border-[#323231] mb-2"></div>

        <div className="px-2 pb-2 space-y-0 relative">
          {bottomItems.map((item) => (
            <Button
              key={item.label}
              variant="ghost"
              onClick={() => handleNavigation(item)}
              className={`w-full ${isCollapsed ? 'justify-center px-2' : 'justify-start px-3'} h-auto py-2.5 text-[#7d7e7d] hover:text-white hover:bg-[#323231] hover:rounded-[19px] transition-all duration-200 ${
                item.path && isActive(item.path)
                  ? "bg-[#323231] border border-solid border-[#30302f] rounded-[19px]"
                  : ""
              }`}
              title={isCollapsed ? item.label : undefined}
            >
              <item.icon className={`w-5 h-5 ${isCollapsed ? '' : 'mr-6'} ${
                item.path && isActive(item.path) ? 'text-theme-icon' : ''
              }`} />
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