import React, { useMemo, useState } from "react";

const initialSections = [
  { id: 1, heading: "परिचय | Introduction", body: "इस अध्याय का संक्षिप्त परिचय यहाँ लिखें।\nमुख्य अवधारणाएँ और सीखने के उद्देश्य बताएँ।" },
  { id: 2, heading: "मुख्य अवधारणाएँ | Key Concepts", body: "यहाँ विषय की व्याख्या, परिभाषाएँ और उदाहरण लिखें।" },
  { id: 3, heading: "महत्वपूर्ण सूत्र | Important Formulas", body: "सूत्र यहाँ लिखें। हर सूत्र के नीचे प्रतीकों का अर्थ और उपयोग बताएँ।" },
  { id: 4, heading: "हल किए गए उदाहरण | Solved Examples", body: "प्रश्न 1:\nहल: चरण-दर-चरण हल यहाँ लिखें।" },
  { id: 5, heading: "अभ्यास प्रश्न | Practice Questions", body: "1. अपना प्रश्न यहाँ लिखें।\n2. दूसरा प्रश्न यहाँ लिखें।" },
  { id: 6, heading: "त्वरित पुनरावृत्ति | Quick Revision", body: "परीक्षा से पहले दोहराने योग्य मुख्य बिंदु यहाँ लिखें।" }
];

const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

