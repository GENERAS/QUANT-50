import React from "react";
import { NavLink } from "react-router-dom";
import { LayoutDashboard, Bot, Brain, Settings, ScrollText, LogOut, Users } from "lucide-react";
import { useAuth } from "../../hooks/useAuth.jsx";

const items = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/strategies", label: "Strategies", icon: Bot },
  { to: "/ai-insights", label: "AI Insights", icon: Brain },
  { to: "/waitlist-admin", label: "Waitlist", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/logs", label: "Logs", icon: ScrollText },
];

export default function Sidebar() {
  const { logout } = useAuth();
  return (
    <aside className="hidden md:flex md:w-60 md:flex-col md:border-r md:border-slate-200 md:bg-slate-950 md:p-4">
      <div className="mb-6 px-2">
        <div className="flex items-center gap-2">
          <img src="/quant50-logo.png" alt="Quant50" className="h-9 w-auto max-w-[160px] object-contain rounded-md bg-white px-1.5 py-1" />
        </div>
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? "bg-green-600 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}>
            <Icon size={16} /> {label}
          </NavLink>
        ))}
      </nav>
      <button className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800" onClick={logout}><LogOut size={16}/>Logout</button>
    </aside>
  );
}
