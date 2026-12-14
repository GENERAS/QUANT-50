import React, { useEffect, useState } from "react";
import { patchSettings } from "../lib/settings.js";
import { auth } from "../lib/firebase.js";
import { Card } from "../components/ui.jsx";

export default function SettingsPage({ settings }) {
  const rc = settings?.riskConfig || {};
  const [form, setForm] = useState(rc);
  const [envConfirm, setEnvConfirm] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [vaultMsg, setVaultMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setForm(settings?.riskConfig || {}); }, [settings]);

  const onRc = (k, v) => setForm((f)=>({ ...f, [k]: v }));
  async function saveRisk(e) {
    e.preventDefault();
    const safe = {
      marginUSD: 10,
      leverage: Math.max(1, Math.min(20, Number(form.leverage || 20))),
      maxLossUSD: 2,
      takeProfitUSD: 4,
      dailyLossLimitUSD: 6,
      cooldownMinutes: 30,
      subtractFeesFromSL: true,
      newsFilterEnabled: !!form.newsFilterEnabled,
    };
    await patchSettings({ riskConfig: safe });
  }

  async function switchEnv(next) {
    if (next === "MAINNET" && envConfirm !== "CONFIRM LIVE") return;
    await patchSettings({ environment: next });
    setEnvConfirm("");
  }

  async function saveKeys(e) {
    e.preventDefault();
    setBusy(true); setVaultMsg("");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("not_signed_in");
      const token = await user.getIdToken();
      const res = await fetch("http://localhost:4000/api/vault/save-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({ apiKey, apiSecret }),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.reason || data.error || `vault_error_${res.status}`);
      setVaultMsg("Keys encrypted and saved to /encrypted_vault/binance.");
      setApiKey(""); setApiSecret("");
    } catch (err) {
      const msg = err?.name === "AbortError" ? "timeout_contacting_local_engine" : (err?.message || "save_failed");
      setVaultMsg(`Error: ${msg}`);
    } finally { clearTimeout(timer); setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <Card title="Capital & Risk Guardrails">
        <form onSubmit={saveRisk} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {[["marginUSD","Margin USD"],["leverage","Leverage"],["maxLossUSD","Max Loss USD (>=2.00)"],["takeProfitUSD","Take Profit USD"],["dailyLossLimitUSD","Daily Kill-Switch USD"],["cooldownMinutes","Cooldown Minutes"]].map(([k,label])=> (
            <label key={k} className="text-xs text-slate-500">{label}
              <input className="input mt-1 mono" type="number" step="0.01" value={form[k] ?? ""} onChange={(e)=>onRc(k, Number(e.target.value))} />
            </label>
          ))}
          <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={!!form.subtractFeesFromSL} onChange={(e)=>onRc("subtractFeesFromSL", e.target.checked)} /> Subtract fees from SL</label>
          <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={!!form.newsFilterEnabled} onChange={(e)=>onRc("newsFilterEnabled", e.target.checked)} /> News filter enabled</label>
          <div className="md:col-span-2 xl:col-span-4 flex flex-wrap gap-2 justify-end">
            <button type="button" className="btn btn-amber border-[#F59E0B]/40 text-[#F59E0B] bg-[#F59E0B]/10" onClick={()=>patchSettings({ commands: { resetDailyKillSwitch: true } })}>Manual Kill-Switch Reset</button>
            <button className="btn btn-blue" type="submit">Save Risk Guardrails</button>
          </div>
        </form>
      </Card>

      <Card title="Environment Switcher">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div>
            <div className="text-sm text-slate-500 mb-2">Current: <span className={`mono ${settings?.environment==="MAINNET"?"text-[#EF4444]":settings?.environment==="DEMO"?"text-[#10B981]":"text-[#F59E0B]"}`}>{settings?.environment}</span></div>
            <div className="flex gap-2">
              <button className="btn" onClick={()=>switchEnv("TESTNET")}>Set TESTNET</button>
              <button className="btn" onClick={()=>switchEnv("DEMO")}>Set DEMO</button>
              <button className="btn btn-red" onClick={()=>switchEnv("MAINNET")}>Set MAINNET</button>
            </div>
          </div>
          <label className="text-xs text-slate-500">Type CONFIRM LIVE to enable MAINNET
            <input className="input mt-1 mono" value={envConfirm} onChange={(e)=>setEnvConfirm(e.target.value)} placeholder="CONFIRM LIVE" />
          </label>
        </div>
      </Card>

      <Card title="Write-Only API Key Vault">
        <form onSubmit={saveKeys} className="grid gap-3 md:grid-cols-2">
          <label className="text-xs text-slate-500">Binance API Key
            <input className="input mt-1 mono" type="password" value={apiKey} onChange={(e)=>setApiKey(e.target.value)} autoComplete="off" />
          </label>
          <label className="text-xs text-slate-500">Binance Secret Key
            <input className="input mt-1 mono" type="password" value={apiSecret} onChange={(e)=>setApiSecret(e.target.value)} autoComplete="off" />
          </label>
          <div className="md:col-span-2 flex flex-wrap gap-2 justify-end">
            <button type="button" className="btn" onClick={async ()=>{ await patchSettings({ commands: { testConnection: true } }); setVaultMsg("testConnection command sent. Waiting for engine result..."); }}>Test Connection</button>
            <button className="btn btn-blue" disabled={busy} type="submit">{busy?"Saving...":"Encrypt & Save Keys"}</button>
          </div>
          {vaultMsg && <div className="md:col-span-2 text-sm text-slate-600">{vaultMsg}</div>}
          {settings?.lastConnectionTest && (
            <div className="md:col-span-2 rounded border border-slate-200 bg-slate-50 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`pill ${settings.lastConnectionTest.status === "CONNECTED" ? "text-[#10B981]" : "text-[#EF4444]"}`}>{settings.lastConnectionTest.status}</span>
                <span className="pill text-slate-600">Ping <span className="mono tabular-nums">{settings.lastConnectionTest.pingMs ?? "-"}ms</span></span>
                <span className="pill text-slate-600">Balance <span className="mono tabular-nums">{settings.lastConnectionTest.balanceUSDT == null ? "-" : `$${Number(settings.lastConnectionTest.balanceUSDT).toFixed(2)}`} USDT</span></span>
                <span className="pill text-slate-500">{settings.lastConnectionTest.environment}</span>
              </div>
              <div className="mt-1 text-xs text-slate-500 mono">{settings.lastConnectionTest.testedAt}</div>
              {settings.lastConnectionTest.error && <div className="mt-1 text-xs text-[#EF4444]">{settings.lastConnectionTest.error}</div>}
            </div>
          )}
          <div className="md:col-span-2 text-xs text-slate-500">Keys are sent to `POST http://localhost:4000/api/vault/save-keys` with Firebase ID token; never stored in Firestore plaintext or localStorage.</div>
        </form>
      </Card>
    </div>
  );
}


