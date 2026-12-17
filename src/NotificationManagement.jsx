import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

const initialForm = {
  title_hi: "",
  title_en: "",
  body_hi: "",
  body_en: "",
  category: "general",
  target_type: "all",
  target_board: "",
  target_class: "",
  target_course: "",
  action_url: "",
  scheduled_at: "",
};

const styles = {
  page: { maxWidth: 1100, margin: "0 auto", padding: "20px 14px", color: "var(--text-color, inherit)" },
  hero: { background: "linear-gradient(135deg,#650b16,#c51d32 58%,#f04438)", color: "white", borderRadius: 20, padding: 24, boxShadow: "0 12px 35px #8b101b40" },
  card: { background: "var(--card-bg, #fff)", border: "1px solid var(--border-color, #e5e7eb)", borderRadius: 16, padding: 18, marginTop: 18 },
  input: { width: "100%", boxSizing: "border-box", padding: "12px 13px", borderRadius: 10, border: "1px solid #cbd5e1", marginTop: 6, marginBottom: 13, fontSize: 14, background: "var(--input-bg, #fff)", color: "var(--text-color, #111827)" },
  label: { display: "block", fontWeight: 900, fontSize: 14, color: "#991b1b", marginBottom: 8 },
  button: { border: 0, borderRadius: 10, padding: "11px 16px", fontWeight: 800, cursor: "pointer" },
};

