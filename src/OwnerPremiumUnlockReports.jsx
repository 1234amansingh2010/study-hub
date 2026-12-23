import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";

export default function OwnerPremiumUnlockReports({ onBack }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("All");

  async function load() {
    setLoading(true); setError("");
    const { data, error: rpcError } = await supabase.rpc("owner_premium_unlock_report");
    if (rpcError) setError(rpcError.message || "Report load नहीं हो सकी।");
    else setRows(data || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => rows.filter(row => {
    const haystack = [row.student_name, row.student_email, row.board, row.class_name, row.course, row.material_title, row.subject, row.chapter, row.material_type].join(" ").toLowerCase();
    return haystack.includes(search.toLowerCase()) && (source === "All" || row.unlock_type === source);
  }), [rows, search, source]);

  const coinCount = filtered.filter(row => row.unlock_type === "Coins").length;
  const grantCount = filtered.filter(row => row.unlock_type === "Owner Access").length;

  return <section className="student-management-page">
    <div className="student-page-header">
      <button type="button" className="student-back-btn" onClick={onBack}>← Back to Owner Panel</button>
      <div className="student-page-heading"><span>✦ OWNER EXCLUSIVE</span><h1>Premium <strong>Unlock Reports</strong></h1><p>किस Student ने कौन-सा Premium Material अनलॉक किया—पूरी जानकारी।</p></div>
      <button type="button" className="student-refresh-btn" onClick={load} disabled={loading}>{loading ? "Loading..." : "↻ Refresh Reports"}</button>
    </div>
    <div className="student-stats-grid">
      <div className="student-stat-card"><span>Total Unlock Records</span><strong>{filtered.length}</strong><small>Current filtered results</small></div>
      <div className="student-stat-card"><span>Coin Unlocks</span><strong>{coinCount}</strong><small>Coins used by students</small></div>
      <div className="student-stat-card"><span>Owner Access</span><strong>{grantCount}</strong><small>Access granted by Owner</small></div>
    </div>
    <div className="student-filter-panel">
      <h3>Search Unlock History</h3>
      <input className="auth-input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Student, email, material, subject खोजें..." />
      <select className="auth-input" value={source} onChange={e => setSource(e.target.value)}>
        <option value="All">All Unlock Types</option><option value="Coins">Unlocked with Coins</option><option value="Owner Access">Owner Granted Access</option>
      </select>
    </div>
    {error && <p className="status-message auth-status-message">{error}</p>}
    {loading ? <p>Unlock details लोड हो रही हैं...</p> : filtered.length === 0 ? <p className="sh-coin-empty">अभी कोई Premium Unlock Record नहीं मिला।</p> : <div className="category-card" style={{overflowX:"auto"}}>
      <table style={{width:"100%",minWidth:760,borderCollapse:"collapse",textAlign:"left"}}>
        <thead><tr>{["Student","Class / Course","Premium Material","Unlock Type","Coins","Date"].map(label=><th key={label} style={{padding:12,borderBottom:"1px solid #777"}}>{label}</th>)}</tr></thead>
        <tbody>{filtered.map(row=><tr key={row.record_id} style={{borderBottom:"1px solid #777"}}>
          <td style={{padding:12}}><b>{row.student_name || "Student"}</b><br/><small>{row.student_email || "Email unavailable"}</small><br/><small>{row.board || ""}</small></td>
          <td style={{padding:12}}>{row.class_name || "—"}<br/><small>{row.course || ""}</small></td>
          <td style={{padding:12}}><b>{row.material_title || "Premium Material"}</b><br/><small>{[row.subject,row.chapter,row.material_type].filter(Boolean).join(" · ")}</small></td>
          <td style={{padding:12}}>{row.unlock_type === "Coins" ? "🪙 Coin Unlock" : "👑 Owner Access"}</td>
          <td style={{padding:12}}>{row.coin_amount ? row.coin_amount+" 🪙" : "—"}</td>
          <td style={{padding:12}}>{row.unlocked_at ? new Date(row.unlocked_at).toLocaleString() : "—"}</td>
        </tr>)}</tbody>
      </table>
    </div>}
  </section>;
}
