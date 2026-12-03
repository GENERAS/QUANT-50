import React, { useState } from "react";
import { Link } from "react-router-dom";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { Shield, Target, Layers, Activity, Lock, ArrowRight, CheckCircle2, Bot, BarChart3 } from "lucide-react";

const INTERESTS = ["Follow Challenge Results", "Potential Investor / Backer", "Partner"];

const guardrails = [
  { icon: Layers, title: "5-Bullet Isolation", desc: "$10 margin × 20x = $200 notional per bullet on a $50 account. Isolated margin keeps one trade from draining the reserve." },
  { icon: Target, title: "Fee-Adjusted SL / TP", desc: "Hard -$2.00 net max loss and +$4.00 net target. SL/TP triggers are fee-adjusted and placed exchange-side for survival." },
  { icon: Shield, title: "BTC/SOL Whitelist", desc: "Strategy routing constrained to liquid pairs with known min-notional behavior, reducing slippage and execution surprises." },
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

  const inputCls = "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <img src="/quant50-logo.png" alt="Quant50" className="h-9 w-auto max-w-[170px] object-contain" />
            <span className="hidden rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-medium text-green-700 md:inline">Binance USDⓈ-M</span>
          </div>
          <div className="flex items-center gap-3">
            <a href="#waitlist" className="hidden text-sm font-medium text-slate-600 hover:text-slate-900 sm:block">Waitlist</a>
            <Link to="/login" className="rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 transition">Admin Login</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-[1.1fr_.9fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" /> Current Phase: Testnet Audit
            </div>
            <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight text-slate-900 md:text-6xl">
              Automated futures trading, <span className="text-green-600">built around risk.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600">
              Quant50 is a disciplined Binance USDⓈ-M engine for a $50 account. Every trade gets fee-adjusted SL/TP, exchange-side protection, and hard daily guardrails before scale.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#waitlist" className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700 transition">Join Waitlist <ArrowRight size={16} /></a>
              <a href="#guardrails" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition">View Guardrails</a>
            </div>
            <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
              {[["$50", "Starting capital"], ["-$2.00", "Max net loss"], ["+$4.00", "Net target"]].map(([v, l]) => (
                <div key={l} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="text-lg font-bold text-slate-900 tabular-nums">{v}</div>
                  <div className="text-[11px] text-slate-500">{l}</div>
                </div>
              ))}
            </div>
          </div>

          <div id="waitlist" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 md:p-7">
            <div className="text-sm font-semibold text-green-600">Early Access</div>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">Join the Quant50 waitlist</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Follow the Testnet audit, challenge results, or explore investor/partner access.</p>
            {done ? (
              <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-5">
                <div className="flex items-center gap-2 font-semibold text-green-700"><CheckCircle2 size={18} /> You're on the waitlist</div>
                <p className="mt-2 text-sm text-slate-600">We'll reach out with audit updates and challenge results.</p>
                <button className="mt-4 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50" onClick={() => setDone(false)}>Add another response</button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="mt-6 space-y-4">
                <label className="block text-xs font-medium text-slate-600">Name
                  <input className={inputCls} value={form.name} onChange={(e)=>setForm(f=>({...f,name:e.target.value}))} maxLength={120} required placeholder="Your name" />
                </label>
                <label className="block text-xs font-medium text-slate-600">Email
                  <input className={inputCls} type="email" value={form.email} onChange={(e)=>setForm(f=>({...f,email:e.target.value}))} maxLength={120} required placeholder="you@example.com" />
                </label>
                <label className="block text-xs font-medium text-slate-600">Contact Handle <span className="text-slate-400">(optional)</span>
                  <input className={inputCls} value={form.contactHandle} onChange={(e)=>setForm(f=>({...f,contactHandle:e.target.value}))} maxLength={120} placeholder="@telegram / X / +250..." />
                </label>
                <label className="block text-xs font-medium text-slate-600">Interest
                  <select className={inputCls} value={form.interestType} onChange={(e)=>setForm(f=>({...f,interestType:e.target.value}))}>
                    {INTERESTS.map((i) => <option key={i} value={i}>{i}</option>)}
                  </select>
                </label>
                {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>}
                <button className="w-full rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-700 transition disabled:opacity-60" disabled={busy}>{busy ? "Submitting..." : "Join Waitlist"}</button>
                <p className="flex items-center gap-1.5 text-[11px] text-slate-500"><Lock size={12} /> Stored in Firestore. Admin-only read access.</p>
              </form>
            )}
          </div>
        </section>

        <section id="guardrails" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-8">
            <div className="max-w-2xl">
              <div className="text-sm font-semibold text-green-600">Risk Guardrails</div>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Protection built into every trade</h2>
              <p className="mt-3 text-slate-600">Quant50 enforces capital rules at the engine level — not just in the UI.</p>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {guardrails.map((g) => {
                const Icon = g.icon;
                return (
                  <div key={g.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6 hover:border-green-200 hover:bg-green-50/30 transition">
                    <div className="mb-4 inline-flex rounded-xl bg-green-100 p-3 text-green-700"><Icon size={20} /></div>
                    <h3 className="text-lg font-semibold text-slate-900">{g.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{g.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 md:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-sm font-semibold text-green-600">How It Works</div>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Simple control, disciplined execution</h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={s.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="text-xs font-bold text-green-600 tabular-nums">0{i + 1}</div>
                  <div className="mt-3 inline-flex rounded-xl bg-green-100 p-3 text-green-700"><Icon size={20} /></div>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">{s.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 md:px-8">
          <div className="flex flex-col gap-6 rounded-3xl bg-slate-900 p-8 text-white md:flex-row md:items-center md:justify-between md:p-10">
            <div>
              <h2 className="text-2xl font-bold">Follow the Quant50 Testnet Audit</h2>
              <p className="mt-2 max-w-xl text-slate-300">We're validating execution, risk controls, and reporting before opening wider access.</p>
            </div>
            <a href="#waitlist" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-500 transition">Get Updates <ArrowRight size={16} /></a>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-8 text-sm text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2"><img src="/quant50-logo.png" alt="Quant50" className="h-6 w-auto object-contain opacity-80" /><span>© {new Date().getFullYear()} Quant50</span></div>
          <div className="flex gap-4"><a href="#guardrails" className="hover:text-slate-900">Guardrails</a><a href="#waitlist" className="hover:text-slate-900">Waitlist</a><Link to="/login" className="hover:text-slate-900">Admin Login</Link></div>
        </div>
      </footer>
    </div>
  );
}
