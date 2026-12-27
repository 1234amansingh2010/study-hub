import React, { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./lib/supabase";

const categoryTheme = (category = "") => {
  const key = String(category).toLowerCase();
  if (/test|exam|quiz/.test(key)) return { icon: "🎯", label: "Test & Exam", colors: ["#312e81", "#6366f1"], accent: "#a5b4fc" };
  if (/material|note|study|course/.test(key)) return { icon: "📚", label: "Study Update", colors: ["#064e3b", "#059669"], accent: "#6ee7b7" };
  if (/alert|urgent|important/.test(key)) return { icon: "🚨", label: "Important Alert", colors: ["#7f1d1d", "#dc2626"], accent: "#fca5a5" };
  if (/event|festival/.test(key)) return { icon: "🎉", label: "Event", colors: ["#701a75", "#c026d3"], accent: "#f0abfc" };
  return { icon: "🔔", label: "General Notice", colors: ["#172554", "#2563eb"], accent: "#93c5fd" };
};

export default function StudentNotificationCenter({ profile, language = "hi", onOpen }) {
  const [items, setItems] = useState([]);
  const [reads, setReads] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const previousIds = useRef(new Set());
  const [freshIds, setFreshIds] = useState(new Set());
  const [expanded, setExpanded] = useState(false);
  const hi = language === "hi";

  const load = useCallback(async (showLoader = true) => {
    if (!profile?.id || profile.role !== "student") return;
    if (showLoader) setBusy(true);
    setError("");
    try {
      const [{ data: notifications, error: nError }, { data: readRows, error: rError }] = await Promise.all([
        supabase.from("notifications")
          .select("id,title_hi,title_en,body_hi,body_en,category,action_url,dedupe_key,sent_at,created_at,target_type,target_board,target_class,target_course")
          .eq("status", "sent").order("sent_at", { ascending: false }).limit(1000),
        supabase.from("notification_reads").select("notification_id").eq("student_id", profile.id),
      ]);
      if (nError) throw nError;
      if (rError) throw rError;

      const matching = (notifications || []).filter((item) => {
        if (item.target_type === "all") return true;
        if (item.target_type === "board") return profile.board === item.target_board;
        if (item.target_type === "class") return profile.class_name === item.target_class;
        if (item.target_type === "board_class") return profile.board === item.target_board && profile.class_name === item.target_class;
        if (item.target_type === "course") {
          const normalizeCourse = value => String(value || "").toLowerCase().replace(" preparation", "").replace(/[^a-z0-9]+/g, " ").trim();
          return normalizeCourse(profile.course) === normalizeCourse(item.target_course);
        }
        return false;
      });

      const nextIds = new Set(matching.map(item => item.id));
      if (previousIds.current.size) {
        const arrived = matching.filter(item => !previousIds.current.has(item.id)).map(item => item.id);
        if (arrived.length) setFreshIds(old => new Set([...old, ...arrived]));
      }
      previousIds.current = nextIds;
      setItems(matching);
      setReads(new Set((readRows || []).map(x => x.notification_id)));
    } catch (e) {
      setError(e.message || "Notifications load nahi ho paye.");
    } finally {
      if (showLoader) setBusy(false);
    }
  }, [profile]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(false);
    }, 15000);
    const onFocus = () => load(false);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  // Android/browser Back should close the notification panel first.
  useEffect(() => {
    if (!expanded) return;
    window.history.pushState({ studyHubNotificationPanel: true }, "");
    const closeOnBack = () => setExpanded(false);
    window.addEventListener("popstate", closeOnBack);
    const previousOverflow = document.body.style.overflow;
    const previousTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    return () => {
      window.removeEventListener("popstate", closeOnBack);
      document.body.style.overflow = previousOverflow;
      document.body.style.touchAction = previousTouchAction;
    };
  }, [expanded]);

  const closeNotificationPanel = () => {
    setExpanded(false);
    if (window.history.state?.studyHubNotificationPanel) window.history.back();
  };

  async function markRead(id) {
    if (reads.has(id)) return;
    const { error: writeError } = await supabase.from("notification_reads").upsert(
      { notification_id: id, student_id: profile.id, read_at: new Date().toISOString() },
      { onConflict: "notification_id,student_id" }
    );
    if (writeError) { setError(writeError.message); return; }
    setReads(old => new Set([...old, id]));
    setFreshIds(old => { const next = new Set(old); next.delete(id); return next; });
  }

  async function markAllRead() {
    const unread = items.filter(x => !reads.has(x.id));
    if (!unread.length) return;
    const rows = unread.map(x => ({ notification_id: x.id, student_id: profile.id, read_at: new Date().toISOString() }));
    const { error: writeError } = await supabase.from("notification_reads").upsert(rows, { onConflict: "notification_id,student_id" });
    if (writeError) { setError(writeError.message); return; }
    setReads(new Set(items.map(x => x.id)));
    setFreshIds(new Set());
  }

  async function openNotification(item) {
    await markRead(item.id);
    await supabase.from("notification_events").insert({ notification_id: item.id, student_id: profile.id, event_type: "clicked" });
    const target = item.action_url || (String(item.category).toLowerCase() === "material" && String(item.dedupe_key || "").startsWith("material:") ? `/?study_material_id=${encodeURIComponent(String(item.dedupe_key).slice(9))}` : "");
    if (target) window.location.assign(target);
  }

  if (profile?.role !== "student") return null;
  const unread = items.filter(x => !reads.has(x.id)).length;

  return <div className="sh-notice-anchor">
    <style>{`
       .sh-notice-anchor{position:relative;right:auto;top:auto;bottom:auto;display:inline-flex;align-items:center;vertical-align:middle;z-index:5}
      .sh-notice-backdrop{position:fixed;inset:0;z-index:9998;background:#020617aa;backdrop-filter:blur(2px);border:0!important;padding:0!important;margin:0!important}
      .sh-notice-trigger{position:relative;width:40px;height:40px;border:1px solid #d6a63c!important;border-radius:50%!important;background:linear-gradient(135deg,#172554,#0f172a)!important;color:#fff!important;display:grid;place-items:center;font-size:19px;box-shadow:0 3px 12px #02061755;cursor:pointer}
      .sh-notice-trigger-badge{position:absolute;right:-3px;top:-4px;width:17px;height:17px;border-radius:50%;background:#dc2626;color:#fff;display:grid;place-items:center;font-size:12px;font-weight:1000;border:1px solid #fff;animation:shRedFlash .75s ease-in-out infinite alternate}
      .sh-notice-center{position:fixed!important;left:12px!important;right:12px!important;top:max(12px,env(safe-area-inset-top))!important;bottom:max(12px,env(safe-area-inset-bottom))!important;z-index:9999!important;width:auto!important;max-width:760px!important;margin:0 auto!important;padding:12px!important;border:1px solid #d6a63c!important;border-radius:18px!important;background:linear-gradient(145deg,#101a32 0%,#111827 55%,#172554 100%)!important;color:#f8fafc!important;box-shadow:0 18px 60px #020617cc;display:flex!important;flex-direction:column!important;overflow:hidden!important;overscroll-behavior:contain;min-height:0!important}
      .sh-notice-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:nowrap;margin-bottom:0}
      .sh-notice-title{display:flex;align-items:center;gap:10px;min-width:0}
       .sh-notice-bell{width:29px;height:29px;flex:0 0 29px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(135deg,#fbbf24,#f97316);font-size:17px;box-shadow:0 5px 18px #f59e0b55}
      .sh-notice-tools{display:flex;gap:5px;flex-wrap:nowrap}
      .sh-notice-tools button{border:1px solid #64748b!important;background:#ffffff12!important;color:#fff!important;border-radius:8px!important;padding:4px 6px!important;font-size:10px!important;font-weight:750;white-space:nowrap}.sh-notice-close{width:30px!important;height:30px!important;min-width:30px!important;padding:0!important;border:1px solid #fbbf24!important;border-radius:9px!important;background:#7f1d1d!important;color:#fff!important;font-size:19px!important;line-height:1!important;font-weight:900!important;display:grid!important;place-items:center!important;flex:0 0 30px!important}.sh-notice-readall{align-self:center;border:1px solid #d6a63c!important;background:#fbbf2420!important;color:#fde68a!important;border-radius:8px!important;padding:5px 9px!important;font-size:10px!important;font-weight:850!important}
      .sh-notice-count{display:inline-flex;align-items:center;gap:5px;border:1px solid #f59e0b88;background:#f59e0b20;color:#fde68a;border-radius:30px;padding:4px 9px;font-size:12px;font-weight:800}
      .sh-notice-list{display:grid;gap:5px;margin-top:7px;flex:1 1 auto;min-height:0;max-height:none;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:1px 4px 4px 1px}
      .sh-notice-item{position:relative;overflow:hidden;border-radius:9px;padding:6px 8px!important;color:#fff!important;box-shadow:0 7px 18px #02061755}
      .sh-notice-item:before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:var(--notice-accent)}
      .sh-notice-item-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .sh-notice-kind{display:inline-flex;align-items:center;gap:6px;font-size:9px;font-weight:800;letter-spacing:.2px;color:#fff;background:#ffffff18;border:1px solid #ffffff28;border-radius:20px;padding:2px 6px}
      .sh-notice-heading{color:#fff!important;font-size:13px!important;line-height:1.25!important;font-weight:850!important;margin:4px 0 2px!important;overflow-wrap:anywhere}
      .sh-notice-body{color:#f8fafc!important;font-size:12px!important;line-height:1.35!important;margin:0 0 4px!important;white-space:pre-wrap;overflow-wrap:anywhere}
      .sh-notice-meta{color:#dbeafe!important;font-size:11px!important;opacity:.9}
      .sh-notice-actions{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:5px}
      .sh-notice-action{border:1px solid #ffffff70!important;background:#ffffff20!important;color:#fff!important;border-radius:7px!important;padding:4px 7px!important;font-size:10px!important;font-weight:750}
      .sh-notice-check{width:24px;height:24px;display:grid;place-items:center;border-radius:50%;background:#dc2626;color:white;font-size:16px;font-weight:1000;box-shadow:0 0 0 0 #f87171;animation:shRedFlash .75s ease-in-out infinite alternate}
      .sh-notice-read{width:25px;height:25px;display:grid;place-items:center;border-radius:50%;background:#15803d;color:#fff;font-weight:900}
      @keyframes shRedFlash{from{transform:scale(.86);box-shadow:0 0 0 0 #f8717170,0 0 5px #f87171}to{transform:scale(1.12);box-shadow:0 0 0 7px #f8717100,0 0 18px #f87171}}
      @media(max-width:480px){.sh-notice-center{left:8px!important;right:8px!important;top:6vh!important;bottom:6vh!important;width:auto!important;max-width:none!important}.sh-notice-title{gap:6px}.sh-notice-title h3{font-size:14px!important}.sh-notice-tools button{padding:5px!important;font-size:9px!important}.sh-notice-close{width:28px!important;height:28px!important;min-width:28px!important;font-size:17px!important}.sh-notice-count{font-size:10px;padding:3px 6px}}
      @media(prefers-reduced-motion:reduce){.sh-notice-check{animation:none}}
    `}</style>
    <button type="button" className="sh-notice-trigger" onClick={() => onOpen?.()} aria-label={hi ? "सूचनाएँ खोलें" : "Open notifications"} aria-expanded={expanded}>
      🔔{unread > 0 && <span className="sh-notice-trigger-badge">{unread > 99 ? "99+" : unread}</span>}
    </button>
    {expanded && <button type="button" className="sh-notice-backdrop" aria-label={hi ? "सूचनाएँ बंद करें" : "Close notifications"} onClick={() => setExpanded(false)} />}
    {expanded && <section role="dialog" aria-modal="true" aria-label={hi ? "मेरी सूचनाएँ" : "My notifications"} className="category-card sh-notice-center">
    <div className="sh-notice-head">
      <div className="sh-notice-title">
        <div className="sh-notice-bell">🔔</div>
        <div>
          <h3 style={{ margin: 0, color: "#fff", fontSize: 18, fontWeight: 900 }}>{hi ? "मेरी सूचनाएँ" : "My Notifications"}</h3>
          <div style={{ marginTop: 4, display: "flex", gap: 7, alignItems: "center", flexWrap: "wrap" }}>
            <span className="sh-notice-count">{unread} {hi ? "नई सूचनाएँ" : "unread"}</span>
            <small style={{ color: "#cbd5e1" }}>{items.length} {hi ? "कुल" : "total"}</small>
          </div>
        </div>
      </div>
      <div className="sh-notice-tools">
        <button type="button" onClick={markAllRead} disabled={!unread} aria-label={hi ? "सभी सूचनाएँ पढ़ें" : "Mark all read"}>{hi ? "✓ सभी पढ़ें" : "✓ Read all"}</button>
        <button type="button" onClick={() => load()} disabled={busy} aria-label={hi ? "रिफ्रेश" : "Refresh"}>{busy ? "…" : "↻"}</button>
        <button type="button" className="sh-notice-close" onClick={closeNotificationPanel} aria-label={hi ? "बंद करें" : "Close notifications"} title={hi ? "बंद करें" : "Close"}>×</button>
      </div>
    </div>
    {error && <p role="alert" style={{ color: "#fecaca", fontSize: 13 }}>{error}</p>}
    {expanded && !items.length && !busy && <div style={{ textAlign: "center", padding: "20px 10px", borderRadius: 14, background: "#ffffff0d", color: "#cbd5e1" }}>{hi ? "अभी कोई नई सूचना नहीं है।" : "No notifications yet."}</div>}
    {expanded && <div className="sh-notice-list">
      {items.map(item => {
        const theme = categoryTheme(item.category);
        const isUnread = !reads.has(item.id);
        const title = (hi ? item.title_hi : item.title_en) || item.title_en || item.title_hi || (hi ? "नई सूचना" : "New notification");
        const body = (hi ? item.body_hi : item.body_en) || item.body_en || item.body_hi || "";
        return <article key={item.id} className="sh-notice-item" style={{ background: `linear-gradient(120deg,${theme.colors[0]},${theme.colors[1]})`, "--notice-accent": theme.accent, border: `1px solid ${theme.accent}66` }}>
          <div className="sh-notice-item-top">
            <span className="sh-notice-kind">{theme.icon} {hi ? theme.label : theme.label}</span>
            {isUnread && <span className="sh-notice-check" title={hi ? "नई सूचना" : "New notification"}>✓</span>}
          </div>
          <h4 className="sh-notice-heading" role="button" tabIndex={0} onClick={() => openNotification(item)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") openNotification(item); }}>{title}</h4>
          {body && <p className="sh-notice-body">{body}</p>}
          <div className="sh-notice-meta">{item.sent_at ? new Date(item.sent_at).toLocaleString(hi ? "hi-IN" : "en-IN") : ""}</div>
          <div className="sh-notice-actions">
            {(item.action_url || (String(item.category).toLowerCase() === "material" && String(item.dedupe_key || "").startsWith("material:"))) && <button type="button" className="sh-notice-action" onClick={() => openNotification(item)}>{hi ? "स्टडी मटेरियल खोलें →" : "Open study material →"}</button>}
            {isUnread && <button type="button" className="sh-notice-action" onClick={() => markRead(item.id)}>{hi ? "पढ़ लिया" : "Mark read"}</button>}
          </div>
        </article>;
      })}
    </div>}
    </section>}
  </div>;
}
