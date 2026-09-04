import { MenuIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { useTheme } from "../../contexts/ThemeContext";
import { DASHBOARD_PATH } from "../../lib/routes";

const MOBILE_ROUTE_TITLES: Array<{ match: (pathname: string) => boolean; label: string }> = [
  { match: (pathname) => pathname === DASHBOARD_PATH, label: "Tableau de bord" },
  { match: (pathname) => pathname.startsWith("/google-reviews"), label: "Avis Google" },
  { match: (pathname) => pathname.startsWith("/users"), label: "Utilisateurs" },
  { match: (pathname) => pathname.startsWith("/business"), label: "Entreprise" },
  { match: (pathname) => pathname.startsWith("/faq"), label: "FAQ" },
  { match: (pathname) => pathname.startsWith("/settings"), label: "Paramètres" },
  { match: (pathname) => pathname.startsWith("/account"), label: "Compte" },
  { match: (pathname) => pathname.startsWith("/loyalty/performance"), label: "Fidélité & Jeux" },
  { match: (pathname) => pathname.startsWith("/loyalty/actions"), label: "Actions" },
  { match: (pathname) => pathname.startsWith("/loyalty/customization"), label: "Personnalisation" },
  { match: (pathname) => pathname.startsWith("/loyalty/gains"), label: "Gains" },
  { match: (pathname) => pathname.startsWith("/loyalty/preview"), label: "Aperçu & test" },
];

/**
 * Affiche le layout principal de l'application avec la sidebar et une zone de contenu à scroll unique.
 *
 * La Topbar a été supprimée du layout global : chaque page est responsable d'afficher son propre titre/entête si besoin.
 * Le shell garantit aussi que le scroll et la surface de contenu ne laissent plus apparaître de fond résiduel
 * entre le layout partagé et les pages connectées.
 *
 * @returns Le layout React contenant la sidebar et un `Outlet` React Router.
 * @throws {Error} Si `useTheme()` est utilisé en dehors d'un `ThemeProvider`.
 * @example
 * // App.tsx
 * <Routes>
 *   <Route element={<Layout />}>
 *     <Route path="/dashboard" element={<Dashboard />} />
 *   </Route>
 * </Routes>
 */
export const Layout = (): JSX.Element => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const location = useLocation();
  const { currentTheme } = useTheme();
  const mobileTitle = useMemo(
    () => MOBILE_ROUTE_TITLES.find((entry) => entry.match(location.pathname))?.label ?? "Revyu",
    [location.pathname],
  );

  // Hide layout sidebar for super-admin routes (they have their own sidebars).
  // /dashboard now uses the shared sidebar like every other page.
  const isDashboardRoute = location.pathname.startsWith("/super-admin");

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname, location.search]);

  return (
    <div
      data-testid="authenticated-shell"
      className="relative h-screen w-full overflow-hidden bg-[#ECE8F3]"
      style={{ backgroundColor: isDashboardRoute ? "#F5EFE7" : (currentTheme.colors.contentBackground || "#ECE8F3") }}
    >
      <div
        data-testid="authenticated-shell-overlay"
        aria-hidden={!mobileSidebarOpen}
        className={`fixed inset-0 z-40 bg-black/55 transition-opacity duration-300 lg:hidden ${
          mobileSidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setMobileSidebarOpen(false)}
      />

      {!isDashboardRoute && (
        <Sidebar
          onCollapseChange={setSidebarCollapsed}
          isMobileOpen={mobileSidebarOpen}
          onMobileClose={() => setMobileSidebarOpen(false)}
        />
      )}

      <div
        className={`flex h-screen flex-col overflow-hidden transition-all duration-300 ease-in-out ${
          isDashboardRoute ? "" : `lg:px-6 lg:py-4 ${sidebarCollapsed ? "lg:ml-[112px]" : "lg:ml-[294px]"}`
        }`}
      >
        {!isDashboardRoute && (
          <header
            className="sticky top-0 z-30 bg-transparent px-4 lg:hidden"
            style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)" }}
          >
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                aria-label="Ouvrir le menu"
                className="inline-flex h-11 w-11 items-center justify-center text-[#C9724C]"
                onClick={() => {
                  setSidebarCollapsed(false);
                  setMobileSidebarOpen(true);
                }}
              >
                <svg
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M3 12h18M3 18h18" />
                </svg>
              </button>

              <div className="flex-1 text-center">
                <img
                  src="/icons/ninalogo-head.png"
                  alt="Nina Logo"
                  className="h-12 mx-auto"
                />
              </div>

              <div className="h-11 w-11 shrink-0" aria-hidden="true" />
            </div>
          </header>
        )}

        {isDashboardRoute ? (
          <Outlet />
        ) : (
          <div className="flex-1 min-h-0 overflow-hidden p-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] sm:p-5 lg:px-0 lg:pb-4 lg:pt-2">
            <div
              data-testid="authenticated-shell-scroll-region"
              className="mx-auto h-full max-w-[1500px] overflow-y-auto overscroll-contain"
            >
              <div key={location.pathname} className="animate-page-fade-in min-h-full pb-[15px]">
                <Outlet />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
