import React from "react";
import { NavLink } from "react-router-dom";
import { LayoutDashboard, Bot, Brain, Settings, ScrollText, Users } from "lucide-react";

const items = [
  { to: "/dashboard", icon: LayoutDashboard },
  { to: "/strategies", icon: Bot },
  { to: "/ai-insights", icon: Brain },
  { to: "/waitlist-admin", icon: Users },
  { to: "/settings", icon: Settings },
  { to: "/logs", icon: ScrollText },
];

export default function MobileNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-[#232A38] bg-[#0F141C] md:hidden">
      {items.map(({ to, icon: Icon }) => (
        <NavLink key={to} to={to} className={({ isActive }) => `flex flex-1 items-center justify-center py-3 ${isActive ? "text-[#3B82F6]" : "text-slate-400"}`}>
          <Icon size={20} />
        </NavLink>
      ))}
    </nav>
  );
}
