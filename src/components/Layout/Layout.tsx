import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { useTheme } from "../../contexts/ThemeContext";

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
            <Topbar />
            <div key={location.pathname} className="animate-page-fade-in">
              <Outlet />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
