import React from "react";

export default function StudentDashboardBoost({ profile, language = "hi", onBrowse }) {
  const hi = language === "hi";
  const board = profile?.board || "UP Board";
  const className = profile?.class_name || "अपनी कक्षा";
  const course = profile?.course || "";
  const name = (profile?.full_name || "").trim().split(/\\s+/)[0];

  return (
    <section className="sh-student-boost" aria-label={hi ? "स्टडी मटेरियल डैशबोर्ड" : "Study material dashboard"}>
      <style>{`
        .sh-student-boost{margin:16px 0 22px;color:#f8fafc}
        .sh-library-hero{position:relative;overflow:hidden;border:1px solid #c49a42;border-radius:20px;padding:19px;background:radial-gradient(circle at 90% 0%,#55401e66,transparent 38%),linear-gradient(130deg,#101b35,#20213b 58%,#30213b);box-shadow:0 12px 32px #02061744}
        .sh-library-kicker{font-size:10px;letter-spacing:1.5px;font-weight:900;color:#f6d58a}
        .sh-library-title{font-size:clamp(21px,4vw,29px);font-weight:950;line-height:1.2;margin:9px 0}
        .sh-library-sub{font-size:13px;line-height:1.6;color:#dbe4f4;margin:0;max-width:680px}
        .sh-library-meta{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
        .sh-library-chip{border:1px solid #e7c77966;background:#ffffff10;border-radius:30px;padding:7px 11px;font-size:12px;font-weight:800;color:#ffe7ad}
        .sh-library-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:17px}
        .sh-library-actions button{border:1px solid #e7c779;border-radius:12px;padding:11px 15px;background:linear-gradient(135deg,#f7dc99,#d6a63c);color:#211a28;font-weight:950;cursor:pointer}
        .sh-library-actions button.secondary{background:#ffffff12;color:#fff;border-color:#ffffff55}
        .sh-library-shortcuts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:11px}
        .sh-library-shortcut{border:1px solid #ffffff20;border-radius:15px;padding:13px;background:linear-gradient(145deg,#17243d,#1d2941);min-width:0}
        .sh-library-shortcut b{display:block;font-size:13px;color:#fff;margin:5px 0}
        .sh-library-shortcut span{font-size:11px;color:#cbd5e1;line-height:1.45}
        @media(max-width:560px){.sh-library-hero{padding:15px}.sh-library-shortcuts{grid-template-columns:1fr}.sh-library-shortcut{display:flex;align-items:center;gap:11px}.sh-library-shortcut>div{font-size:23px}.sh-library-shortcut b{margin:0 0 3px}}
      `}</style>
      <div className="sh-library-hero">
        <div className="sh-library-kicker">✦ STUDY HUB DIGITAL LIBRARY</div>
        <h2 className="sh-library-title">{hi ? `नमस्ते${name ? `, ${name}` : ""}! आपकी पढ़ाई की सामग्री तैयार है।` : `Welcome${name ? `, ${name}` : ""}! Your study library is ready.`}</h2>
        <p className="sh-library-sub">{hi ? "अपनी कक्षा और बोर्ड के अनुसार Notes, PDF, Formula Sheets, Important Questions और Chapter-wise Study Material खोजें।" : "Find notes, PDFs, formula sheets, important questions and chapter-wise learning resources for your class and board."}</p>
        <div className="sh-library-meta">
          <span className="sh-library-chip">📘 {board}</span>
          <span className="sh-library-chip">🎓 {className}</span>
          {course && <span className="sh-library-chip">🎯 {course}</span>}
        </div>
        <div className="sh-library-actions">
          <button type="button" onClick={onBrowse}>{hi ? "📚 सभी Study Materials देखें" : "📚 Explore study materials"}</button>
          <button type="button" className="secondary" onClick={() => { document.getElementById("study-hub-ai")?.scrollIntoView({behavior:"smooth",block:"start"}); window.dispatchEvent(new Event("studyhub:expand-ai")); }}>{hi ? "🤖 AI से सवाल पूछें" : "🤖 Ask Study AI"}</button>
        </div>
      </div>
      <div className="sh-library-shortcuts" aria-label={hi ? "लाइब्रेरी की सुविधाएँ" : "Library features"}>
        <div className="sh-library-shortcut"><div>📚</div><section><b>{hi ? "Chapter-wise Library" : "Chapter-wise library"}</b><span>{hi ? "Subject से Chapter और फिर Notes तक आसानी से जाएँ।" : "Browse from subject to chapter and notes."}</span></section></div>
        <div className="sh-library-shortcut"><div>🔎</div><section><b>{hi ? "तेज़ खोज और Filter" : "Search and filters"}</b><span>{hi ? "अपने काम की PDF और सामग्री जल्दी खोजें।" : "Find the exact PDF or resource quickly."}</span></section></div>
        <div className="sh-library-shortcut"><div>🔔</div><section><b>{hi ? "नए Material की सूचना" : "New material alerts"}</b><span>{hi ? "नई सामग्री और महत्वपूर्ण अपडेट देखें।" : "Stay updated when new resources arrive."}</span></section></div>
      </div>
    </section>
  );
}
