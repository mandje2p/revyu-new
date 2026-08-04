import React, { useState } from "react";
import { Menu, LogOut, ChevronDown, Users, BarChart3, Home, Settings, Globe } from "lucide-react";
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
  userEmail = "paul@revyu.co",
  userName = "paul",
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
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
      email: "paul@revyu.co",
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
    <div className="flex min-h-screen bg-[#F5EFE7]">
      {/* Sidebar */}
      <Sidebar
        logo={logo}
        appName={appName}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        userEmail={userEmail}
        userName={userName}
        onLogout={onLogout}
      />

      {/* Main Content */}
      <div className={`flex-1 transition-all duration-300 ${sidebarOpen ? "ml-0" : "ml-0"}`}>
        {/* Top Bar */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors lg:hidden"
            >
              <Menu className="w-6 h-6 text-gray-600" />
            </button>
            <div>
              <h1 className="text-lg font-semibold text-gray-900">
                {currentPage === "dashboard" && "Tableau de bord admin"}
                {currentPage === "users" && "Utilisateurs"}
                {currentPage === "prospects" && "Prospection"}
              </h1>
              {currentPage === "dashboard" && (
                <p className="text-sm text-gray-600 mt-1">Mode supervision</p>
              )}
            </div>
          </div>
          <button
            onClick={onLogout}
            className="flex items-center gap-2 px-4 py-2 text-sm text-white bg-[#8B4545] rounded-full hover:bg-[#5C2E2E] transition-colors"
          >
            <span>Actualiser</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 lg:p-8">
          {currentPage === "dashboard" && (
            <>
              {/* Description */}
              <p className="text-gray-600 text-sm mb-8">
                Trois espaces séparés plisent désormais la supervision Revyu : cockpit global, portefeuille utilisateurs SaaS et pipeline de prospection.
              </p>

              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {stats.map((stat, idx) => (
                  <StatsCard key={idx} {...stat} />
                ))}
              </div>

              {/* Admin Pages Section */}
              <div className="mb-8">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">Pages admin séparées</h2>
                    <p className="text-sm text-gray-600 mt-1">
                      Le cockpit super-admin délinque désormais la vue glissière, la liste utilisateurs SaaS et la prospection pour éviter les mélanges de contexte.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button className="px-4 py-2 bg-[#8B4545] text-white rounded-full text-sm font-medium hover:bg-[#5C2E2E] transition-colors flex items-center gap-2">
                      <span>Ouvrir les utilisateurs</span>
                      <span>→</span>
                    </button>
                    <button className="px-4 py-2 bg-[#8B4545] text-white rounded-full text-sm font-medium hover:bg-[#5C2E2E] transition-colors flex items-center gap-2">
                      <span>Ouvrir la prospection</span>
                      <span>→</span>
                    </button>
                  </div>
                </div>

                {/* Admin Cards Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
                  {adminPages.map((page, idx) => (
                    <AdminCard key={idx} {...page} />
                  ))}
                </div>
              </div>

              {/* Users Table */}
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Utilisateurs</h2>
                <UserTable users={users} />
              </div>
            </>
          )}

          {currentPage === "users" && (
            <div className="bg-white rounded-lg p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Utilisateurs SaaS</h2>
              <UserTable users={users} />
            </div>
          )}

          {currentPage === "prospects" && (
            <div className="bg-white rounded-lg p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Pipeline de prospection</h2>
              <p className="text-gray-600">Contenu à venir...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