export default function NotificationManagement({ profile, language = "hi", onBack }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("all");
  const [activeSection, setActiveSection] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [reportEvents, setReportEvents] = useState([]);
  const [reportReads, setReportReads] = useState([]);
  const [autoSettings, setAutoSettings] = useState({
    material_alerts: true,
    course_alerts: true,
    test_alerts: true,
    notice_alerts: true
  });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [festivalRows, setFestivalRows] = useState([]);
  const [festivalSearch, setFestivalSearch] = useState("");
  const [selectedFestivalId, setSelectedFestivalId] = useState(null);

  const [festivalLoading, setFestivalLoading] = useState(false);
  const [festivalSaving, setFestivalSaving] = useState(false);



  const hi = language === "hi";
  const setField = (key, value) => setForm(old => ({ ...old, [key]: value }));

  const request = useCallback(async (action, extra = {}) => {
    const { data, error: invokeError } = await supabase.functions.invoke(
      "manage-notifications",
      { body: { action, ...extra } }
    );
    if (invokeError) throw new Error(invokeError.message || "Server request failed");
    if (data?.error) throw new Error(data.error);
    return data;
  }, []);

  const loadItems = useCallback(async () => {
    if (profile?.role !== "owner") return;
    setLoading(true);
    setError("");
    try {
      const data = await request("list");
      setItems(data.notifications || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [profile?.role, request]);


  const loadAutoSettings = useCallback(async () => {
    if (!profile?.id) return;
    setSettingsLoading(true);
    const { data, error } = await supabase
      .from("owner_notification_settings")
      .select("*")
      .eq("owner_id", profile.id)
      .maybeSingle();

    if (error) {
      setError(error.message);
    } else if (data) {
      setAutoSettings({
        material_alerts: data.material_alerts,
        course_alerts: data.course_alerts,
        test_alerts: data.test_alerts,
        notice_alerts: data.notice_alerts
      });
    }
    setSettingsLoading(false);
  }, [profile]);

  async function saveAutoSettings(nextSettings) {
    if (!profile?.id) return;
    setSettingsSaving(true);
    setError("");
    const { error } = await supabase
      .from("owner_notification_settings")
      .upsert({
        owner_id: profile.id,
        ...nextSettings,
        updated_at: new Date().toISOString()
      }, { onConflict: "owner_id" });

    if (error) {
      setError(error.message);
    } else {
      setAutoSettings(nextSettings);
      setMessage(hi ? "Automatic settings सुरक्षित हो गईं।" : "Automatic settings saved.");
    }
    setSettingsSaving(false);
  }

  const loadFestivals = useCallback(async () => {
    setFestivalLoading(true);
    setError("");
    const { data, error } = await supabase
      .from("festival_schedule")
      .select("*")
      .order("month")
      .order("day");
    if (error) setError(error.message);
    else setFestivalRows(data || []);
    setFestivalLoading(false);
  }, []);

  async function saveFestival(item) {
    setFestivalSaving(true);
    setError("");
    const { error } = await supabase
      .from("festival_schedule")
      .update({
        name_hi: item.name_hi,
        name_en: item.name_en,
        title_hi: item.title_hi,
        title_en: item.title_en,
        body_hi: item.body_hi,
        body_en: item.body_en,
        enabled: item.enabled,
        updated_at: new Date().toISOString()
      })
      .eq("id", item.id);

    if (error) setError(error.message);
    else setMessage(hi ? "Festival की settings सुरक्षित हो गईं।" : "Festival settings saved.");
    setFestivalSaving(false);
    if (!error) loadFestivals();
  }

  const loadReports = useCallback(async () => {
    const [e, r] = await Promise.all([
      supabase.from("notification_events").select("notification_id,event_type"),
      supabase.from("notification_reads").select("notification_id")
    ]);
    if (e.error) { setError(e.error.message); return; }
    if (r.error) { setError(r.error.message); return; }
    setReportEvents(e.data || []);
    setReportReads(r.data || []);
  }, []);
  useEffect(() => { if (activeSection === "reports") loadReports(); }, [activeSection, loadReports]);
  useEffect(() => { if (activeSection === "automatic") loadAutoSettings(); }, [activeSection, loadAutoSettings]);
  useEffect(() => {
    if (activeSection === "festival") loadFestivals();
  }, [activeSection, loadFestivals]);


  useEffect(() => {
    loadItems();
    // Refresh scheduled/sent statuses while the Owner Panel remains open.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") loadItems();
    }, 15000);
    const onFocus = () => loadItems();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadItems]);

  function editItem(item) {
    setEditingId(item.id);
    setForm({
      ...initialForm,
      title_hi: item.title_hi || "",
      title_en: item.title_en || "",
      body_hi: item.body_hi || "",
      body_en: item.body_en || "",
      category: item.category || "general",
      target_type: item.target_type || "all",
      target_board: item.target_board || "",
      target_class: item.target_class || "",
      target_course: item.target_course || "",
      action_url: item.action_url || "",
      scheduled_at: item.scheduled_at ? new Date(item.scheduled_at).toISOString().slice(0, 16) : "",
    });
    window.scrollTo?.({ top: 0, behavior: "smooth" });
  }

  async function saveNotification(schedule) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        ...form,
        scheduled_at: schedule && form.scheduled_at
          ? new Date(form.scheduled_at).toISOString()
          : null,
      };
      if (editingId) {
        await request("update", { id: editingId, ...payload });
        setMessage(hi ? "Notification अपडेट हो गया।" : "Notification updated.");
      } else {
        await request("create", payload);
        setMessage(hi ? "Notification सुरक्षित हो गया।" : "Notification saved.");
      }
      setForm(initialForm);
      setEditingId(null);
      await loadItems();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function sendNotificationNow() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        ...form,
        scheduled_at: null,
      };
      let notificationId = editingId;
      if (editingId) {
        await request("update", { id: editingId, ...payload });
      } else {
        const created = await request("create", payload);
        notificationId = created?.notification?.id;
      }
      if (!notificationId) throw new Error("Notification ID नहीं मिला।");

      const result = await request("send", { notification_id: notificationId });
      if (!result?.success || !result?.published) {
        throw new Error(result?.error || "Notification publish नहीं हो पाया।");
      }
      setMessage(hi
        ? `तुरंत सूचना प्रकाशित! ${result.recipients || 0} विद्यार्थियों के Notification Center में दिखाई देगी। मोबाइल Push: ${result.push_sent || 0} डिवाइस पर भेजा गया.`
        : `Published now! Visible to ${result.recipients || 0} students. Mobile push sent to ${result.push_sent || 0} devices.`);
      setForm(initialForm);
      setEditingId(null);
      await loadItems();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function perform(action, item) {
    const confirmText = action === "send"
      ? (hi ? "क्या अभी Push Notification भेजना है?" : "Send this push notification now?")
      : action === "delete"
        ? (hi ? "यह सूचना सभी विद्यार्थियों के Notification Center से हमेशा के लिए हट जाएगी। क्या Delete करें?" : "This notice will be permanently removed from every student's Notification Center. Delete it?")
        : (hi ? "क्या इसे cancel करना है?" : "Cancel this notification?");
    if (!window.confirm(confirmText)) return;
    setError("");
    setMessage("");
    try {
      const result = await request(action, action === "send"
        ? { notification_id: item.id }
        : { id: item.id });
      if (action === "send") {
        if (!result?.success || !result?.published) {
          throw new Error(result?.error || "Website notification publish नहीं हो पाया।");
        }
        setMessage(hi
          ? `वेबसाइट पर सूचना प्रकाशित हो गई। ${result.recipients || 0} विद्यार्थियों को दिखेगी। मोबाइल Push ${result.push_sent || 0} डिवाइस पर भेजा गया।`
          : `Published on the website for ${result.recipients || 0} students. Mobile Push sent to ${result.push_sent || 0} devices.`);
      } else if (action === "delete") {
        setMessage(hi ? "Notification सभी विद्यार्थियों के लिए delete हो गया।" : "Notification deleted for everyone.");
        if (editingId === item.id) { setEditingId(null); setForm(initialForm); }
      } else {
        setMessage(hi ? "Notification cancel हो गया।" : "Notification cancelled.");
      }
      await loadItems();
    } catch (e) {
      setError(e.message);
    }
  }

  if (profile?.role !== "owner") {
    return <div style={styles.page}>Access Denied — Owner only.</div>;
  }

  const visibleItems = items.filter(item => {
    const statusMatch = filter === "all" || item.status === filter;
    const q = searchQuery.trim().toLowerCase();
    const searchMatch = !q || [
      item.title_hi, item.title_en, item.body_hi, item.body_en,
      item.category, item.target_type, item.target_board,
      item.target_class, item.target_course
    ].some(value => String(value || "").toLowerCase().includes(q));
    return statusMatch && searchMatch;
  });

  const sections = [
    ["overview", "📊 Overview Dashboard", true],
    ["create", "➕ Create New Notification", true],
    ["board", "🏫 Board-wise Notifications", true],
    ["class", "📚 Class-wise Notifications", true],
    ["course", "🎯 Course-wise Notifications", true],
    ["history", "📋 Notification History", true],
    ["scheduled", "🕒 Scheduled Notifications", true],
    ["draft", "📝 Draft Notifications", true],
    ["student", "📱 Student Notification Center", false],
    ["automatic", "⚙️ Automatic Notifications", true],
    ["festival", "🎉 Festival & Special Day Notifications", true],
    ["reports", "📈 Delivery & Read Reports", true],
    ["search", "🔎 Search Notifications", true],
    ["settings", "⚙️ Notification Settings", false],
  ];

  function openSection(id) {
    setActiveSection(id);
    if (id === "board" || id === "class" || id === "course") {
      setForm(old => ({
        ...old,
        target_type: id,
        target_board: "",
        target_class: "",
        target_course: ""
      }));
      setEditingId(null);
      setFilter("all");
      document.getElementById("notification-create")?.scrollIntoView({ behavior: "smooth" });
    } else if (id === "create") {
      setEditingId(null);
      setForm(initialForm);
      document.getElementById("notification-create")?.scrollIntoView({ behavior: "smooth" });
    } else if (["history", "scheduled", "draft", "search"].includes(id)) {
      setFilter(id === "scheduled" ? "scheduled" : id === "draft" ? "draft" : "all");
      document.getElementById("notification-history")?.scrollIntoView({ behavior: "smooth" });
    } else if (id === "overview") {
      setFilter("all");
      window.scrollTo?.({ top: 0, behavior: "smooth" });
    }
  }
  const field = (key, label, placeholder = "") => (
    <label style={styles.label}>
      {label}
      <input style={styles.input} value={form[key]} placeholder={placeholder}
        onChange={e => setField(key, e.target.value)} />
    </label>
  );

  return (
    <div style={styles.page}>
      <button style={{ ...styles.button, background: "#fee2e2", color: "#991b1b" }} onClick={onBack}>
        ← {hi ? "Back to Owner Panel" : "Back to Owner Panel"}
      </button>

      <section style={{ ...styles.hero, marginTop: 16 }}>
        <div style={{ fontSize: 34 }}>🔔</div>
        <div style={{ fontSize: 12, letterSpacing: 2, fontWeight: 900 }}>OWNER CONTROL CENTER</div>
        <h1 style={{ margin: "8px 0", fontSize: 27 }}>NOTIFICATION MANAGEMENT</h1>
        <p style={{ margin: 0, color: "#ffe4e6" }}>
          {hi ? "सभी विद्यार्थियों तक महत्वपूर्ण सूचनाएँ पहुँचाएँ।" : "Create, schedule and manage student notifications."}
        </p>
      </section>

      <section style={{ ...styles.card, padding: 14 }}>
        <h2 style={{ margin: "0 0 12px", color: "#991b1b", fontSize: 17 }}>
          🔔 Notification Sections
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 9 }}>
          {sections.map(([id, title, enabled]) => (
            <button
              key={id}
              type="button"
              disabled={!enabled}
              onClick={() => openSection(id)}
              style={{
                ...styles.button,
                textAlign: "left",
                whiteSpace: "normal",
                lineHeight: 1.4,
                minHeight: 48,
                fontSize: 13,
                background: activeSection === id
                  ? "linear-gradient(90deg,#991b1b,#b45309)"
                  : enabled ? "#fff7ed" : "#f1f5f9",
                color: activeSection === id ? "#fff" : enabled ? "#7f1d1d" : "#64748b",
                border: activeSection === id ? "1px solid #facc15" : "1px solid #fed7aa",
                opacity: enabled ? 1 : 0.7,
                cursor: enabled ? "pointer" : "not-allowed"
              }}
              title={enabled ? title : "Coming soon — integration pending"}
            >
              {title}
              {!enabled && <span style={{ display: "block", fontSize: 10, marginTop: 3 }}>COMING SOON</span>}
            </button>
          ))}
        </div>
      </section>

      {activeSection === "overview" && (
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(115px,1fr))", gap: 9, marginTop: 14 }}>
          {[
            ["Total", items.length, "#7c2d12"],
            ["Drafts", items.filter(x => x.status === "draft").length, "#92400e"],
            ["Scheduled", items.filter(x => x.status === "scheduled").length, "#1d4ed8"],
            ["Sent", items.filter(x => x.status === "sent").length, "#15803d"],
            ["Failed", items.filter(x => x.status === "failed").length, "#b91c1c"]
          ].map(([label, count, color]) => (
            <div key={label} style={{ ...styles.card, marginTop: 0, padding: 13, borderTop: `3px solid ${color}` }}>
              <div style={{ fontSize: 12, color: "#64748b" }}>{label}</div>
              <strong style={{ fontSize: 23, color }}>{count}</strong>
            </div>
          ))}
        </section>
      )}


      {activeSection === "automatic" && (
        <section style={styles.card}>
          <h2 style={{ color: "#991b1b", marginTop: 0 }}>
            ⚙️ Automatic Notification Settings
          </h2>
          <p>इन alerts को ON/OFF करके automatic notifications नियंत्रित करें।</p>
          {settingsLoading ? <p>Loading settings...</p> : (
            <>
              {[
                ["material_alerts", "📚 New Study Material Alert", "नया study material upload होने पर"],
                ["test_alerts", "📝 Test / Exam Alert", "नया test या exam आने पर"],
                ["notice_alerts", "📢 Important Notice Alert", "नई जरूरी सूचना आने पर"]
              ].map(([key, title, description]) => (
                <label key={key} style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  gap: 12, padding: 14, marginTop: 10, border: "1px solid #fed7aa",
                  borderRadius: 12, background: "var(--card-bg, #fff)"
                }}>
                  <span>
                    <strong>{title}</strong>
                    <small style={{ display: "block", color: "#64748b", marginTop: 4 }}>
                      {description}
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    checked={!!autoSettings[key]}
                    disabled={settingsSaving}
                    onChange={e => saveAutoSettings({
                      ...autoSettings, [key]: e.target.checked
                    })}
                    style={{ width: 22, height: 22 }}
                  />
                </label>
              ))}
              {settingsSaving && <p>Saving settings...</p>}
            </>
          )}
        </section>
      )}

      {error && <div role="alert" style={{ ...styles.card, color: "#b91c1c", borderColor: "#ef4444" }}>{error}</div>}
      {message && <div role="status" style={{ ...styles.card, color: "#15803d" }}>{message}</div>}

      <section className="notification-compose-card" style={{ ...styles.card, padding: 11, marginTop: 10 }}>
        <h2 style={{ marginTop: 0, color: "#b91c1c", fontSize: 17 }}>
          {editingId ? "✏️ Edit Notification" : "➕ Create Notification"}
        </h2>
        {field("title_hi", "🔴 Notification Title (Hindi) *", "जैसे: नया स्टडी मटेरियल उपलब्ध है")}
        {field("title_en", "🔴 Notification Title (English) *", "Example: New Study Material Available")}
        <label style={styles.label}>Message (Hindi)
          <textarea style={{ ...styles.input, minHeight: 85 }} placeholder="यहाँ पूरी सूचना हिंदी में लिखें। जैसे: नया चैप्टर 5 नोट्स उपलब्ध है।" value={form.body_hi}
            onChange={e => setField("body_hi", e.target.value)} />
        </label>
        <label style={styles.label}>Message (English)
          <textarea style={{ ...styles.input, minHeight: 85 }} placeholder="Write the full notification in English. Example: Chapter 5 notes are now available." value={form.body_en}
            onChange={e => setField("body_en", e.target.value)} />
        </label>

        <label style={styles.label}>📂 Category (सूचना का प्रकार चुनें)
          <select style={styles.input} value={form.category} onChange={e => setField("category", e.target.value)}>
            <option value="general">General</option>
            <option value="study">Study Material</option>
            <option value="course">Course</option>
            <option value="test">Test / Exam</option>
            <option value="notice">Important Notice</option>
            <option value="event">Festival / Event</option>
          </select>
        </label>

        <label style={styles.label}>🎯 Send To (किसे Notification भेजना है?)
          <select style={styles.input} value={form.target_type}
            onChange={e => setField("target_type", e.target.value)}>
            <option value="all">All Students</option>
            <option value="board">Specific Board</option>
            <option value="class">Specific Class</option>
            <option value="board_class">Specific Board + Class</option>
            <option value="course">Specific Course</option>
          </select>
        </label>

        {form.target_type === "board" && (
          <label style={styles.label}>🏫 Board (किस Board के छात्रों को भेजना है?)
            <select style={styles.input} value={form.target_board}
              onChange={e => setField("target_board", e.target.value)}>
              <option value="">Select Board</option>
              <option>UP Board</option><option>Bihar Board</option><option>CBSE</option>
            </select>
          </label>
        )}
        {(form.target_type === "class" || form.target_type === "board_class") && (
          <label style={styles.label}>📚 Class (कौन-सी कक्षा?)
            <select style={styles.input} value={form.target_class}
              onChange={e => setField("target_class", e.target.value)}>
              <option value="">Select Class</option>
              {["Class 9", "Class 10", "Class 11", "Class 12"].map(x => <option key={x}>{x}</option>)}
            </select>
          </label>
        )}
        {form.target_type === "board_class" && (
          <label style={styles.label}>🏫 Board (कौन-सा Board?)
            <select style={styles.input} value={form.target_board}
              onChange={e => setField("target_board", e.target.value)}>
              <option value="">Select Board</option>
              <option>UP Board</option><option>Bihar Board</option><option>CBSE</option>
            </select>
          </label>
        )}
        {form.target_type === "course" && (
          <label style={styles.label}>🎯 Course Name
            <select style={styles.input} required value={form.target_course} onChange={e => setField("target_course", e.target.value)}>
              <option value="">Select Course</option>
              {["Class 6–8 Foundation", "Class 9–10 Foundation", "Class 11–12 Science", "Class 11–12 Commerce", "Class 11–12 Humanities", "JEE Preparation", "NEET Preparation", "NDA Preparation", "CUET Preparation", "UPSC"].map(course => <option key={course} value={course}>{course}</option>)}
            </select>
          </label>
        )}

        {field("action_url", "🔗 Optional Action URL (किसी सामग्री या पेज का लिंक)")}
        <label style={styles.label}>🕒 Schedule Time (भविष्य की तारीख और समय चुनें)
          <input style={styles.input} type="datetime-local" value={form.scheduled_at}
            onChange={e => setField("scheduled_at", e.target.value)} />
        </label>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 9 }}>
          <button type="button" style={{ ...styles.button, background: "#0e7490", color: "white" }}
            onClick={() => { setEditingId(null); setForm(initialForm); setError(""); setMessage(""); }}>
            🔄 Refresh / New Message
          </button>
          <button style={{ ...styles.button, background: "#991b1b", color: "white" }}
            disabled={saving} onClick={() => saveNotification(false)}>
            {saving ? "Saving..." : editingId ? "Update Notification" : "Save Draft"}
          </button>
          <button style={{ ...styles.button, background: "#b45309", color: "white" }}
            disabled={saving || !form.scheduled_at} onClick={() => saveNotification(true)}>
            Schedule
          </button>
          <button type="button" style={{ ...styles.button, background: "#15803d", color: "white" }}
            disabled={saving} onClick={sendNotificationNow}>
            {saving ? "Sending..." : "🚀 Send Now / तुरंत भेजें"}
          </button>
          {editingId && <button style={{ ...styles.button, background: "#e5e7eb", color: "#111827" }}
            onClick={() => { setEditingId(null); setForm(initialForm); }}>Cancel Edit</button>}
        </div>
      </section>

      <section style={styles.card}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
      {activeSection === "festival" && (
        <section style={{...styles.card, color:"#111827", background:"#ffffff"}}>
          <h2 style={{color:"#111827", fontSize:21, fontWeight:900, marginBottom:6}}>
            🎉 Festival & Special Day Manager
          </h2>
          <p style={{color:"#374151", fontWeight:600, marginTop:0}}>
            Festival खोजें, तारीख देखें और notification की settings बदलें।
          </p>

          <input
            style={{...styles.input, color:"#111827", background:"#ffffff", border:"2px solid #64748b", fontSize:16, fontWeight:600, marginBottom:12}}
            placeholder="🔎 Festival या Special Day खोजें..."
            value={festivalSearch}
            onChange={e => setFestivalSearch(e.target.value)}
          />

          <p style={{color:"#374151", fontWeight:700}}>
            {festivalLoading ? "Loading..." : `${festivalRows.filter(item => {
              const q = festivalSearch.trim().toLowerCase();
              return !q || [item.name_hi,item.name_en,item.title_hi,item.title_en,`${item.day}/${item.month}`]
                .some(v => String(v || "").toLowerCase().includes(q));
            }).length} results`}
          </p>

          {festivalRows
            .filter(item => {
              const q = festivalSearch.trim().toLowerCase();
              return !q || [item.name_hi,item.name_en,item.title_hi,item.title_en,`${item.day}/${item.month}`]
                .some(v => String(v || "").toLowerCase().includes(q));
            })
            .map(item => (
              <article key={item.id} style={{border:"1px solid #cbd5e1", borderRadius:10, padding:10, marginTop:8, background:"#f8fafc"}}>
                <button
                  type="button"
                  onClick={() => setSelectedFestivalId(selectedFestivalId === item.id ? null : item.id)}
                  style={{width:"100%", textAlign:"left", border:0, borderRadius:8, padding:10, background:"#e2e8f0", color:"#111827", fontWeight:800, fontSize:15}}
                >
                  <span>{item.name_hi} / {item.name_en}</span>
                  <span style={{display:"block", marginTop:5, color:"#334155", fontSize:13}}>
                    📅 {String(item.day).padStart(2,"0")}/{String(item.month).padStart(2,"0")}
                    {" · "}{item.enabled ? "🟢 ON" : "🔴 OFF"}
                    {" · "}{selectedFestivalId === item.id ? "Close ▲" : "Edit ▼"}
                  </span>
                </button>

                {selectedFestivalId === item.id && (
                  <div style={{padding:8, color:"#111827"}}>
                    {[
                      ["name_hi","हिंदी नाम"],
                      ["name_en","English Name"],
                      ["title_hi","हिंदी Title"],
                      ["title_en","English Title"],
                      ["body_hi","हिंदी Message"],
                      ["body_en","English Message"]
                    ].map(([key,label]) => (
                      <label key={key} style={{display:"block", color:"#111827", fontWeight:800, marginTop:10}}>
                        {label}
                        {key.startsWith("body") ? (
                          <textarea
                            style={{...styles.input, color:"#111827", background:"#ffffff", border:"1px solid #64748b", minHeight:75}}
                            value={item[key] || ""}
                            onChange={e => setFestivalRows(rows => rows.map(x => x.id === item.id ? {...x,[key]:e.target.value} : x))}
                          />
                        ) : (
                          <input
                            style={{...styles.input, color:"#111827", background:"#ffffff", border:"1px solid #64748b"}}
                            value={item[key] || ""}
                            onChange={e => setFestivalRows(rows => rows.map(x => x.id === item.id ? {...x,[key]:e.target.value} : x))}
                          />
                        )}
                      </label>
                    ))}

                    <label style={{display:"flex", alignItems:"center", gap:9, color:"#111827", fontWeight:800, margin:"14px 0"}}>
                      <input type="checkbox" checked={!!item.enabled}
                        onChange={e => setFestivalRows(rows => rows.map(x => x.id === item.id ? {...x,enabled:e.target.checked} : x))} />
                      इस दिन automatic notification ON करें
                    </label>

                    <button type="button" style={{...styles.button, background:"#1d4ed8", color:"#ffffff", fontWeight:800}}
                      disabled={festivalSaving} onClick={() => saveFestival(item)}>
                      {festivalSaving ? "Saving..." : "💾 Save Changes"}
                    </button>
                  </div>
                )}
              </article>
            ))}

          {!festivalLoading && festivalRows.length === 0 && (
            <p style={{color:"#991b1b", fontWeight:700}}>कोई festival record नहीं मिला।</p>
          )}

          <button type="button" style={{...styles.button, marginTop:12}}
            onClick={loadFestivals} disabled={festivalLoading}>
            ↻ Refresh List
          </button>
        </section>
      )}

      {activeSection === "reports" && (
        <section style={styles.card}>
          <h2>📈 Delivery & Read Reports</h2>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(110px,1fr))",gap:10}}>
            {[
              ["Sent", "sent"],
              ["Delivered", "delivered"],
              ["Failed", "failed"],
              ["Clicked", "clicked"]
            ].map(([label,type]) => (
              <div key={type} style={styles.card}>
                <strong>{label}</strong>
                <h2>{reportEvents.filter(x => x.event_type === type).length}</h2>
              </div>
            ))}
            <div style={styles.card}>
              <strong>Read</strong>
              <h2>{reportReads.length}</h2>
            </div>
          </div>
        </section>
      )}

          <h2 style={{ margin: 0 }}>📋 Notification History</h2>
          <button style={{ ...styles.button, background: "#fee2e2", color: "#991b1b" }}
            onClick={loadItems} disabled={loading}>{loading ? "Loading..." : "↻ Refresh"}</button>
        </div>
        <input
          style={{ ...styles.input, marginTop: 14 }}
          placeholder="Search title, message, category, board, class or course..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
        <select style={{ ...styles.input, maxWidth: 240, marginTop: 0 }} value={filter}
          onChange={e => setFilter(e.target.value)}>
          {["all", "draft", "scheduled", "processing", "sent", "failed", "cancelled"].map(x =>
            <option key={x} value={x}>{x === "all" ? "All notifications" : x.toUpperCase()}</option>)}
        </select>

        {visibleItems.length === 0 && <p>{loading ? "Loading notifications..." : "No notifications found."}</p>}
        {visibleItems.map(item => (
          <article key={item.id} style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 13, marginTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <strong>{item.title_hi || item.title_en}</strong>
              <span style={{ fontSize: 12, fontWeight: 800, color: item.status === "failed" ? "#dc2626" : "#991b1b" }}>
                {(item.status || "unknown").toUpperCase()}
              </span>
            </div>
            <p style={{ margin: "7px 0", fontSize: 13 }}>{item.body_hi}</p>
            <small style={{ color: "#64748b" }}>
              Target: {item.target_type} · {item.created_at ? new Date(item.created_at).toLocaleString() : ""}
            </small>
            {item.status === "scheduled" && item.scheduled_at && (
              <p style={{ fontSize: 12 }}>Scheduled: {new Date(item.scheduled_at).toLocaleString()}</p>
            )}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              <button style={{ ...styles.button, background: "#fef3c7", color: "#92400e" }}
                onClick={() => editItem(item)}>✏️ Edit</button>
              {["draft", "scheduled"].includes(item.status) && <>
                <button style={{ ...styles.button, background: "#991b1b", color: "white" }}
                  onClick={() => perform("send", item)}>Send Now</button>
                <button style={{ ...styles.button, background: "#e5e7eb", color: "#374151" }}
                  onClick={() => perform("cancel", item)}>Cancel</button>
              </>}
              <button style={{ ...styles.button, background: "#fee2e2", color: "#991b1b" }}
                onClick={() => perform("delete", item)}>🗑️ Delete for Everyone</button>
            </div>
          </article>
        ))}
      </section>
      <p style={{ fontSize: 12, color: "#64748b", marginTop: 14 }}>
        Note: “Sent” means Firebase accepted the push request; it does not yet confirm delivery or student read status.
      </p>
    </div>
  );
}
