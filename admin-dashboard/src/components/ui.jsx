import React from "react";

export function Card({ title, right, children, className = "" }) {
  return (
    <section className={`card p-4 ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, tone }) {
  const color = tone === "green" ? "text-[#16A34A]" : tone === "red" ? "text-[#DC2626]" : tone === "amber" ? "text-[#D97706]" : tone === "dark" ? "text-slate-950" : "text-slate-900";
  return (
    <div className={`card p-4 ${tone === "dark" ? "border-slate-300 bg-slate-100" : ""}`}>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`mt-1 text-xl font-semibold mono tabular-nums ${color}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}
