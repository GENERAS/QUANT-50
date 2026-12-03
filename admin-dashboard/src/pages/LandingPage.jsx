import React, { useState } from "react";
import { Link } from "react-router-dom";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { Shield, Target, Layers, Activity, Lock, ArrowRight, CheckCircle2, Bot, BarChart3 } from "lucide-react";

const INTERESTS = ["Follow Challenge Results", "Potential Investor / Backer", "Partner"];

const guardrails = [
  { icon: Layers, color: "#3B82F6", title: "5-Bullet Isolation", desc: "$10 margin × 20x = $200 notional per bullet on a $50 account. Isolated margin keeps one trade from draining the reserve." },
  { icon: Target, color: "#10B981", title: "Fee-Adjusted SL / TP", desc: "Hard -$2.00 net max loss and +$4.00 net target. SL/TP triggers are fee-adjusted and placed exchange-side for survival." },
  { icon: Shield, color: "#F59E0B", title: "BTC/SOL Whitelist", desc: "Strategy routing constrained to liquid pairs with known min-notional behavior, reducing slippage and execution surprises." },
];

const steps = [
  { icon: Bot, title: "Configure Guardrails", desc: "Set capital, leverage, and risk limits from the admin command center. Defaults enforce the $50 protection model." },
  { icon: Activity, title: "Engine Executes", desc: "The bot engine monitors Binance Futures via WebSocket, evaluates strategies, and places exchange-side SL/TP on every entry." },
  { icon: BarChart3, title: "Audit & Learn", desc: "Every trade is logged, post-mortem tagged, and reviewed. AI coaching adjusts parameters — never risk limits." },
];