export default function PremiumNotesCreator({ onBack }) {
  const [bookTitle, setBookTitle] = useState("");
  const [subtitle, setSubtitle] = useState("PREMIUM STUDY NOTES");
  const [board, setBoard] = useState("UP Board");
  const [className, setClassName] = useState("Class 12");
  const [subject, setSubject] = useState("Physics");
  const [chapter, setChapter] = useState("");
  const [medium, setMedium] = useState("Hindi + English");
  const [author, setAuthor] = useState("STUDY HUB");
  const [sections, setSections] = useState(initialSections);
  const [activeTab, setActiveTab] = useState("edit");

  const completedSections = useMemo(() => sections.filter(section => section.heading.trim() || section.body.trim()).length, [sections]);

  function updateSection(id, key, value) {
    setSections(current => current.map(section => section.id === id ? { ...section, [key]: value } : section));
  }

  function addSection() {
    setSections(current => [...current, { id: Date.now(), heading: "नया Topic | New Topic", body: "" }]);
  }

  function removeSection(id) {
    setSections(current => current.filter(section => section.id !== id));
  }

  function generatePdf() {
    const title = bookTitle.trim() || chapter.trim() || "Study Notes";
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      window.alert("PDF बनाने के लिए browser में Pop-ups की अनुमति दें।");
      return;
    }

    const contents = sections.map((section, index) => `
      <section class="topic">
        <div class="topic-kicker">TOPIC ${String(index + 1).padStart(2, "0")}</div>
        <h2>${escapeHtml(section.heading)}</h2>
        <div class="topic-body">${escapeHtml(section.body).replace(/\n/g, "<br>")}</div>
      </section>
    `).join("");

    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
<html lang="hi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)} | STUDY HUB</title>
<style>
@page{size:A4;margin:17mm 16mm 18mm}
*{box-sizing:border-box}
body{margin:0;color:#172033;background:#fff;font-family:"Noto Sans Devanagari","Noto Sans",Arial,sans-serif;font-size:11.5pt;line-height:1.72}
.cover{min-height:245mm;display:flex;flex-direction:column;justify-content:space-between;padding:18mm 10mm 12mm;border:2px solid #c49a42;position:relative}
.brand{font-size:13pt;letter-spacing:3px;font-weight:900;color:#8b6720}
.brand span{color:#172033}
.cover-label{display:inline-block;border:1px solid #c49a42;color:#8b6720;padding:5px 12px;letter-spacing:2px;font-size:9pt;font-weight:800}
h1{font-size:32pt;line-height:1.2;margin:18mm 0 5mm;color:#14213d}
.subtitle{font-size:12pt;letter-spacing:3px;color:#9b762d;font-weight:800}
.meta{border-top:1px solid #e6d6b0;padding-top:8mm;display:grid;grid-template-columns:1fr 1fr;gap:7mm}
.meta div{padding:4mm;background:#f8f5ed;border-left:3px solid #c49a42}
.meta small{display:block;color:#7c6a46;font-size:8pt;letter-spacing:1px}
.meta strong{font-size:11pt}
.cover-foot{font-size:9pt;color:#7d8491;letter-spacing:1px}
.contents{page-break-after:always;padding-top:8mm}
.contents h2,.topic h2{color:#172b4d;border-bottom:2px solid #c49a42;padding-bottom:3mm}
.contents li{padding:2mm 0;border-bottom:1px dotted #d6dbe4}
.topic{page-break-inside:avoid;margin:0 0 12mm}
.topic-kicker{font-size:8pt;letter-spacing:2px;color:#9a762e;font-weight:800}
.topic h2{font-size:17pt;margin:2mm 0 5mm}
.topic-body{white-space:normal;overflow-wrap:anywhere}
.footer{margin-top:16mm;border-top:1px solid #e6d6b0;padding-top:4mm;font-size:8pt;color:#7d8491;display:flex;justify-content:space-between}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.topic{break-inside:avoid}}
</style>
</head>
<body>
<div class="cover">
  <div><div class="brand">STUDY <span>HUB</span></div><p class="cover-label">${escapeHtml(subtitle || "PREMIUM STUDY NOTES")}</p>
  <h1>${escapeHtml(title)}</h1><p style="font-size:17pt;color:#64748b">${escapeHtml(subject)} • ${escapeHtml(chapter || "Chapter")}</p></div>
  <div class="meta">
    <div><small>BOARD / COURSE</small><strong>${escapeHtml(board)}</strong></div>
    <div><small>CLASS</small><strong>${escapeHtml(className)}</strong></div>
    <div><small>SUBJECT</small><strong>${escapeHtml(subject)}</strong></div>
    <div><small>MEDIUM</small><strong>${escapeHtml(medium)}</strong></div>
  </div>
  <div class="cover-foot">LEARN • GROW • SUCCEED <span style="float:right">${escapeHtml(author)}</span></div>
</div>
<div class="contents"><h2>विषय सूची | CONTENTS</h2><ol>${sections.map(section => `<li>${escapeHtml(section.heading)}</li>`).join("")}</ol></div>
${contents}
<div class="footer"><span>STUDY HUB • LEARN • GROW • SUCCEED</span><span>${escapeHtml(title)}</span></div>
<script>window.onload=()=>{setTimeout(()=>window.print(),500)};<\/script>
</body></html>`);
    printWindow.document.close();
  }

  return (
    <section className="premium-notes-creator">
      <style>{`
        .premium-notes-creator{color:var(--text,#f5f5f5);padding:clamp(12px,2vw,24px);border:1px solid rgba(207,170,91,.35);border-radius:22px;background:linear-gradient(145deg,rgba(35,28,48,.98),rgba(13,20,35,.98));box-shadow:0 18px 55px rgba(0,0,0,.22)}
        .pnc-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap;margin-bottom:18px}.pnc-eyebrow{color:#e1bd70;font-size:11px;font-weight:900;letter-spacing:2px}.pnc-head h2{margin:6px 0;font-size:clamp(22px,4vw,32px);color:#fff}.pnc-head p{margin:0;color:#c3c8d3;font-size:13px}.pnc-actions{display:flex;gap:8px;flex-wrap:wrap}.pnc-btn{border:1px solid rgba(220,187,115,.45);border-radius:11px;padding:10px 14px;background:#27243a;color:#fff;font-weight:800;cursor:pointer}.pnc-btn.primary{background:linear-gradient(110deg,#d9b56c,#a77a2b);color:#171523;border:0}.pnc-tabs{display:flex;gap:8px;margin:16px 0;flex-wrap:wrap}.pnc-tabs button{padding:9px 15px;border-radius:10px;border:1px solid #51465a;background:#1c2030;color:#eee}.pnc-tabs button.active{background:#d4ad61;color:#171523;border-color:#d4ad61;font-weight:900}.pnc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.pnc-field{display:flex;flex-direction:column;gap:6px}.pnc-field.full{grid-column:1/-1}.pnc-field label{font-size:12px;color:#e7c982;font-weight:800}.pnc-field input,.pnc-field select,.pnc-field textarea{width:100%;min-width:0;border:1px solid #4a4b5d;border-radius:10px;padding:11px;background:#111827;color:#fff;font:inherit}.pnc-field textarea{min-height:120px;resize:vertical;line-height:1.6}.pnc-section{border:1px solid #414153;border-radius:15px;padding:14px;margin-top:12px;background:rgba(255,255,255,.035)}.pnc-section-top{display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:10px}.pnc-section-top strong{color:#f0d28e}.pnc-remove{border:0;background:transparent;color:#ff9d9d;padding:5px;cursor:pointer}.pnc-preview{background:#fff;color:#1b2434;border-radius:14px;padding:clamp(16px,4vw,34px);font-family:"Noto Sans Devanagari","Noto Sans",Arial,sans-serif;line-height:1.7}.pnc-preview-cover{min-height:310px;border:2px solid #c49a42;padding:22px;display:flex;flex-direction:column;justify-content:space-between}.pnc-preview-brand{font-weight:1000;letter-spacing:3px;color:#9a742d}.pnc-preview h1{font-size:30px;color:#17213a;line-height:1.2}.pnc-preview h3{color:#172b4d;border-bottom:2px solid #c49a42;padding-bottom:7px}.pnc-preview-topic{margin-top:24px;break-inside:avoid}.pnc-preview-topic p{white-space:pre-wrap}.pnc-tip{color:#d5d8e1;font-size:12px;margin-top:12px}.pnc-count{color:#d8c28f;font-size:12px;font-weight:800}.pnc-empty{padding:20px;text-align:center;color:#c4c7d1}.pnc-btn:focus-visible,.pnc-field input:focus-visible,.pnc-field textarea:focus-visible{outline:2px solid #e3bd70;outline-offset:2px}
        @media(max-width:640px){.pnc-grid{grid-template-columns:1fr}.pnc-field.full{grid-column:auto}.pnc-actions{width:100%}.pnc-actions .pnc-btn{flex:1}}
      `}</style>
      <div className="pnc-head">
        <div><div className="pnc-eyebrow">✦ OWNER / ADMIN TOOL</div><h2>Premium Notes Creator</h2><p>अपनी सामग्री को व्यवस्थित, branded और printable study book में बदलें।</p></div>
        <div className="pnc-actions"><button className="pnc-btn" type="button" onClick={onBack}>← Back</button><button className="pnc-btn primary" type="button" onClick={generatePdf}>⇩ Generate / Save PDF</button></div>
      </div>
      <div className="pnc-tabs"><button type="button" className={activeTab === "edit" ? "active" : ""} onClick={() => setActiveTab("edit")}>✎ Edit Content</button><button type="button" className={activeTab === "preview" ? "active" : ""} onClick={() => setActiveTab("preview")}>▣ Live Preview</button></div>
      {activeTab === "edit" ? <>
        <div className="pnc-grid">
          <div className="pnc-field"><label>Book / Notes Title</label><input value={bookTitle} onChange={e=>setBookTitle(e.target.value)} placeholder="जैसे: विद्युत आवेश तथा क्षेत्र" /></div>
          <div className="pnc-field"><label>Cover Subtitle</label><input value={subtitle} onChange={e=>setSubtitle(e.target.value)} /></div>
          <div className="pnc-field"><label>Board / Course</label><select value={board} onChange={e=>setBoard(e.target.value)}>{["UP Board","Bihar Board","CBSE","JEE","NEET","NDA","CUET","UPSC"].map(v=><option key={v}>{v}</option>)}</select></div>
          <div className="pnc-field"><label>Class</label><select value={className} onChange={e=>setClassName(e.target.value)}>{["Class 6","Class 7","Class 8","Class 9","Class 10","Class 11","Class 12","12th Pass Out"].map(v=><option key={v}>{v}</option>)}</select></div>
          <div className="pnc-field"><label>Subject</label><input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Physics / गणित / Biology" /></div>
          <div className="pnc-field"><label>Chapter Name / Number</label><input value={chapter} onChange={e=>setChapter(e.target.value)} placeholder="अध्याय 1 – विद्युत आवेश तथा क्षेत्र" /></div>
          <div className="pnc-field"><label>Medium</label><select value={medium} onChange={e=>setMedium(e.target.value)}><option>Hindi</option><option>English</option><option>Hindi + English</option></select></div>
          <div className="pnc-field"><label>Prepared By</label><input value={author} onChange={e=>setAuthor(e.target.value)} /></div>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap",marginTop:22}}><strong>Chapter Content</strong><span className="pnc-count">{completedSections} sections</span></div>
        {sections.map((section,index)=><div className="pnc-section" key={section.id}><div className="pnc-section-top"><strong>SECTION {String(index+1).padStart(2,"0")}</strong><button type="button" className="pnc-remove" onClick={()=>removeSection(section.id)}>Remove</button></div><div className="pnc-field"><label>Section Heading</label><input value={section.heading} onChange={e=>updateSection(section.id,"heading",e.target.value)} /><label>Content (Hindi / English / formulas as text)</label><textarea value={section.body} onChange={e=>updateSection(section.id,"body",e.target.value)} placeholder="यहाँ explanation, formula, examples और questions लिखें..." /></div></div>)}
        <button type="button" className="pnc-btn" style={{marginTop:14}} onClick={addSection}>＋ Add Topic / Section</button>
      </> : <div className="pnc-preview">
        <div className="pnc-preview-cover"><div><div className="pnc-preview-brand">STUDY HUB</div><p style={{color:"#a17b34",letterSpacing:2,fontWeight:900}}>{subtitle}</p><h1>{bookTitle || chapter || "Your Study Notes"}</h1><p>{subject} · {chapter || "Chapter"}</p></div><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>{[["BOARD / COURSE",board],["CLASS",className],["MEDIUM",medium],["PREPARED BY",author]].map(([k,v])=><div key={k} style={{padding:10,background:"#f8f5ed",borderLeft:"3px solid #c49a42"}}><small>{k}</small><br/><strong>{v}</strong></div>)}</div></div>
        <h3>विषय सूची | CONTENTS</h3><ol>{sections.map(s=><li key={s.id}>{s.heading}</li>)}</ol>
        {sections.map((s,i)=><div className="pnc-preview-topic" key={s.id}><small style={{color:"#9a742d",fontWeight:900}}>TOPIC {String(i+1).padStart(2,"0")}</small><h3>{s.heading}</h3><p>{s.body || "Content will appear here."}</p></div>)}
        <div style={{borderTop:"1px solid #e6d6b0",marginTop:28,paddingTop:12,fontSize:12,color:"#7d8491"}}>STUDY HUB · LEARN • GROW • SUCCEED</div>
      </div>}
      <p className="pnc-tip">Tip: Generate / Save PDF दबाने पर browser का Print dialog खुलेगा। वहाँ “Save as PDF” चुनें। PDF बनने के बाद उसे मौजूदा Upload Material form से Study HUB में upload कर सकते हैं।</p>
    </section>
  );
}
