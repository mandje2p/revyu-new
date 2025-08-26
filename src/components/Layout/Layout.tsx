import React, { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { useTheme } from "../../contexts/ThemeContext";

export const Layout = (): JSX.Element => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();
  const { currentTheme } = useTheme();

  return (
    <div 
      className="w-screen min-h-screen relative"
      style={{ background: currentTheme.colors.background }}
    >
      <Sidebar onCollapseChange={setSidebarCollapsed} />
      <div className={`${sidebarCollapsed ? 'ml-[86px]' : 'ml-[250px]'} p-4 min-h-screen transition-all duration-300 ease-in-out`}>
        <div key={location.pathname} className="animate-page-fade-in">
          <Outlet />
        </div>
      </div>
    </div>
  );
};