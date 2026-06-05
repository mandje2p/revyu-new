import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { useTheme } from "../../contexts/ThemeContext";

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
 *     <Route path="/" element={<Dashboard />} />
 *   </Route>
 * </Routes>
 */
export const Layout = (): JSX.Element => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();
  const { currentTheme } = useTheme();

  return (
    <div 
      className="w-screen h-screen relative overflow-hidden"
      style={{ background: currentTheme.colors.background }}
    >
      <Sidebar onCollapseChange={setSidebarCollapsed} />
      <div
        className={`${sidebarCollapsed ? "ml-[86px]" : "ml-[250px]"} p-4 h-screen overflow-hidden transition-all duration-300 ease-in-out`}
      >
        <div className="max-w-[1400px] mx-auto h-full overflow-auto">
          <div className="space-y-4 pb-4">
            <div key={location.pathname} className="animate-page-fade-in">
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
