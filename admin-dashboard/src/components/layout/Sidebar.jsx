import React from "react";
import { NavLink } from "react-router-dom";
import { LayoutDashboard, Bot, Brain, Settings, ScrollText, LogOut } from "lucide-react";
import { useAuth } from "../../hooks/useAuth.jsx";

const items = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/strategies", label: "Strategies", icon: Bot },
  { to: "/ai-insights", label: "AI Insights", icon: Brain },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/logs", label: "Logs", icon: ScrollText },
];

export default function Sidebar() {
  const { logout } = useAuth();
  return (
    <aside className="hidden md:flex md:w-60 md:flex-col md:border-r md:border-[#232A38] md:bg-[#0F141C] md:p-4">
      <div className="mb-6 px-2">
        <div className="text-lg font-semibold tracking-tight">Kigali <span className="text-[#3B82F6]">Quant</span></div>
        <div className="text-xs text-slate-500">Obsidian Terminal</div>
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${isActive ? "bg-[#1A2332] text-[#93C5FD]" : "text-slate-300 hover:bg-[#151A23]"}`}>
            <Icon size={16} /> {label}
          </NavLink>
        ))}
      </nav>
      <button className="btn mt-4 flex items-center justify-center gap-2" onClick={logout}><LogOut size={16}/>Logout</button>
    </aside>
  );
}
