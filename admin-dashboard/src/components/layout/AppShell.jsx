import React from "react";
import Sidebar from "./Sidebar.jsx";
import MobileNav from "./MobileNav.jsx";
import TopBanner from "./TopBanner.jsx";
import useEngineStatus from "../../hooks/useEngineStatus.js";

export default function AppShell({ settings, children }) {
  const engineStatus = useEngineStatus();
  const content = React.isValidElement(children) ? React.cloneElement(children, { engineStatus }) : children;
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBanner settings={settings} engineStatus={engineStatus} />
          <main className="flex-1 p-4 pb-20 md:p-6 md:pb-6">{content}</main>
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