export default function LandingPage() {
  const [form, setForm] = useState({ name: "", email: "", contactHandle: "", interestType: INTERESTS[0] });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const name = form.name.trim().slice(0, 120);
      const email = form.email.trim().slice(0, 120);
      const contactHandle = form.contactHandle.trim().slice(0, 120);
      const interestType = INTERESTS.includes(form.interestType) ? form.interestType : INTERESTS[0];
      if (!name || !email) throw new Error("Name and email are required.");
      await addDoc(collection(db, "waitlist"), { name, email, contactHandle, interestType, createdAt: serverTimestamp() });
      setDone(true);
      setForm({ name: "", email: "", contactHandle: "", interestType: INTERESTS[0] });
    } catch (err) {
      const msg = err?.code === "resource-exhausted" ? "Service is temporarily busy. Please try again later." : (err?.message || "Could not join waitlist.");
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 selection:bg-[#3B82F6]/30">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.12),transparent_45%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.08),transparent_35%)]" />

      <header className="sticky top-0 z-30 border-b border-[#232A38]/80 bg-[#0B0E14]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <img src="/quant50-logo.png" alt="Quant50" className="h-9 w-auto max-w-[170px] object-contain" />
            <span className="hidden rounded-full border border-[#232A38] bg-[#151A23] px-2.5 py-1 text-[11px] text-slate-400 md:inline">Binance USDⓈ-M</span>
          </div>
          <div className="flex items-center gap-3">
            <a href="#waitlist" className="hidden text-sm text-slate-300 hover:text-white sm:block">Waitlist</a>
            <Link to="/login" className="btn btn-blue">Admin Login</Link>
          </div>
        </div>
      </header>

      <main className="relative">
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-[1.1fr_.9fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-1 text-xs font-medium text-[#F59E0B]">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B] animate-pulse" /> Current Phase: Testnet Audit
            </div>
            <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight md:text-6xl">
              Automated futures trading, <span className="text-[#3B82F6]">built around risk.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-400">
              Quant50 is a disciplined Binance USDⓈ-M engine for a $50 account. Every trade gets fee-adjusted SL/TP, exchange-side protection, and hard daily guardrails before scale.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#waitlist" className="btn btn-blue inline-flex items-center gap-2 px-5 py-2.5">Join Waitlist <ArrowRight size={16} /></a>
              <a href="#guardrails" className="btn inline-flex items-center gap-2 px-5 py-2.5">View Guardrails</a>
            </div>
            <div className="mt-10 grid grid-cols-3 gap-3 max-w-lg">
              {[["$50", "Starting capital"], ["-$2.00", "Max net loss"], ["+$4.00", "Net target"]].map(([v, l]) => (
                <div key={l} className="rounded-xl border border-[#232A38] bg-[#151A23]/70 p-3">
                  <div className="mono text-lg font-semibold text-slate-100">{v}</div>
                  <div className="text-[11px] text-slate-500">{l}</div>
                </div>
              ))}
            </div>
          </div>

          <div id="waitlist" className="card relative overflow-hidden p-6 md:p-7">
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#3B82F6]/60 to-transparent" />
            <div className="text-sm font-medium text-[#3B82F6]">Early Access</div>
            <h2 className="mt-2 text-2xl font-semibold">Join the Quant50 waitlist</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">Follow the Testnet audit, challenge results, or explore investor/partner access.</p>
            {done ? (
              <div className="mt-6 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-5">
                <div className="flex items-center gap-2 text-[#10B981] font-medium"><CheckCircle2 size={18} /> You're on the waitlist</div>
                <p className="mt-2 text-sm text-slate-300">We'll reach out with audit updates and challenge results.</p>
                <button className="btn mt-4" onClick={() => setDone(false)}>Add another response</button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="mt-6 space-y-4">
                <label className="block text-xs text-slate-400">Name
                  <input className="input mt-1.5" value={form.name} onChange={(e)=>setForm(f=>({...f,name:e.target.value}))} maxLength={120} required placeholder="Your name" />
                </label>
                <label className="block text-xs text-slate-400">Email
                  <input className="input mt-1.5" type="email" value={form.email} onChange={(e)=>setForm(f=>({...f,email:e.target.value}))} maxLength={120} required placeholder="you@example.com" />
                </label>
                <label className="block text-xs text-slate-400">Contact Handle <span className="text-slate-600">(optional)</span>
                  <input className="input mt-1.5" value={form.contactHandle} onChange={(e)=>setForm(f=>({...f,contactHandle:e.target.value}))} maxLength={120} placeholder="@telegram / X / +250..." />
                </label>
                <label className="block text-xs text-slate-400">Interest
                  <select className="input mt-1.5" value={form.interestType} onChange={(e)=>setForm(f=>({...f,interestType:e.target.value}))}>
                    {INTERESTS.map((i) => <option key={i} value={i}>{i}</option>)}
                  </select>
                </label>
                {error && <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-sm text-[#EF4444]">{error}</div>}
                <button className="btn btn-blue w-full py-2.5" disabled={busy}>{busy ? "Submitting..." : "Join Waitlist"}</button>
                <p className="text-[11px] text-slate-500 flex items-center gap-1.5"><Lock size={12} /> Stored in Firestore. Admin-only read access.</p>
              </form>
            )}
          </div>
        </section>

        <section id="guardrails" className="border-y border-[#232A38] bg-[#0F141C]/40">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-8">
            <div className="max-w-2xl">
              <div className="text-sm font-medium text-[#3B82F6]">Risk Guardrails</div>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">Protection built into every trade</h2>
              <p className="mt-3 text-slate-400">Quant50 enforces capital rules at the engine level — not just in the UI.</p>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {guardrails.map((g) => {
                const Icon = g.icon;
                return (
                  <div key={g.title} className="card group p-6 transition hover:border-[#334155]">
                    <div className="mb-4 inline-flex rounded-xl p-3" style={{ background: `${g.color}1A`, color: g.color }}><Icon size={20} /></div>
                    <h3 className="text-lg font-semibold">{g.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-400">{g.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 md:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <div className="text-sm font-medium text-[#3B82F6]">How It Works</div>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">Simple control, disciplined execution</h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={s.title} className="relative card p-6">
                  <div className="text-xs mono text-slate-500">0{i + 1}</div>
                  <div className="mt-3 inline-flex rounded-xl bg-[#3B82F6]/10 p-3 text-[#3B82F6]"><Icon size={20} /></div>
                  <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 md:px-8">
          <div className="card overflow-hidden p-8 md:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6 bg-gradient-to-r from-[#151A23] to-[#101826]">
            <div>
              <h2 className="text-2xl font-semibold">Follow the Quant50 Testnet Audit</h2>
              <p className="mt-2 text-slate-400 max-w-xl">We're validating execution, risk controls, and reporting before opening wider access.</p>
            </div>
            <a href="#waitlist" className="btn btn-blue inline-flex items-center gap-2 px-5 py-2.5 shrink-0">Get Updates <ArrowRight size={16} /></a>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#232A38] px-4 py-8 text-sm text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2"><img src="/quant50-logo.png" alt="Quant50" className="h-6 w-auto object-contain opacity-80" /><span>© {new Date().getFullYear()} Quant50</span></div>
          <div className="flex gap-4"><a href="#guardrails" className="hover:text-slate-300">Guardrails</a><a href="#waitlist" className="hover:text-slate-300">Waitlist</a><Link to="/login" className="hover:text-slate-300">Admin Login</Link></div>
        </div>
      </footer>
    </div>
  );
}
