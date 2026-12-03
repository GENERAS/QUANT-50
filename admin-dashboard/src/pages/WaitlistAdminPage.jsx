import React, { useEffect, useMemo, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { Card } from "../components/ui.jsx";

function fmtDate(ts) {
  if (!ts) return "-";
  const ms = typeof ts.toDate === "function" ? ts.toDate().getTime()
    : typeof ts.seconds === "number" ? ts.seconds * 1000
    : new Date(ts).getTime();
  return Number.isFinite(ms) ? new Date(ms).toLocaleString() : "-";
}

function csvEscape(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function WaitlistAdminPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [interest, setInterest] = useState("ALL");

  useEffect(() => {
    const q = query(collection(db, "waitlist"), orderBy("createdAt", "desc"), limit(500));
    return onSnapshot(q, (snap) => setRows(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), () => setRows([]));
  }, []);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (interest !== "ALL" && r.interestType !== interest) return false;
      if (!s) return true;
      return [r.name, r.email, r.contactHandle, r.interestType].some((v) => String(v || "").toLowerCase().includes(s));
    });
  }, [rows, search, interest]);

  function exportCsv() {
    const header = ["name", "email", "contactHandle", "interestType", "createdAt"];
    const lines = [header.join(",")];
    for (const r of filtered) {
      lines.push([r.name, r.email, r.contactHandle, r.interestType, fmtDate(r.createdAt)].map(csvEscape).join(","));
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "quant50-waitlist.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <Card title="Waitlist Leads" right={<button className="btn" onClick={exportCsv}>Export CSV</button>}>
        <div className="mb-4 grid gap-3 md:grid-cols-3">
          <div className="rounded border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-500">Total Registered</div>
            <div className="mt-1 text-2xl font-semibold mono">{rows.length}</div>
          </div>
          <label className="text-xs text-slate-500">Search
            <input className="input mt-1" value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="name, email, contact..." />
          </label>
          <label className="text-xs text-slate-500">Interest Type
            <select className="input mt-1" value={interest} onChange={(e)=>setInterest(e.target.value)}>
              <option value="ALL">ALL</option>
              <option value="Follow Challenge Results">Follow Challenge Results</option>
              <option value="Potential Investor / Backer">Potential Investor / Backer</option>
              <option value="Partner">Partner</option>
            </select>
          </label>
        </div>

        <div className="overflow-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Contact</th>
                <th className="py-2 pr-3">Interest</th>
                <th className="py-2 pr-3">Created</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-slate-200 align-top">
                  <td className="py-2 pr-3">{r.name || "-"}</td>
                  <td className="py-2 pr-3 mono text-xs">{r.email || "-"}</td>
                  <td className="py-2 pr-3 text-slate-600">{r.contactHandle || "-"}</td>
                  <td className="py-2 pr-3"><span className="pill text-slate-600">{r.interestType || "-"}</span></td>
                  <td className="py-2 pr-3 text-xs text-slate-500 mono">{fmtDate(r.createdAt)}</td>
                </tr>
              ))}
              {!filtered.length && (
                <tr><td className="py-6 text-slate-500" colSpan={5}>No waitlist leads found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

