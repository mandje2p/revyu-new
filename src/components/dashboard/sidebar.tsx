import React from "react";
import { Home, Users, BarChart3, LogOut, ChevronDown, Globe, Settings } from "lucide-react";

interface SidebarProps {
  logo?: string;
  appName?: string;
  isOpen: boolean;
  onToggle: () => void;
  currentPage: "dashboard" | "users" | "prospects";
  onPageChange: (page: "dashboard" | "users" | "prospects") => void;
  userEmail?: string;
  userName?: string;
  onLogout?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  logo = "/nina-logo.png",
  appName = "NINA",
  isOpen,
  onToggle,
  currentPage,
  onPageChange,
  userEmail = "paul@revyu.co",
  userName = "paul",
  onLogout,
}) => {
  const menuItems = [
    { id: "dashboard", label: "Tableau de bord", icon: Home },
    { id: "users", label: "Utilisateurs", icon: Users },
    { id: "prospects", label: "Prospection", icon: BarChart3 },
  ];

  return (
    <>
      {/* Sidebar */}
      <div
        className={`fixed lg:static inset-y-0 left-0 transform transition-transform duration-300 z-50 w-64 bg-[#8B4545] text-white flex flex-col ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Logo */}
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <img src={logo} alt={appName} className="h-10 w-auto object-contain" />
            <span className="text-xl font-bold">{appName}</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-6 px-4">
          <div className="space-y-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === (item.id as any);
              return (
                <button
                  key={item.id}
                  onClick={() => onPageChange(item.id as any)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-sm font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Footer */}
        <div className="border-t border-white/10 p-4 space-y-3">
          {/* User Profile */}
          <div className="px-4 py-3 bg-white/10 rounded-lg">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                <span className="text-sm font-medium">{userName.charAt(0).toUpperCase()}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{userEmail}</p>
                <p className="text-xs text-white/60 uppercase tracking-wide">ADMIN</p>
              </div>
            </div>
            <button className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/80 hover:text-white hover:bg-white/10 rounded transition-colors">
              <Settings className="w-4 h-4" />
              <span>Paramètres</span>
            </button>
          </div>

          {/* Language */}
          <div className="px-4 py-2">
            <button className="w-full flex items-center justify-between text-sm text-white/80 hover:text-white transition-colors">
              <span>🇫🇷 Français</span>
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {/* Logout */}
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-4 py-3 text-sm text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </div>

      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onToggle}
        />
      )}
    </>
  );
};
