import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

export default function StudentNotificationCenter({ profile, language = "hi" }) {
  const [items, setItems] = useState([]);
  const [reads, setReads] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hi = language === "hi";

  const load = useCallback(async (showLoader = true) => {
    if (!profile?.id || profile.role !== "student") return;
    if (showLoader) setBusy(true);
    setError("");
    try {
      const [{ data: notifications, error: nError }, { data: readRows, error: rError }] = await Promise.all([
        supabase.from("notifications")
          .select("id,title_hi,title_en,body_hi,body_en,category,action_url,sent_at,created_at,target_type,target_board,target_class,target_course")
          .eq("status", "sent").order("sent_at", { ascending: false }).limit(200),
        supabase.from("notification_reads").select("notification_id").eq("student_id", profile.id),
      ]);
      if (nError) throw nError;
      if (rError) throw rError;

      const matching = (notifications || []).filter((item) => {
        if (item.target_type === "all") return true;
        if (item.target_type === "board") return profile.board === item.target_board;
        if (item.target_type === "class") return profile.class_name === item.target_class;
        if (item.target_type === "board_class") {
          return profile.board === item.target_board && profile.class_name === item.target_class;
        }
        if (item.target_type === "course") return profile.course === item.target_course;
        return false;
      });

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
    // Keep the website notification centre fresh while the student dashboard is open.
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

  async function markRead(id) {
    if (reads.has(id)) return;
    const { error: writeError } = await supabase.from("notification_reads").upsert(
      { notification_id: id, student_id: profile.id, read_at: new Date().toISOString() },
      { onConflict: "notification_id,student_id" }
    );
    if (writeError) { setError(writeError.message); return; }
    setReads(old => new Set([...old, id]));
  }

  async function markAllRead() {
    const unread = items.filter(x => !reads.has(x.id));
    if (!unread.length) return;
    const rows = unread.map(x => ({ notification_id: x.id, student_id: profile.id, read_at: new Date().toISOString() }));
    const { error: writeError } = await supabase.from("notification_reads").upsert(rows, { onConflict: "notification_id,student_id" });
    if (writeError) { setError(writeError.message); return; }
    setReads(new Set(items.map(x => x.id)));
  }

  async function openNotification(item) {
    await markRead(item.id);
    await supabase.from("notification_events").insert({ notification_id: item.id, student_id: profile.id, event_type: "clicked" });
    if (item.action_url) window.open(item.action_url, "_blank", "noopener,noreferrer");
  }

  if (profile?.role !== "student") return null;
  const unread = items.filter(x => !reads.has(x.id)).length;
  return <section className="category-card" style={{ margin: "18px 0", border: "1px solid #d97706" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
      <div><h3 style={{ margin: 0 }}>🔔 {hi ? "मेरी सूचनाएँ" : "My Notifications"}</h3><small>{hi ? `${unread} नई सूचनाएँ` : `${unread} unread`}</small></div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="icon-btn" type="button" onClick={markAllRead} disabled={!unread}>{hi ? "सभी पढ़ें" : "Mark all read"}</button>
        <button className="icon-btn" type="button" onClick={() => load()} disabled={busy}>{busy ? "…" : "↻"}</button>
      </div>
    </div>
    {error && <p role="alert" style={{ color: "#dc2626" }}>{error}</p>}
    {!items.length && !busy && <p>{hi ? "अभी कोई सूचना नहीं है।" : "No notifications yet."}</p>}
    {items.map(item => <article key={item.id} style={{ marginTop: 10, padding: 12, borderRadius: 10, background: reads.has(item.id) ? "var(--card-bg, #f8fafc)" : "#fff7ed", border: "1px solid #fed7aa" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong>{hi ? item.title_hi : item.title_en}</strong>{!reads.has(item.id) && <span style={{ color: "#b45309", fontSize: 11, fontWeight: 800 }}>NEW</span>}</div>
      <p style={{ margin: "6px 0" }}>{hi ? item.body_hi : item.body_en}</p>
      <small>{item.sent_at ? new Date(item.sent_at).toLocaleString() : ""}</small>
      {item.action_url && <div><button type="button" className="icon-btn" onClick={() => openNotification(item)}>{hi ? "खोलें →" : "Open →"}</button></div>}
      {!reads.has(item.id) && <button type="button" className="icon-btn" onClick={() => markRead(item.id)}>{hi ? "पढ़ लिया" : "Mark read"}</button>}
    </article>)}
  </section>;
}
