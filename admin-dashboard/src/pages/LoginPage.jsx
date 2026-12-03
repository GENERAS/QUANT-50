import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.jsx";

export default function LoginPage() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/dashboard" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try { await login(email, password); nav("/dashboard"); }
    catch (err) { setError(err?.message || "Login failed"); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <form onSubmit={onSubmit} className="card w-full max-w-md p-6">
        <div className="mb-6">
          <div className="flex items-center gap-3">
            <img src="/quant50-logo-dark.png" alt="Quant50" className="h-10 w-auto max-w-[180px] object-contain" />
            <div className="text-sm text-slate-500">Single-admin command center</div>
          </div>
        </div>
        <label className="mb-3 block text-sm text-slate-600">Email
          <input className="input mt-1" type="email" value={email} onChange={(e)=>setEmail(e.target.value)} required />
        </label>
        <label className="mb-4 block text-sm text-slate-600">Password
          <input className="input mt-1" type="password" value={password} onChange={(e)=>setPassword(e.target.value)} required />
        </label>
        {error && <div className="mb-3 text-sm text-[#EF4444]">{error}</div>}
        <button className="btn btn-blue w-full" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
      </form>
    </div>
  );
}

