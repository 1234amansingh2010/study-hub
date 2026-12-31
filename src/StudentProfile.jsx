import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";

const panel = { background: "rgba(255,255,255,.055)", border: "1px solid rgba(255,255,255,.11)", borderRadius: 13, padding: 12, minWidth: 0 };
const fmtDate = (value, hi) => value ? new Date(value).toLocaleDateString(hi ? "hi-IN" : "en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export default function StudentProfile({ profile, language = "hi", viewAsOwner = false, onBack, openSignal = 0 }) {
  const hi = language === "hi";
  const [open, setOpen] = useState(Boolean(viewAsOwner));
  const [tab, setTab] = useState("overview");
  const [email, setEmail] = useState("");
  const [authCreatedAt, setAuthCreatedAt] = useState(null);
  const [activity, setActivity] = useState({ wallet: null, transactions: [], purchases: [], downloads: [], requests: [], referrals: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState({ full_name: profile?.full_name || "", mobile: profile?.mobile || "", board: profile?.board || "", class_name: profile?.class_name || "", course: profile?.course || "" });
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarLoading, setAvatarLoading] = useState(false);

  useEffect(() => {
    if (viewAsOwner) setOpen(true);
    else if (openSignal > 0) setOpen(true);
  }, [openSignal, viewAsOwner]);

  // Keep the profile in browser history so Android/browser Back closes it first.
  useEffect(() => {
    if (viewAsOwner || !open) return;
    window.history.pushState({ studyHubStudentProfile: true }, "");
    const handlePopState = () => setOpen(false);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [open, viewAsOwner]);

  const goBackToStudentHome = () => {
    if (window.history.state?.studyHubStudentProfile) {
      window.history.back();
    } else {
      setOpen(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadAvatar = async () => {
      if (!profile?.avatar_path) { setAvatarUrl(""); return; }
      setAvatarLoading(true);
      const { data, error: avatarError } = await supabase.storage.from("profile-avatars").createSignedUrl(profile.avatar_path, 604800);
      if (active) {
        setAvatarUrl(avatarError ? "" : (data?.signedUrl || ""));
        if (avatarError) setError(hi ? "प्रोफाइल फोटो लोड नहीं हुई। Storage permission जाँचें।" : "Profile photo could not be loaded. Check Storage permissions.");
        setAvatarLoading(false);
      }
    };
    loadAvatar();
    return () => { active = false; };
  }, [profile?.avatar_path]);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data, error: authError }) => {
      if (active && !authError) {
        setEmail(data?.user?.email || "");
        setAuthCreatedAt(data?.user?.created_at || null);
      }
    });
    return () => { active = false; };
  }, [profile?.id, profile?.email, profile?.created_at, viewAsOwner]);

  useEffect(() => {
    if (!open || !profile?.id) return;
    let active = true;
    setLoading(true); setError("");
    const load = async () => {
      const uid = profile.id;
      const tasks = await Promise.all([
        supabase.from("student_coin_wallets").select("balance,referral_code,created_at").eq("user_id", uid).maybeSingle(),
        supabase.from("student_coin_transactions").select("id,amount,transaction_type,description,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(30),
        supabase.from("student_material_purchases").select("id,material_id,coin_amount,rupee_value,created_at,materials(title,subject,chapter,material_type)").eq("user_id", uid).order("created_at", { ascending: false }).limit(50),
        supabase.from("student_material_downloads").select("id,material_id,downloaded_at,materials(title,subject,chapter,material_type)").eq("user_id", uid).order("downloaded_at", { ascending: false }).limit(50),
        supabase.from("student_material_requests").select("id,board,class_name,course,subject,chapter,material_type,details,status,created_at,updated_at").eq("student_id", uid).order("created_at", { ascending: false }).limit(50),
        supabase.from("student_referrals").select("id,referral_code,reward_coins,status,created_at").eq("referrer_id", uid).order("created_at", { ascending: false }).limit(50)
      ]);
      if (!active) return;
      const failures = tasks.filter(x => x.error);
      if (failures.length) setError(hi ? "कुछ activity records अभी load नहीं हो पाए। बाकी profile उपलब्ध है।" : "Some activity records could not be loaded. The rest of the profile is available.");
      setActivity({ wallet: tasks[0].data || null, transactions: tasks[1].data || [], purchases: tasks[2].data || [], downloads: tasks[3].data || [], requests: tasks[4].data || [], referrals: tasks[5].data || [] });
      setLoading(false);
    };
    load();
    return () => { active = false; };
  }, [open, profile?.id, hi]);

  const registeredAt = profile?.created_at || authCreatedAt;
  const rows = [
    [hi ? "पूरा नाम" : "Full name", profile?.full_name || "—"],
    [hi ? "ईमेल" : "Email", email || "—"],
    [hi ? "बोर्ड" : "Board", profile?.board || "—"],
    [hi ? "कक्षा" : "Class", profile?.class_name || "—"],
    [hi ? "कोर्स" : "Course", profile?.course || "—"],
    [hi ? "मोबाइल" : "Mobile", profile?.mobile || "—"],
    [hi ? "रजिस्ट्रेशन" : "Registered", fmtDate(registeredAt, hi)]
  ];
  const tabs = [
    ["overview", hi ? "प्रोफाइल" : "Profile"],
    ["purchases", hi ? "खरीदारी" : "Purchases"],
    ["downloads", hi ? "डाउनलोड" : "Downloads"],
    ["coins", hi ? "कॉइन्स" : "Coins"],
    ["requests", hi ? "रिक्वेस्ट" : "Requests"],
    ["referrals", hi ? "रेफरल" : "Referrals"]
  ];
  const count = useMemo(() => ({ purchases: activity.purchases.length, downloads: activity.downloads.length, requests: activity.requests.length, referrals: activity.referrals.length }), [activity]);

  const saveProfile = async () => {
    setSaving(true); setError("");
    const { error: saveError } = await supabase.from("profiles").update({
      full_name: draft.full_name.trim(), mobile: draft.mobile.trim(), board: draft.board,
      class_name: draft.class_name, course: draft.course
    }).eq("id", profile.id);
    setSaving(false);
    if (saveError) { setError(saveError.message || "Profile save failed"); return; }
    setEditing(false);
    window.location.reload();
  };
  const uploadAvatar = async (file) => {
    if (!file || !file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) {
      setError(hi ? "JPG/PNG/WebP फोटो 2 MB से कम चुनें।" : "Choose a JPG/PNG/WebP image under 2 MB."); return;
    }
    setSaving(true); setError("");
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData?.user?.id || authData.user.id !== profile?.id) {
      setSaving(false);
      setError(hi ? "सुरक्षा कारणों से फोटो अपलोड नहीं हो सकी। दोबारा लॉगिन करें।" : "For security, the photo could not be uploaded. Please sign in again.");
      return;
    }
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = profile.id + "/" + Date.now() + "." + ext;
    const { error: uploadError } = await supabase.storage.from("profile-avatars").upload(path, file, { upsert: false, contentType: file.type, cacheControl: "3600" });
    if (uploadError) { setSaving(false); setError(uploadError.message); return; }
    const { error: updateError } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", profile.id);
    if (updateError) { await supabase.storage.from("profile-avatars").remove([path]); setSaving(false); setError(updateError.message); return; }
    const { data, error: urlError } = await supabase.storage.from("profile-avatars").createSignedUrl(path, 604800);
    if (urlError || !data?.signedUrl) {
      setSaving(false);
      setError(urlError?.message || (hi ? "फोटो सेव हुई, लेकिन दिखाई नहीं जा सकी।" : "Photo saved, but it could not be displayed."));
      return;
    }
    setAvatarUrl(data.signedUrl);
    setSaving(false);
    window.location.reload();
  };

  const renderMaterial = (item, index, dateKey) => (
    <div key={item.id || index} style={{ ...panel, marginBottom: 8 }}>
      <strong style={{ display: "block", overflowWrap: "anywhere" }}>{item.materials?.title || (hi ? "Material उपलब्ध नहीं" : "Material unavailable")}</strong>
      <small style={{ color: "#cbd5e1" }}>{[item.materials?.subject, item.materials?.chapter, item.materials?.material_type].filter(Boolean).join(" • ") || "—"}</small>
      <small style={{ display: "block", color: "#e9c46a", marginTop: 5 }}>{fmtDate(item[dateKey], hi)}</small>
    </div>
  );

  if (!viewAsOwner && !open) return null;

  return (
    <section style={viewAsOwner
      ? { margin: "14px", border: "1px solid rgba(212,175,55,.48)", borderRadius: 18, overflow: "hidden", background: "linear-gradient(135deg,rgba(15,23,42,.98),rgba(35,25,55,.98) 58%,rgba(12,55,48,.96))", color: "#f8fafc", boxShadow: "0 12px 32px rgba(0,0,0,.18)" }
      : { position: "fixed", inset: 0, zIndex: 1000, width: "100vw", height: "100dvh", minHeight: "100vh", margin: 0, border: 0, borderRadius: 0, overflowY: "auto", background: "linear-gradient(135deg,rgba(15,23,42,.99),rgba(35,25,55,.99) 58%,rgba(12,55,48,.99))", color: "#f8fafc", boxShadow: "none", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} style={{ width: "100%", display: "flex", alignItems: "center", gap: 13, padding: "15px", border: 0, color: "inherit", background: "transparent", textAlign: "left", cursor: "pointer" }}>
        <span aria-hidden="true" style={{ width: 44, height: 44, flex: "0 0 44px", display: "grid", placeItems: "center", overflow: "hidden", borderRadius: "50%", border: "2px solid #e9c46a", background: "linear-gradient(135deg,#6d28d9,#0f766e)", color: "white", fontSize: 22, fontWeight: 900 }}>{avatarUrl ? <img src={avatarUrl} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/> : (profile?.full_name || "S").trim().charAt(0).toUpperCase()}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <small style={{ display: "block", color: "#f5d889", fontWeight: 800, letterSpacing: ".08em" }}>✦ STUDENT PROFILE</small>
          <strong style={{ display: "block", fontSize: 17, overflowWrap: "anywhere" }}>{profile?.full_name || (hi ? "विद्यार्थी" : "Student")}</strong>
          <small style={{ display: "block", color: "#cbd5e1" }}>{hi ? "आपकी निजी प्रोफाइल और सीखने का रिकॉर्ड" : "Your private profile and learning record"}</small>
        </span>
        <span style={{ color: "#f5d889", fontWeight: 900 }}>{open ? "▲" : "▼"}</span>
      </button>
      {!viewAsOwner && open && <button type="button" onClick={goBackToStudentHome} aria-label={hi ? "स्टूडेंट होम पर वापस जाएँ" : "Back to student home"} style={{ position: "fixed", right: 16, bottom: "calc(18px + env(safe-area-inset-bottom))", zIndex: 1100, display: "flex", alignItems: "center", gap: 7, border: "1px solid #f5d889", borderRadius: 999, padding: "11px 16px", background: "linear-gradient(110deg,#8a5b16,#4b3675)", color: "#fff", fontWeight: 900, fontSize: 13, boxShadow: "0 6px 22px rgba(0,0,0,.4)", cursor: "pointer" }}>← {hi ? "वापस" : "Back"}</button>}
      {open && <div style={{ padding: "0 14px 16px" }}>
        {viewAsOwner && <button type="button" onClick={onBack} style={{ marginBottom: 10, border: "1px solid #e9c46a", borderRadius: 9, padding: "8px 12px", background: "#26334b", color: "#fff", fontWeight: 800 }}>← Back to Student List</button>}
        {!viewAsOwner && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}><button type="button" onClick={() => setEditing(v => !v)} style={{ border: "1px solid #e9c46a", borderRadius: 9, padding: "9px 12px", background: "#26334b", color: "#fff", fontWeight: 800 }}>{editing ? (hi ? "बंद करें" : "Cancel edit") : (hi ? "✏️ प्रोफाइल एडिट करें" : "✏️ Edit Profile")}</button><label style={{ border: "1px solid #e9c46a", borderRadius: 9, padding: "9px 12px", background: "#26334b", color: "#fff", fontWeight: 800, cursor: saving ? "wait" : "pointer", opacity: saving ? .65 : 1 }}>📷 {saving ? (hi ? "फोटो सेव हो रही है…" : "Saving photo…") : (hi ? "फोटो बदलें" : "Change photo")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={e => { const file = e.target.files?.[0]; if (file) uploadAvatar(file); e.target.value = ""; }} style={{display:"none"}}/></label></div>}
        {editing && !viewAsOwner && <div style={{ ...panel, marginBottom: 12 }}><strong>{hi ? "प्रोफाइल जानकारी अपडेट करें" : "Update profile details"}</strong>{[["full_name",hi?"पूरा नाम":"Full name"],["mobile",hi?"मोबाइल":"Mobile"],["board",hi?"बोर्ड":"Board"],["class_name",hi?"कक्षा":"Class"],["course",hi?"कोर्स":"Course"]].map(([key,label]) => <label key={key} style={{display:"block",fontSize:12,marginTop:9}}>{label}<input value={draft[key]} onChange={e=>setDraft(v=>({...v,[key]:e.target.value}))} style={{display:"block",width:"100%",boxSizing:"border-box",marginTop:4,padding:10,borderRadius:8,border:"1px solid #64748b",background:"#0f172a",color:"white"}}/></label>)}<button type="button" disabled={saving} onClick={saveProfile} style={{marginTop:12,padding:"10px 15px",border:0,borderRadius:9,background:"#d6a83a",color:"#111827",fontWeight:900}}>{saving ? "Saving…" : (hi ? "सेव करें" : "Save profile")}</button></div>}
        <div style={{ ...panel, borderColor: "rgba(212,175,55,.35)", marginBottom: 12 }}>
          <small style={{ color: "#f5d889", display: "block" }}>{hi ? "आपकी यूनिक Student ID" : "Your unique Student ID"}</small>
          <strong style={{ fontSize: 12, overflowWrap: "anywhere" }}>{profile?.id || "—"}</strong>
        </div>
        <div style={{ display: "flex", gap: 7, overflowX: "auto", paddingBottom: 10 }}>
          {tabs.map(([key, label]) => <button key={key} onClick={() => setTab(key)} style={{ flex: "0 0 auto", padding: "8px 11px", borderRadius: 20, border: tab === key ? "1px solid #f5d889" : "1px solid #64748b", background: tab === key ? "linear-gradient(100deg,#8a5b16,#4b3675)" : "rgba(255,255,255,.06)", color: "#fff", fontWeight: 800, fontSize: 11 }}>{label}</button>)}
        </div>
        {loading && <p style={{ color: "#f5d889", fontSize: 12 }}>{hi ? "आपका रिकॉर्ड लोड हो रहा है…" : "Loading your records…"}</p>}
        {!!error && <p role="status" style={{ color: "#fbbf24", fontSize: 12 }}>{error}</p>}
        {tab === "overview" && <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 8 }}>
            {rows.map(([label, value]) => <div key={label} style={panel}><small style={{ display: "block", color: "#cbd5e1", marginBottom: 4 }}>{label}</small><strong style={{ display: "block", fontSize: 13, overflowWrap: "anywhere" }}>{value}</strong></div>)}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8, marginTop: 10 }}>
            {[[hi ? "खरीदारी" : "Purchases", count.purchases], [hi ? "डाउनलोड" : "Downloads", count.downloads], [hi ? "रिक्वेस्ट" : "Requests", count.requests], [hi ? "रेफरल" : "Referrals", count.referrals]].map(([label, value]) => <div key={label} style={panel}><small style={{ color: "#cbd5e1" }}>{label}</small><strong style={{ display: "block", color: "#f5d889", fontSize: 20 }}>{value}</strong></div>)}
          </div>
        </>}
        {tab === "purchases" && (activity.purchases.length ? activity.purchases.map((x,i) => <div key={x.id} style={{ ...panel, marginBottom: 8 }}><strong>{x.materials?.title || "Material"}</strong><small style={{ display: "block", color: "#cbd5e1" }}>{x.coin_amount} {hi ? "कॉइन्स" : "coins"} • ₹{x.rupee_value}</small><small style={{ color: "#e9c46a" }}>{fmtDate(x.created_at,hi)}</small></div>) : <p>{hi ? "अभी कोई खरीदारी नहीं।" : "No purchases yet."}</p>)}
        {tab === "downloads" && (activity.downloads.length ? activity.downloads.map((x,i) => renderMaterial(x,i,"downloaded_at")) : <p>{hi ? "अभी कोई डाउनलोड रिकॉर्ड नहीं।" : "No download records yet."}</p>)}
        {tab === "coins" && <><div style={{ ...panel, marginBottom: 10 }}><small style={{ color: "#cbd5e1" }}>{hi ? "वर्तमान कॉइन बैलेंस" : "Current coin balance"}</small><strong style={{ display: "block", fontSize: 28, color: "#f5d889" }}>🪙 {activity.wallet?.balance ?? 0}</strong><small>{hi ? "रेफरल कोड: " : "Referral code: "}{activity.wallet?.referral_code || "—"}</small></div>{activity.transactions.length ? activity.transactions.map(x => <div key={x.id} style={{ ...panel, marginBottom: 7 }}><strong>{x.amount > 0 ? "+" : ""}{x.amount} 🪙</strong><small style={{ display: "block", color: "#cbd5e1" }}>{x.description || x.transaction_type}</small><small style={{ color: "#e9c46a" }}>{fmtDate(x.created_at,hi)}</small></div>) : <p>{hi ? "अभी कोई कॉइन ट्रांजैक्शन नहीं।" : "No coin transactions yet."}</p>}</>}
        {tab === "requests" && (activity.requests.length ? activity.requests.map(x => <div key={x.id} style={{ ...panel, marginBottom: 8 }}><strong>{x.subject} — {x.chapter}</strong><small style={{ display: "block", color: "#cbd5e1" }}>{[x.board,x.class_name,x.course,x.material_type].filter(Boolean).join(" • ")}</small><small style={{ color: "#f5d889" }}>{x.status} • {fmtDate(x.created_at,hi)}</small>{x.details && <p style={{ fontSize: 12, marginBottom: 0 }}>{x.details}</p>}</div>) : <p>{hi ? "अभी कोई material request नहीं।" : "No material requests yet."}</p>)}
        {tab === "referrals" && <><div style={{ ...panel, marginBottom: 10 }}><small>{hi ? "आपका रेफरल कोड" : "Your referral code"}</small><strong style={{ display: "block", color: "#f5d889" }}>{activity.wallet?.referral_code || "—"}</strong></div>{activity.referrals.length ? activity.referrals.map(x => <div key={x.id} style={{ ...panel, marginBottom: 8 }}><strong>+{x.reward_coins} 🪙</strong><small style={{ display: "block", color: "#cbd5e1" }}>{x.status} • {fmtDate(x.created_at,hi)}</small></div>) : <p>{hi ? "अभी कोई सफल रेफरल नहीं।" : "No completed referrals yet."}</p>}</>}
        <p style={{ margin: "12px 0 0", color: "#cbd5e1", fontSize: 11, lineHeight: 1.5 }}>🔒 {viewAsOwner ? (hi ? "यह निजी छात्र प्रोफाइल केवल STUDY HUB Owner को दिखाई जा रही है।" : "This private student profile is visible to the STUDY HUB Owner.") : (hi ? "यह प्रोफाइल निजी है। इसे केवल आप और STUDY HUB Owner देख सकते हैं।" : "This profile is private and visible only to you and the STUDY HUB Owner.")}</p>
      </div>}
    </section>
  );
}
