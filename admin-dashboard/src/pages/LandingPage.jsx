import React, { useState } from "react";
import { Link } from "react-router-dom";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { Shield, Target, Layers } from "lucide-react";

const INTERESTS = ["Follow Challenge Results", "Potential Investor / Backer", "Partner"];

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
      setError(err?.message || "Could not join waitlist.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-6 md:px-8">
        <header className="flex items-center justify-between gap-4 border-b border-[#232A38] pb-5">
          <div className="flex items-center gap-3">
            <img src="/quant50-logo.png" alt="Quant50" className="h-11 w-11 rounded object-cover ring-1 ring-[#232A38]" />
            <div>
              <div className="text-xl font-semibold tracking-tight">Quant<span className="text-[#3B82F6]">50</span></div>
              <div className="text-xs text-slate-500">Obsidian Terminal • Binance USDⓈ-M Futures</div>
            </div>
          </div>
          <Link to="/login" className="btn btn-blue">Admin Login</Link>
        </header>

        <section className="grid gap-8 py-12 md:grid-cols-2 md:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-1 text-xs text-[#F59E0B]">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Current Phase: Testnet Audit
            </div>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight md:text-5xl">
              Quant<span className="text-[#3B82F6]">50</span>
              <span className="block text-slate-300 text-2xl md:text-3xl mt-2">Disciplined $50 Futures Automation</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-400">
              A risk-first Binance USDⓈ-M trading engine with hard capital guardrails, exchange-side SL/TP, and a real-time admin command center. Built for auditability before scale.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs">
              <span className="pill text-slate-300">TESTNET FIRST</span>
              <span className="pill text-[#10B981]">Fee-Adjusted Risk</span>
              <span className="pill text-[#3B82F6]">BTC/SOL Whitelist</span>
            </div>
          </div>

          <div className="card p-5 md:p-6">
            <div className="text-lg font-semibold">Join the Waitlist</div>
            <p className="mt-1 text-sm text-slate-400">Get updates on the Testnet audit, challenge results, and partnership opportunities.</p>
            {done ? (
              <div className="mt-5 rounded border border-[#10B981]/40 bg-[#10B981]/10 p-4 text-sm text-[#10B981]">
                You're on the Quant50 waitlist. We'll reach out with audit/challenge updates.
              </div>
            ) : (
              <form onSubmit={onSubmit} className="mt-5 space-y-3">
                <label className="block text-xs text-slate-400">Name
                  <input className="input mt-1" value={form.name} onChange={(e)=>setForm(f=>({...f,name:e.target.value}))} maxLength={120} required />
                </label>
                <label className="block text-xs text-slate-400">Email
                  <input className="input mt-1" type="email" value={form.email} onChange={(e)=>setForm(f=>({...f,email:e.target.value}))} maxLength={120} required />
                </label>
                <label className="block text-xs text-slate-400">Contact Handle (Telegram/X/WhatsApp, optional)
                  <input className="input mt-1" value={form.contactHandle} onChange={(e)=>setForm(f=>({...f,contactHandle:e.target.value}))} maxLength={120} placeholder="@handle or +250..." />
                </label>
                <label className="block text-xs text-slate-400">Interest
                  <select className="input mt-1" value={form.interestType} onChange={(e)=>setForm(f=>({...f,interestType:e.target.value}))}>
                    {INTERESTS.map((i) => <option key={i} value={i}>{i}</option>)}
                  </select>
                </label>
                {error && <div className="text-sm text-[#EF4444]">{error}</div>}
                <button className="btn btn-blue w-full" disabled={busy}>{busy ? "Submitting..." : "Join Waitlist"}</button>
                <div className="text-[11px] text-slate-500">Stored securely in Firestore. Admin-only read access.</div>
              </form>
            )}
          </div>
        </section>

        <section className="pb-12">
          <div className="mb-4 text-sm font-semibold text-slate-300">Risk Guardrails</div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="card p-5">
              <div className="mb-3 inline-flex rounded-lg bg-[#3B82F6]/10 p-2 text-[#3B82F6]"><Layers size={18} /></div>
              <div className="font-semibold">5-Bullet Isolation</div>
              <p className="mt-2 text-sm text-slate-400">$10 margin × 20x = $200 notional per bullet on a $50 account, with isolated margin so one trade can't drain the reserve.</p>
            </div>
            <div className="card p-5">
              <div className="mb-3 inline-flex rounded-lg bg-[#10B981]/10 p-2 text-[#10B981]"><Target size={18} /></div>
              <div className="font-semibold">Fee-Adjusted SL / TP</div>
              <p className="mt-2 text-sm text-slate-400">Hard -$2.00 net max loss and +$4.00 net target, with SL/TP trigger prices adjusted for taker fees and placed exchange-side.</p>
            </div>
            <div className="card p-5">
              <div className="mb-3 inline-flex rounded-lg bg-[#F59E0B]/10 p-2 text-[#F59E0B]"><Shield size={18} /></div>
              <div className="font-semibold">BTC/SOL Whitelist</div>
              <p className="mt-2 text-sm text-slate-400">Strategy routing constrained to liquid pairs with known min-notional behavior, reducing slippage and execution surprises.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
