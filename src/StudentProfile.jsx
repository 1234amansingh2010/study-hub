import React, { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

export default function StudentProfile({ profile, language = "hi" }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [authCreatedAt, setAuthCreatedAt] = useState(null);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data, error }) => {
      if (active && !error) {
        setEmail(data?.user?.email || "");
        setAuthCreatedAt(data?.user?.created_at || null);
      }
    });
    return () => { active = false; };
  }, [profile?.id]);

  const hi = language === "hi";
  const registeredAt = profile?.created_at || authCreatedAt;
  const rows = [
    [hi ? "पूरा नाम" : "Full name", profile?.full_name || "—"],
    [hi ? "ईमेल" : "Email", email || "—"],
    [hi ? "बोर्ड" : "Board", profile?.board || "—"],
    [hi ? "कक्षा" : "Class", profile?.class_name || "—"],
    [hi ? "कोर्स" : "Course", profile?.course || "—"],
    [hi ? "मोबाइल" : "Mobile", profile?.mobile || "—"],
    [hi ? "रजिस्ट्रेशन" : "Registered", registeredAt ? new Date(registeredAt).toLocaleDateString(hi ? "hi-IN" : "en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"]
  ];

  return (
    <section style={{ margin: "14px", border: "1px solid rgba(212,175,55,.48)", borderRadius: 18, overflow: "hidden", background: "linear-gradient(135deg,rgba(15,23,42,.98),rgba(35,25,55,.98) 58%,rgba(12,55,48,.96))", color: "#f8fafc", boxShadow: "0 12px 32px rgba(0,0,0,.18)" }}>
      <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} style={{ width: "100%", display: "flex", alignItems: "center", gap: 13, padding: "15px", border: 0, color: "inherit", background: "transparent", textAlign: "left", cursor: "pointer" }}>
        <span aria-hidden="true" style={{ width: 52, height: 52, flex: "0 0 52px", display: "grid", placeItems: "center", borderRadius: "50%", border: "2px solid #e9c46a", background: "linear-gradient(135deg,#6d28d9,#0f766e)", color: "white", fontSize: 22, fontWeight: 900 }}>
          {(profile?.full_name || "S").trim().charAt(0).toUpperCase()}
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <small style={{ display: "block", color: "#f5d889", fontWeight: 800, letterSpacing: ".08em" }}>✦ STUDENT PROFILE</small>
          <strong style={{ display: "block", fontSize: 17, overflowWrap: "anywhere" }}>{profile?.full_name || (hi ? "विद्यार्थी" : "Student")}</strong>
          <small style={{ display: "block", color: "#cbd5e1" }}>{hi ? "आपकी निजी प्रोफाइल" : "Your private profile"}</small>
        </span>
        <span style={{ color: "#f5d889", fontWeight: 900 }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{ padding: "0 15px 16px" }}>
          <div style={{ padding: "10px 12px", marginBottom: 12, borderRadius: 11, background: "rgba(212,175,55,.12)", border: "1px solid rgba(212,175,55,.3)" }}>
            <small style={{ color: "#f5d889", display: "block" }}>{hi ? "आपकी यूनिक Student ID" : "Your unique Student ID"}</small>
            <strong style={{ fontSize: 12, overflowWrap: "anywhere" }}>{profile?.id || "—"}</strong>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 9 }}>
            {rows.map(([label, value]) => (
              <div key={label} style={{ padding: "10px", borderRadius: 10, background: "rgba(255,255,255,.055)", border: "1px solid rgba(255,255,255,.09)", minWidth: 0 }}>
                <small style={{ display: "block", color: "#cbd5e1", marginBottom: 4 }}>{label}</small>
                <strong style={{ display: "block", fontSize: 13, overflowWrap: "anywhere" }}>{value}</strong>
              </div>
            ))}
          </div>
          <p style={{ margin: "12px 0 0", color: "#cbd5e1", fontSize: 11, lineHeight: 1.5 }}>🔒 {hi ? "यह प्रोफाइल निजी है। इसे केवल आप और STUDY HUB Owner देख सकते हैं।" : "This profile is private and visible only to you and the STUDY HUB Owner."}</p>
        </div>
      )}
    </section>
  );
}
