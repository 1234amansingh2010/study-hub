import React, { useState } from "react";
import { supabase } from "./lib/supabase";

const boards = ["UP Board", "Bihar Board", "CBSE"];
const classes = ["Class 6", "Class 7", "Class 8", "Class 9", "Class 10", "Class 11", "Class 12", "12th Pass Out"];
const courses = [
  "Class 6–8 Foundation", "Class 9–10 Foundation", "Class 11–12 Science",
  "Class 11–12 Commerce", "Class 11–12 Humanities", "JEE Preparation",
  "NEET Preparation", "NDA Preparation", "CUET Preparation", "UPSC"
];

export default function StaffStudentRegistration({ profile, onCreated }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [board, setBoard] = useState("UP Board");
  const [className, setClassName] = useState("Class 12");
  const [course, setCourse] = useState("Class 11–12 Science");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [created, setCreated] = useState(null);

  async function submit(e) {
    e.preventDefault();
    if (!["owner", "admin"].includes(profile?.role)) {
      setNotice("केवल Owner/Admin विद्यार्थी का अकाउंट बना सकते हैं।");
      return;
    }
    if (password.length < 8) {
      setNotice("Temporary Password कम से कम 8 अक्षरों का रखें।");
      return;
    }
    setBusy(true);
    setNotice("");
    setCreated(null);
    try {
      const { data, error } = await supabase.functions.invoke("manage-students", {
        body: {
          action: "create",
          full_name: name.trim(),
          email: email.trim().toLowerCase(),
          mobile: mobile.trim(),
          board,
          class_name: className,
          course,
          password
        }
      });
      if (error) {
        let message = error.message || "Account नहीं बन पाया।";
        if (error.context) {
          try {
            const body = await error.context.json();
            message = body.error || body.message || message;
          } catch {}
        }
        throw new Error(message);
      }
      if (data?.error || !data?.success) throw new Error(data?.error || "Account creation verify नहीं हुआ।");
      setCreated({ name: name.trim(), email: email.trim().toLowerCase(), password });
      setNotice("✅ Student account बन गया। अब विद्यार्थी सीधे Login कर सकता है।");
      setName(""); setEmail(""); setMobile(""); setPassword("");
      await onCreated?.();
    } catch (err) {
      setNotice(err.message || "Student registration में समस्या हुई।");
    } finally {
      setBusy(false);
    }
  }

  const copyCredentials = async () => {
    if (!created) return;
    const value = `STUDY HUB Student Login\nName: ${created.name}\nEmail: ${created.email}\nTemporary Password: ${created.password}\nLogin: ${window.location.origin}`;
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Login details copy हो गईं। इन्हें विद्यार्थी को सुरक्षित तरीके से दें।");
    } catch {
      setNotice("Copy नहीं हुआ। Login details को सुरक्षित तरीके से विद्यार्थी तक पहुँचाएँ।");
    }
  };

  return (
    <section className="staff-student-register">
      <style>{`
        .staff-student-register{margin:14px 0;padding:14px;border:1px solid rgba(245,190,70,.38);border-radius:16px;background:linear-gradient(135deg,rgba(30,22,49,.96),rgba(12,24,42,.96));box-shadow:0 10px 28px rgba(0,0,0,.18)}
        .ssr-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
        .ssr-head h3{margin:0;color:#ffd778;font-size:15px}.ssr-head p{margin:4px 0 0;color:#cbd5e1;font-size:12px}
        .ssr-toggle{border:1px solid #d6a849;background:linear-gradient(135deg,#f8d77b,#c58b27);color:#20152c;border-radius:10px;padding:8px 12px;font-weight:800}
        .ssr-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:13px}
        .ssr-grid label{display:flex;flex-direction:column;gap:5px;color:#e8e4f2;font-size:12px;font-weight:700}
        .ssr-grid input,.ssr-grid select{width:100%;min-width:0;box-sizing:border-box;border:1px solid rgba(203,213,225,.24);border-radius:9px;background:#101827;color:#fff;padding:10px;font-size:14px}
        .ssr-password{display:flex;gap:6px}.ssr-password input{flex:1;min-width:0}.ssr-password button{border:1px solid #64748b;background:#263449;color:white;border-radius:8px;padding:0 9px}
        .ssr-submit{margin-top:12px;width:100%;border:0;border-radius:10px;padding:11px;background:linear-gradient(100deg,#f6d477,#d59b35);color:#20152c;font-weight:900}
        .ssr-notice{margin:10px 0 0;color:#b9f6d0;font-size:13px;overflow-wrap:anywhere}.ssr-copy{margin-top:8px;border:1px solid #e8bf5c;border-radius:9px;padding:8px 12px;background:#30243b;color:#ffe5a2;font-weight:700}
        .ssr-hint{margin:8px 0 0;color:#aab7ca;font-size:11px;line-height:1.5}
        @media(max-width:520px){.ssr-grid{grid-template-columns:1fr}.ssr-head{align-items:flex-start}.ssr-toggle{white-space:nowrap}}
      `}</style>
      <div className="ssr-head">
        <div><h3>➕ Direct Student Registration</h3><p>Owner/Admin यहीं से Student account बनाएँ</p></div>
        <button type="button" className="ssr-toggle" onClick={() => setOpen(v => !v)}>{open ? "Hide −" : "Add Student ＋"}</button>
      </div>
      {open && <form onSubmit={submit}>
        <div className="ssr-grid">
          <label>Student का पूरा नाम *<input required value={name} onChange={e=>setName(e.target.value)} placeholder="पूरा नाम"/></label>
          <label>Student का Gmail *<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="student@gmail.com" autoCapitalize="none"/></label>
          <label>Mobile Number<input inputMode="numeric" value={mobile} onChange={e=>setMobile(e.target.value.replace(/[^0-9+]/g,"").slice(0,15))} placeholder="Optional"/></label>
          <label>Board *<select value={board} onChange={e=>setBoard(e.target.value)}>{boards.map(x=><option key={x}>{x}</option>)}</select></label>
          <label>Class *<select value={className} onChange={e=>setClassName(e.target.value)}>{classes.map(x=><option key={x}>{x}</option>)}</select></label>
          <label>Course *<select value={course} onChange={e=>setCourse(e.target.value)}>{courses.map(x=><option key={x}>{x}</option>)}</select></label>
          <label style={{gridColumn:"1 / -1"}}>Temporary Password *<span className="ssr-password"><input required minLength={8} type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="कम से कम 8 अक्षर"/><button type="button" onClick={()=>setShowPassword(v=>!v)}>{showPassword?"Hide":"Show"}</button></span></label>
        </div>
        <p className="ssr-hint">अकाउंट verified रहेगा। विद्यार्थी को Gmail और Temporary Password देकर Student Login से प्रवेश कराएँ। Password किसी सार्वजनिक जगह पर साझा न करें।</p>
        <button className="ssr-submit" disabled={busy}>{busy ? "Creating Student Account…" : "✓ Create Student Account"}</button>
      </form>}
      {notice && <p className="ssr-notice" role="status">{notice}</p>}
      {created && <button type="button" className="ssr-copy" onClick={copyCredentials}>📋 Copy Student Login Details</button>}
    </section>
  );
}
