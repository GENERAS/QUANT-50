import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./hooks/useAuth.jsx";
import useBotSettings from "./hooks/useBotSettings.js";
import useLiveTrades from "./hooks/useLiveTrades.js";
import AppShell from "./components/layout/AppShell.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import StrategiesPage from "./pages/StrategiesPage.jsx";
import AiInsightsPage from "./pages/AiInsightsPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import LogsPage from "./pages/LogsPage.jsx";
import WaitlistAdminPage from "./pages/WaitlistAdminPage.jsx";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-[#0B0E14] p-6 text-slate-300">Loading auth...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function ShellPage({ settings, settingsError, children }) {
  if (settingsError) {
    return <AppShell settings={settings}><div className="card p-5 text-[#EF4444]"><div className="font-semibold mb-2">Firestore/Settings Error</div><pre className="whitespace-pre-wrap text-xs text-slate-300">{String(settingsError?.message || settingsError)}</pre><div className="mt-3 text-xs text-slate-400">Verify Firebase config, deploy firestore rules, and grant admin claim to your user.</div></div></AppShell>;
  }
  if (!settings) return <div className="min-h-screen bg-[#0B0E14] p-6 text-slate-300">Loading settings...</div>;
  return <AppShell settings={settings}>{children}</AppShell>;
}

export default function App() {
  const { user, loading: authLoading } = useAuth();
  const { settings, loading: settingsLoading, error: settingsError } = useBotSettings(user);
  const live = useLiveTrades(user);
  const shellLoading = authLoading || (user && settingsLoading);

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<Protected>{shellLoading ? <div className="min-h-screen bg-[#0B0E14] p-6 text-slate-300">Loading...</div> : <ShellPage settings={settings} settingsError={settingsError}><DashboardPage settings={settings} live={live} /></ShellPage>}</Protected>} />
      <Route path="/strategies" element={<Protected>{shellLoading ? <div className="min-h-screen bg-[#0B0E14] p-6 text-slate-300">Loading...</div> : <ShellPage settings={settings} settingsError={settingsError}><StrategiesPage settings={settings} live={live} /></ShellPage>}</Protected>} />
      <Route path="/ai-insights" element={<Protected>{shellLoading ? <div className="min-h-screen bg-[#0B0E14] p-6 text-slate-300">Loading...</div> : <ShellPage settings={settings} settingsError={settingsError}><AiInsightsPage settings={settings} live={live} /></ShellPage>}</Protected>} />
      <Route path="/waitlist-admin" element={<Protected>{shellLoading ? <div className="min-h-screen bg-[#0B0E14] p-6 text-slate-300">Loading...</div> : <ShellPage settings={settings} settingsError={settingsError}><WaitlistAdminPage /></ShellPage>}</Protected>} />
      <Route path="/settings" element={<Protected>{shellLoading ? <div className="min-h-screen bg-[#0B0E14] p-6 text-slate-300">Loading...</div> : <ShellPage settings={settings} settingsError={settingsError}><SettingsPage settings={settings} /></ShellPage>}</Protected>} />
      <Route path="/logs" element={<Protected>{shellLoading ? <div className="min-h-screen bg-[#0B0E14] p-6 text-slate-300">Loading...</div> : <ShellPage settings={settings} settingsError={settingsError}><LogsPage settings={settings} live={live} /></ShellPage>}</Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
