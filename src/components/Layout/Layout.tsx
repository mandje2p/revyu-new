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
  { match: (pathname) => pathname.startsWith("/business"), label: "Business" },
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
 * Affiche le layout principal de l'application avec la sidebar et le contenu de la route courante.
 *
 * La Topbar a été supprimée du layout global : chaque page est responsable d'afficher son propre titre/entête si besoin.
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

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname, location.search]);

  return (
    <div
      className="relative min-h-screen w-full overflow-x-hidden"
      style={{ background: currentTheme.colors.background }}
    >
      <div
        aria-hidden={!mobileSidebarOpen}
        className={`fixed inset-0 z-40 bg-black/55 transition-opacity duration-300 lg:hidden ${
          mobileSidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setMobileSidebarOpen(false)}
      />

      <Sidebar
        onCollapseChange={setSidebarCollapsed}
        isMobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <div
        className={`flex min-h-screen flex-col transition-all duration-300 ease-in-out ${
          sidebarCollapsed ? "lg:ml-[86px]" : "lg:ml-[250px]"
        }`}
      >
        <header
          className="sticky top-0 z-30 border-b border-black/10 bg-white/75 px-4 pb-4 backdrop-blur-xl lg:hidden"
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.9rem)" }}
        >
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              aria-label="Ouvrir le menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-black/10 bg-white/80 text-[#212121] shadow-sm"
              onClick={() => {
                setSidebarCollapsed(false);
                setMobileSidebarOpen(true);
              }}
            >
              <MenuIcon className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#6b7280]">Revyu</p>
              <h1 className="truncate text-[18px] font-semibold text-[#212121]">{mobileTitle}</h1>
            </div>

            <div className="h-11 w-11 shrink-0" aria-hidden="true" />
          </div>
        </header>

        <div className="flex-1 p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:p-5 lg:p-4">
          <div className="mx-auto max-w-[1400px]">
            <div className="space-y-4 pb-4">
              <div key={location.pathname} className="animate-page-fade-in">
                <Outlet />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
