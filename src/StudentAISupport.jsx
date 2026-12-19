import React, { useState } from "react";
import { supabase } from "./lib/supabase";

export default function StudentAISupport() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask(event) {
    event.preventDefault();
    const prompt = question.trim();
    if (!prompt || busy) return;
    if (prompt.length > 2500) { setError("कृपया सवाल 2500 अक्षरों से छोटा रखें।"); return; }
    setQuestion("");
    setError("");
    const next = [...messages, { role: "user", content: prompt }];
    setMessages(next);
    setBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("कृपया दोबारा login करें।");
      const response = await fetch("/api/ai-study-support", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ question: prompt, history: next.slice(-8) })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "AI अभी जवाब नहीं दे पाया।");
      setMessages(current => [...current, { role: "assistant", content: result.answer || "जवाब उपलब्ध नहीं है।" }]);
    } catch (err) {
      setError(err.message || "AI से संपर्क नहीं हो सका।");
    } finally { setBusy(false); }
  }

  return <section className="student-ai-support" style={{ margin: "18px 0", padding: 16, borderRadius: 18, background: "linear-gradient(135deg,#17152b,#25334b)", border: "1px solid #c49a42", color: "#fff" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      <span style={{ fontSize: 28 }}>🤖</span>
      <div><b style={{ fontSize: 19 }}>STUDY HUB AI साथी</b><div style={{ color: "#d9d9e7", fontSize: 12 }}>पढ़ाई से जुड़ा कोई भी सवाल पूछें • हिन्दी और English</div></div>
    </div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0" }}>
      {["इस टॉपिक को आसान भाषा में समझाओ","एक उदाहरण हल करके दिखाओ","मेरे लिए 5 MCQ बनाओ"].map(s => <button type="button" key={s} onClick={() => setQuestion(s)} style={{ border: "1px solid #a88c55", borderRadius: 20, padding: "7px 10px", background: "#ffffff12", color: "white" }}>{s}</button>)}
    </div>
    <div aria-live="polite" style={{ maxHeight: 360, overflowY: "auto", display: "grid", gap: 10 }}>
      {messages.map((m, i) => <div key={i} style={{ justifySelf: m.role === "user" ? "end" : "stretch", maxWidth: "95%", whiteSpace: "pre-wrap", padding: 12, borderRadius: 12, background: m.role === "user" ? "#755a2c" : "#ffffff12", lineHeight: 1.6 }}><b>{m.role === "user" ? "आप" : "AI साथी"}</b><div>{m.content}</div></div>)}
      {busy && <div style={{ color: "#f2d58c" }}>AI जवाब तैयार कर रहा है…</div>}
    </div>
    {error && <p role="alert" style={{ color: "#ffd0d0" }}>{error}</p>}
    <form onSubmit={ask} style={{ display: "flex", gap: 8, marginTop: 14 }}>
      <textarea value={question} onChange={e => setQuestion(e.target.value)} maxLength={2500} rows={2} placeholder="अपना सवाल यहाँ लिखें…" aria-label="अपना सवाल लिखें" style={{ flex: 1, minWidth: 0, resize: "vertical", borderRadius: 10, padding: 11, color: "#17213a" }} />
      <button type="submit" disabled={busy || !question.trim()} style={{ border: 0, borderRadius: 10, padding: "0 15px", background: "#e3c477", color: "#211a28", fontWeight: 900 }}>{busy ? "…" : "पूछें ➤"}</button>
    </form>
    <small style={{ display: "block", marginTop: 8, color: "#cbd5e1" }}>AI के उत्तरों को अपनी किताब और शिक्षक से जाँच लें।</small>
  </section>;
}
