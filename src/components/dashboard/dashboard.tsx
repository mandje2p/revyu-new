import React, { useState } from "react";
import { Menu, LogOut, ChevronDown, X } from "lucide-react";
import { Sidebar } from "./sidebar";
import { StatsCard } from "./stats-card";
import { AdminCard } from "./admin-card";
import { UserTable } from "./user-table";

interface DashboardProps {
  logo?: string;
  appName?: string;
  onLogout?: () => void;
  userEmail?: string;
  userName?: string;
}

export const Dashboard: React.FC<DashboardProps> = ({
  logo = "/nina-logo.png",
  appName = "NINA",
  onLogout,
  userEmail = "paul@ninaapp.co",
  userName = "paul",
}): JSX.Element => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState<"dashboard" | "users" | "prospects">("dashboard");

  const stats = [
    {
      label: "UTILISATEURS SAAS",
      value: "4",
      description: "Comptes avec accès produit ou tenant détecté",
    },
    {
      label: "PROSPECTS",
      value: "1",
      description: "Leads isolés au importés depuis le CSV",
    },
    {
      label: "ABONNEMENTS ACTIFS",
      value: "0",
      description: "Statut Stripe synchronisé comme actif",
    },
    {
      label: "ESPACES PRÊTS",
      value: "4",
      description: "Tenant * jeu principal disponibles",
    },
  ];

  const adminPages = [
    {
      title: "Pipeline comptes",
      value: "5",
      description: "Vue dédiée aux tenants, ou billing, aux connexions récentes et au bouton Se connecter.",
      badge: "Voir les utilisateurs",
      icon: "👥",
      tags: [
        { label: "Actifs", value: "5", variant: "primary" },
        { label: "Onboarding", value: "2", variant: "warning" },
        { label: "Workspace prêt", value: "1", variant: "warning" },
        { label: "Prospects", value: "1", variant: "warning" },
      ],
    },
    {
      title: "Billing",
      value: "0",
      description: "Vue dédiée au CSV, aux notes CRM et aux pastilles de suivi de conversion.",
      badge: "Voir la prospection",
      icon: "✓",
      tags: [
        { label: "Actifs", value: "0", variant: "success" },
        { label: "À risque", value: "0", variant: "warning" },
        { label: "Espaces prêts", value: "1", variant: "warning" },
      ],
    },
    {
      title: "Prospection CRM",
      value: "0",
      description: "Vue dédiée aux tenants, ou billing, aux connexions récentes et au bouton Se connecter.",
      badge: "Voir la prospection",
      icon: "🏢",
      tags: [
        { label: "Contactés", value: "0", variant: "primary" },
        { label: "Imports fusionnés", value: "0", variant: "warning" },
        { label: "Prospects pers", value: "1", variant: "warning" },
      ],
    },
  ];

  const users = [
    {
      id: 1,
      email: "paul@ninaapp.co",
      segment: "Utilisateur SaaS",
      status: "Actif",
      billing: "Aucun abonnement actif",
    },
    {
      id: 2,
      email: "molliangmld.com",
      segment: "Utilisateur SaaS",
      status: "Actif",
      billing: "Aucun abonnement actif",
    },
  ];

  return (
    <div className="flex min-h-screen bg-[#E8DCC8]">
      {/* Sidebar - Hidden on mobile, fixed position */}
      <div className="hidden md:block w-64 flex-shrink-0">
        <Sidebar
          logo={logo}
          appName={appName}
          isOpen={true}
          onToggle={() => {}}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          userEmail={userEmail}
          userName={userName}
          onLogout={onLogout}
        />
      </div>

      {/* Mobile Sidebar - Visible on mobile */}
      {sidebarOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 z-50 w-64 md:hidden">
            <Sidebar
              logo={logo}
              appName={appName}
              isOpen={true}
              onToggle={() => setSidebarOpen(false)}
              currentPage={currentPage}
              onPageChange={(page) => {
                setCurrentPage(page);
                setSidebarOpen(false);
              }}
              userEmail={userEmail}
              userName={userName}
              onLogout={onLogout}
            />
          </div>
        </>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Top Bar */}
        <div className="bg-white border-b border-gray-200 px-4 md:px-6 py-3 md:py-4 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors md:hidden"
            >
              {sidebarOpen ? (
                <X className="w-6 h-6 text-gray-600" />
              ) : (
                <Menu className="w-6 h-6 text-gray-600" />
              )}
            </button>
            <div>
              <h1 className="text-lg md:text-xl font-semibold text-gray-900">
                {currentPage === "dashboard" && "Tableau de bord admin"}
                {currentPage === "users" && "Utilisateurs"}
                {currentPage === "prospects" && "Prospection"}
              </h1>
              {currentPage === "dashboard" && (
                <p className="text-xs md:text-sm text-gray-600 mt-1">Mode supervision</p>
              )}
            </div>
          </div>
          <button
            onClick={onLogout}
            className="hidden md:flex items-center gap-2 px-4 py-2 text-sm text-white bg-[#8B3A3A] rounded-full hover:bg-[#6B2A2A] transition-colors"
          >
            <span>Actualiser</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          {currentPage === "dashboard" && (
            <>
              {/* Description */}
              <p className="text-gray-600 text-xs md:text-sm mb-6 md:mb-8">
                Trois espaces séparés plisent désormais la supervision Revyu : cockpit global, portefeuille utilisateurs SaaS et pipeline de prospection.
              </p>

              {/* Stats Grid - Responsive */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
                {stats.map((stat, idx) => (
                  <StatsCard key={idx} {...stat} />
                ))}
              </div>

              {/* Admin Pages Section */}
              <div className="mb-6 md:mb-8">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-lg md:text-xl font-semibold text-gray-900">Pages admin séparées</h2>
                    <p className="text-xs md:text-sm text-gray-600 mt-1">
                      Le cockpit super-admin délinque désormais la vue glissière, la liste utilisateurs SaaS et la prospection pour éviter les mélanges de contexte.
                    </p>
                  </div>
                  <div className="flex gap-2 flex-col md:flex-row">
                    <button className="px-3 md:px-4 py-2 bg-[#8B3A3A] text-white rounded-full text-xs md:text-sm font-medium hover:bg-[#6B2A2A] transition-colors flex items-center justify-center gap-2">
                      <span>Utilisateurs</span>
                      <span className="hidden md:inline">→</span>
                    </button>
                    <button className="px-3 md:px-4 py-2 bg-[#8B3A3A] text-white rounded-full text-xs md:text-sm font-medium hover:bg-[#6B2A2A] transition-colors flex items-center justify-center gap-2">
                      <span>Prospection</span>
                      <span className="hidden md:inline">→</span>
                    </button>
                  </div>
                </div>

                {/* Admin Cards Grid - Responsive */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-6">
                  {adminPages.map((page, idx) => (
                    <AdminCard key={idx} {...page} />
                  ))}
                </div>
              </div>

              {/* Users Table - Horizontal scroll on mobile */}
              <div>
                <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-4">Utilisateurs</h2>
                <UserTable users={users} />
              </div>
            </>
          )}

          {currentPage === "users" && (
            <div className="bg-white rounded-lg p-4 md:p-6">
              <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-4">Utilisateurs SaaS</h2>
              <UserTable users={users} />
            </div>
          )}

          {currentPage === "prospects" && (
            <div className="bg-white rounded-lg p-4 md:p-6">
              <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-4">Pipeline de prospection</h2>
              <p className="text-gray-600 text-sm">Contenu à venir...</p>
            </div>
          )}
        </div>

        {/* Mobile Bottom Bar */}
        <div className="md:hidden bg-white border-t border-gray-200 p-4 flex gap-2">
          <button
            onClick={onLogout}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm text-white bg-[#8B3A3A] rounded-full hover:bg-[#6B2A2A] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>
    </div>
  );
};
