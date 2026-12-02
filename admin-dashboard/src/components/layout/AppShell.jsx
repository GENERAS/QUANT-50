import React from "react";
import Sidebar from "./Sidebar.jsx";
import MobileNav from "./MobileNav.jsx";
import TopBanner from "./TopBanner.jsx";

export default function AppShell({ settings, children }) {
  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100">
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBanner settings={settings} />
          <main className="flex-1 p-4 pb-20 md:p-6 md:pb-6">{children}</main>
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
