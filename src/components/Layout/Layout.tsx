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
 * Affiche le layout principal de l'application avec la sidebar et une zone de contenu à scroll unique.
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
      className="relative h-screen w-full overflow-hidden bg-[linear-gradient(180deg,#0f1020_0%,#1b1432_35%,#f2ecfb_100%)]"
      style={{ background: currentTheme.colors.backgroundGradient || "linear-gradient(180deg,#0f1020_0%,#1b1432_35%,#f2ecfb_100%)" }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[320px] bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.24),transparent_55%)]" />
      <div className="pointer-events-none absolute right-[-120px] top-[80px] h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgba(196,186,217,0.22),transparent_68%)]" />
      <div className="pointer-events-none absolute bottom-[-120px] left-[-120px] h-[280px] w-[280px] rounded-full bg-[radial-gradient(circle,rgba(42,33,70,0.18),transparent_70%)]" />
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
        className={`flex h-screen flex-col overflow-hidden transition-all duration-300 ease-in-out lg:px-6 lg:py-4 ${
          sidebarCollapsed ? "lg:ml-[112px]" : "lg:ml-[294px]"
        }`}
      >
        <header
          className="sticky top-0 z-30 border-b border-white/10 bg-[#130f23]/80 px-4 pb-4 backdrop-blur-xl lg:hidden"
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.9rem)" }}
        >
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              aria-label="Ouvrir le menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/12 text-white shadow-[0_12px_30px_rgba(0,0,0,0.2)]"
              onClick={() => {
                setSidebarCollapsed(false);
                setMobileSidebarOpen(true);
              }}
            >
              <MenuIcon className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/55">Revyu</p>
              <h1 className="truncate text-[18px] font-semibold text-white">{mobileTitle}</h1>
            </div>

            <div className="h-11 w-11 shrink-0" aria-hidden="true" />
          </div>
        </header>

        <div className="flex-1 min-h-0 p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:p-5 lg:px-0 lg:pb-4 lg:pt-2">
          <div className="mx-auto h-full max-w-[1500px] overflow-y-auto overscroll-contain pr-1">
            <div key={location.pathname} className="animate-page-fade-in pb-1">
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
