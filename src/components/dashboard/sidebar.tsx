import React from "react";
import { Home, Users, BarChart3, LogOut, ChevronDown, X } from "lucide-react";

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
  userEmail = "paul@ninaapp.co",
  userName = "paul",
  onLogout,
}) => {
  const menuItems = [
    { id: "dashboard", label: "Tableau de bord", icon: Home },
    { id: "users", label: "Utilisateurs", icon: Users },
    { id: "prospects", label: "Prospection", icon: BarChart3 },
  ];

  return (
    <div className="bg-[#8B3A3A] text-white flex flex-col h-full">
      {/* Logo */}
      <div className="p-4 md:p-6 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src={logo} alt={appName} className="h-8 md:h-10 w-auto object-contain" />
          <span className="text-lg md:text-xl font-bold hidden md:inline">{appName}</span>
        </div>
        <button
          onClick={onToggle}
          className="md:hidden p-1 hover:bg-white/10 rounded transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 md:py-6 px-3 md:px-4">
        <div className="space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPage === (item.id as any);
            return (
              <button
                key={item.id}
                onClick={() => onPageChange(item.id as any)}
                className={`w-full flex items-center gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg transition-all text-sm md:text-base ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "text-white/70 hover:text-white hover:bg-white/10"
                }`}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <span className="font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-white/10 p-3 md:p-4 space-y-3">
        {/* User Profile */}
        <div className="px-3 md:px-4 py-3 bg-white/10 rounded-lg">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <span className="text-sm font-medium">{userName.charAt(0).toUpperCase()}</span>
            </div>
            <div className="flex-1 min-w-0 hidden md:block">
              <p className="text-sm font-medium truncate">{userEmail}</p>
              <p className="text-xs text-white/60 uppercase tracking-wide">ADMIN</p>
            </div>
          </div>
          <button className="w-full flex items-center justify-center md:justify-start gap-2 px-3 py-2 text-xs md:text-sm text-white/80 hover:text-white hover:bg-white/10 rounded transition-colors">
            <span>⚙️</span>
            <span className="hidden md:inline">Paramètres</span>
          </button>
        </div>

        {/* Language */}
        <div className="hidden md:block px-4 py-2">
          <button className="w-full flex items-center justify-between text-sm text-white/80 hover:text-white transition-colors">
            <span>🇫🇷 Français</span>
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>

        {/* Logout */}
        <button
          onClick={onLogout}
          className="w-full hidden md:flex items-center gap-2 px-4 py-3 text-sm text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Se déconnecter</span>
        </button>
      </div>
    </div>
  );
};
