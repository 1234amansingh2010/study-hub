import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";

const themeFor = (category = "") => {
  const key = String(category).toLowerCase();
  if (/test|exam|quiz/.test(key)) return ["🎯", "Test & Exam", "#312e81", "#6366f1"];
  if (/material|note|study|course/.test(key)) return ["📚", "Study Update", "#064e3b", "#059669"];
  if (/alert|urgent|important/.test(key)) return ["🚨", "Important Alert", "#7f1d1d", "#dc2626"];
  if (/event|festival/.test(key)) return ["🎉", "Event", "#701a75", "#c026d3"];
  return ["🔔", "General Notice", "#172554", "#2563eb"];
};

export default function StudentNotificationsPage({ profile, language = "hi" }) {
  const hi = language === "hi";
  const [items, setItems] = useState([]);
  const [reads, setReads] = useState(new Set());
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!profile?.id || profile.role !== "student") return;
    setBusy(true); setError("");
    try {
      const [{data: notices, error: ne}, {data: readRows, error: re}] = await Promise.all([
        supabase.from("notifications").select("id,title_hi,title_en,body_hi,body_en,category,action_url,dedupe_key,sent_at,created_at,target_type,target_board,target_class,target_course").eq("status","sent").order("sent_at",{ascending:false}).limit(1000),
        supabase.from("notification_reads").select("notification_id").eq("student_id",profile.id)
      ]);
      if (ne) throw ne; if (re) throw re;
      const normalize = v => String(v || "").toLowerCase().replace(" preparation","").replace(/[^a-z0-9]+/g," ").trim();
      const matched = (notices || []).filter(n => n.target_type === "all" ||
        (n.target_type === "board" && profile.board === n.target_board) ||
        (n.target_type === "class" && profile.class_name === n.target_class) ||
        (n.target_type === "board_class" && profile.board === n.target_board && profile.class_name === n.target_class) ||
        (n.target_type === "course" && normalize(profile.course) === normalize(n.target_course)));
      setItems(matched); setReads(new Set((readRows || []).map(x => x.notification_id)));
    } catch (e) { setError(e.message || "सूचनाएँ लोड नहीं हो पाईं।"); }
    finally { setBusy(false); }
  }, [profile]);
  useEffect(() => { load(); const timer = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, 20000); return () => window.clearInterval(timer); }, [load]);
  const unread = items.filter(n => !reads.has(n.id)).length;
  const visible = useMemo(() => items.filter(n => {
    const title = (hi ? n.title_hi : n.title_en) || n.title_en || n.title_hi || "";
    const body = (hi ? n.body_hi : n.body_en) || n.body_en || n.body_hi || "";
    const matches = (title + " " + body).toLowerCase().includes(search.toLowerCase());
    return matches && (filter === "all" || (filter === "unread" ? !reads.has(n.id) : reads.has(n.id)));
  }), [items, reads, search, filter, hi]);
  async function markRead(id) {
    if (reads.has(id)) return;
    const {error:e} = await supabase.from("notification_reads").upsert({notification_id:id,student_id:profile.id,read_at:new Date().toISOString()},{onConflict:"notification_id,student_id"});
    if (e) { setError(e.message); return; }
    setReads(old => new Set([...old,id]));
  }
  async function markAllRead() {
    const rows = items.filter(n => !reads.has(n.id)).map(n => ({notification_id:n.id,student_id:profile.id,read_at:new Date().toISOString()}));
    if (!rows.length) return;
    const {error:e} = await supabase.from("notification_reads").upsert(rows,{onConflict:"notification_id,student_id"});
    if (e) { setError(e.message); return; }
    setReads(new Set(items.map(n => n.id)));
  }
  async function openNotice(n) {
    await markRead(n.id);
    await supabase.from("notification_events").insert({notification_id:n.id,student_id:profile.id,event_type:"clicked"});
    const target = n.action_url || (String(n.category).toLowerCase() === "material" && String(n.dedupe_key || "").startsWith("material:") ? `/?study_material_id=${encodeURIComponent(String(n.dedupe_key).slice(9))}` : "");
    if (target) window.location.assign(target);
  }
  return <main className="sh-notifications-page">
    <style>{`
      .sh-notifications-page{min-height:100vh;padding:clamp(14px,3vw,34px);background:radial-gradient(circle at 12% 0%,#27345a 0,transparent 35%),linear-gradient(145deg,#080d1b,#111a31 55%,#17112a);color:#f8fafc}
      .shnp-wrap{width:min(100%,900px);margin:auto}.shnp-top{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap}
      .shnp-back,.shnp-action,.shnp-filter{border:1px solid #d6a63c88;border-radius:11px;background:#ffffff10;color:#fff;padding:10px 13px;font-weight:800;cursor:pointer}
      .shnp-hero{margin:22px 0;padding:22px;border:1px solid #d6a63c88;border-radius:20px;background:linear-gradient(120deg,#182b4b,#292044);box-shadow:0 14px 35px #0005}
      .shnp-hero h1{margin:0 0 8px;color:#ffe09a;font-size:clamp(24px,5vw,34px)}.shnp-hero p{margin:0;color:#cbd5e1}
      .shnp-stats{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}.shnp-stat{padding:9px 13px;border:1px solid #ffffff30;border-radius:12px;background:#ffffff0d;font-weight:800}
      .shnp-tools{display:flex;gap:9px;flex-wrap:wrap;margin:16px 0}.shnp-search{flex:1;min-width:180px;padding:13px 15px;border:1px solid #d6a63c88;border-radius:12px;background:#ffffff10;color:#fff;font-size:14px}
      .shnp-filters{display:flex;gap:7px;flex-wrap:wrap}.shnp-filter.active{background:#d6a63c;color:#171717;border-color:#f5d477}
      .shnp-list{display:grid;gap:6px}.shnp-card{padding:7px 9px;border:1px solid #ffffff25;border-left:3px solid #d6a63c;border-radius:9px;background:linear-gradient(125deg,#18243b,#1b1b31);box-shadow:0 8px 22px #0003}
      .shnp-card.unread{border-color:#d6a63c99;background:linear-gradient(125deg,#1d3049,#28203b)}.shnp-cardhead{display:flex;justify-content:space-between;gap:10px;align-items:center}
      .shnp-kind{font-size:9px;font-weight:850;letter-spacing:.3px;color:#f8dfa0}.shnp-dot{font-size:10px;color:#fbbf24;font-weight:900}
      .shnp-card h2{font-size:14px;line-height:1.25;margin:4px 0 2px;color:#fff}.shnp-card p{font-size:12px;line-height:1.35;color:#e2e8f0;white-space:pre-wrap;margin:0 0 4px}
      .shnp-meta{font-size:11px;color:#aebbd0}.shnp-cardactions{display:flex;gap:5px;flex-wrap:wrap;margin-top:5px}.shnp-cardactions button{border:1px solid #d6a63c88;border-radius:7px;padding:4px 7px;font-size:10px;background:#d6a63c18;color:#ffe5a5;font-weight:800}
      .shnp-empty{text-align:center;padding:35px 15px;border:1px dashed #64748b;border-radius:16px;color:#cbd5e1}
      @media(max-width:480px){.shnp-hero{padding:17px}.shnp-card{padding:13px}.shnp-back,.shnp-action,.shnp-filter{padding:9px 10px;font-size:12px}}
    `}</style>
    <div className="shnp-wrap">
      <div className="shnp-top"><button className="shnp-back" onClick={() => { window.location.assign("/"); }}>← {hi ? "स्टूडेंट पैनल" : "Student Panel"}</button><button className="shnp-action" onClick={load} disabled={busy}>{busy ? "↻ …" : "↻ " + (hi ? "रिफ्रेश" : "Refresh")}</button></div>
      <section className="shnp-hero"><h1>🔔 {hi ? "सूचना केंद्र" : "Notification Center"}</h1><p>{hi ? "आपके कोर्स, पढ़ाई और Study Hub से जुड़े सभी अपडेट एक ही जगह।" : "All your course, study and Study Hub updates in one place."}</p><div className="shnp-stats"><span className="shnp-stat">📨 {items.length} {hi ? "कुल सूचनाएँ" : "Total"}</span><span className="shnp-stat">🔴 {unread} {hi ? "बिना पढ़ी" : "Unread"}</span><span className="shnp-stat">✓ {items.length-unread} {hi ? "पढ़ी गई" : "Read"}</span></div></section>
      <div className="shnp-tools"><input className="shnp-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={hi ? "सूचनाएँ खोजें..." : "Search notifications..."}/><button className="shnp-action" onClick={markAllRead} disabled={!unread}>✓ {hi ? "सभी पढ़ें" : "Read all"}</button></div>
      <div className="shnp-filters">{[["all",hi?"सभी":"All"],["unread",hi?"नई":"Unread"],["read",hi?"पढ़ी गई":"Read"]].map(([v,l])=><button key={v} className={"shnp-filter"+(filter===v?" active":"")} onClick={()=>setFilter(v)}>{l}</button>)}</div>
      {error && <p role="alert" style={{color:"#fecaca"}}>{error}</p>}
      <div className="shnp-list" style={{marginTop:14}}>{visible.map(n=>{const [ico,label,a,b]=themeFor(n.category);const title=(hi?n.title_hi:n.title_en)||n.title_en||n.title_hi||(hi?"नई सूचना":"New notification");const body=(hi?n.body_hi:n.body_en)||n.body_en||n.body_hi||"";const isUnread=!reads.has(n.id);return <article key={n.id} className={"shnp-card"+(isUnread?" unread":"")} style={{borderLeftColor:b}}><div className="shnp-cardhead"><span className="shnp-kind">{ico} {label}</span>{isUnread&&<span className="shnp-dot">● {hi?"नई":"UNREAD"}</span>}</div><h2>{title}</h2>{body&&<p>{body}</p>}<div className="shnp-meta">{n.sent_at?new Date(n.sent_at).toLocaleString(hi?"hi-IN":"en-IN"):""}</div><div className="shnp-cardactions">{isUnread&&<button onClick={()=>markRead(n.id)}>✓ {hi?"पढ़ लिया":"Mark read"}</button>}{(n.action_url || (String(n.category).toLowerCase() === "material" && String(n.dedupe_key || "").startsWith("material:")))&&<button onClick={()=>openNotice(n)}>{hi?"स्टडी मटेरियल खोलें →":"Open study material →"}</button>}</div></article>})}{!visible.length&&!busy&&<div className="shnp-empty">{hi?"इस फ़िल्टर में कोई सूचना नहीं मिली।":"No notifications found."}</div>}</div>
    </div>
  </main>;
}
