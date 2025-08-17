import React, { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";

export const Layout = (): JSX.Element => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();

  return (
    <div className="w-screen min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] relative">
      <Sidebar onCollapseChange={setSidebarCollapsed} />
      <div className={`${sidebarCollapsed ? 'ml-[86px]' : 'ml-[250px]'} p-4 min-h-screen transition-all duration-300 ease-in-out`}>
        <div key={location.pathname} className="animate-page-fade-in">
          <Outlet />
        </div>
      </div>
    </div>
  );
};