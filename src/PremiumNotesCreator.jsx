import React, { useEffect, useMemo, useState } from "react";

const DRAFT_KEY = "studyhub-premium-notes-draft-v2";
const starterSections = [
  { id: 1, kind: "Introduction", heading: "परिचय | Introduction", body: "इस अध्याय का संक्षिप्त परिचय यहाँ लिखें।\nमुख्य अवधारणाएँ और सीखने के उद्देश्य बताएँ।", imageUrl: "" },
  { id: 2, kind: "Concept", heading: "मुख्य अवधारणाएँ | Key Concepts", body: "यहाँ विषय की व्याख्या, परिभाषाएँ और उदाहरण लिखें।", imageUrl: "" },
  { id: 3, kind: "Formula", heading: "महत्वपूर्ण सूत्र | Important Formulas", body: "सूत्र यहाँ लिखें। हर सूत्र के नीचे प्रतीकों का अर्थ और उपयोग बताएँ।", imageUrl: "" },
  { id: 4, kind: "Solved Example", heading: "हल किए गए उदाहरण | Solved Examples", body: "प्रश्न 1:\nदिया गया:\nसूत्र:\nहल: चरण-दर-चरण हल यहाँ लिखें।\nअंतिम उत्तर:", imageUrl: "" },
  { id: 5, kind: "Practice", heading: "अभ्यास प्रश्न | Practice Questions", body: "1. अपना प्रश्न यहाँ लिखें।\n2. दूसरा प्रश्न यहाँ लिखें।", imageUrl: "" },
  { id: 6, kind: "Revision", heading: "त्वरित पुनरावृत्ति | Quick Revision", body: "परीक्षा से पहले दोहराने योग्य मुख्य बिंदु यहाँ लिखें।", imageUrl: "" }
];

const snippets = [
  ["²", "²"], ["√", "√"], ["π", "π"], ["Δ", "Δ"], ["→", "→"], ["×", "×"], ["÷", "÷"], ["≈", "≈"],
  ["अंश/हर", "अंश / हर = ______"], ["समीकरण", "दिया गया:\nसूत्र:\nहल:\nअतः उत्तर = ______"]
];
const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const safeImageUrl = value => /^https?:\/\//i.test(String(value || "").trim()) ? String(value).trim() : "";

function loadDraft() {
  try {
    const saved = localStorage.getItem(DRAFT_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch { return null; }
}

export default function PremiumNotesCreator({ onBack }) {
  const draft = useMemo(() => loadDraft(), []);
  const [bookTitle, setBookTitle] = useState(draft?.bookTitle || "");
  const [subtitle, setSubtitle] = useState(draft?.subtitle || "PREMIUM STUDY NOTES");
  const [board, setBoard] = useState(draft?.board || "UP Board");
  const [className, setClassName] = useState(draft?.className || "Class 12");
  const [subject, setSubject] = useState(draft?.subject || "Physics");
  const [chapter, setChapter] = useState(draft?.chapter || "");
  const [medium, setMedium] = useState(draft?.medium || "Hindi");
  const [author, setAuthor] = useState(draft?.author || "STUDY HUB");
  const [sections, setSections] = useState(draft?.sections?.length ? draft.sections : starterSections);
  const [activeTab, setActiveTab] = useState("edit");
  const [activeSectionId, setActiveSectionId] = useState((draft?.sections?.[0]?.id) || 1);
  const [saveState, setSaveState] = useState("saved");
  const [importMessage, setImportMessage] = useState("");

  useEffect(() => {
    setSaveState("saving");
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ bookTitle, subtitle, board, className, subject, chapter, medium, author, sections }));
        setSaveState("saved");
      } catch {
        setSaveState("not saved");
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [bookTitle, subtitle, board, className, subject, chapter, medium, author, sections]);

  const completedSections = sections.filter(s => s.heading.trim() || s.body.trim()).length;
  const activeSection = sections.find(s => s.id === activeSectionId) || sections[0];

  function updateSection(id, key, value) {
    setSections(current => current.map(s => s.id === id ? { ...s, [key]: value } : s));
  }
  function addSection(kind = "Topic") {
    const presets = {
      "Formula": ["महत्वपूर्ण सूत्र | Important Formulas", "सूत्र:\nजहाँ:\nउपयोग:"],
      "Solved Example": ["हल किया गया उदाहरण | Solved Example", "प्रश्न:\nदिया गया:\nसूत्र:\nहल:\nअंतिम उत्तर:"],
      "Practice": ["अभ्यास प्रश्न | Practice Questions", "1. प्रश्न लिखें।\n2. प्रश्न लिखें।\nउत्तर / संकेत:"],
      "Table": ["तुलना तालिका | Comparison Table", "बिंदु 1  |  विवरण 1\nबिंदु 2  |  विवरण 2\nबिंदु 3  |  विवरण 3"],
      "Diagram": ["चित्र एवं व्याख्या | Diagram & Explanation", "चित्र का URL नीचे जोड़ें।\nचित्र के मुख्य भाग और उनका कार्य समझाएँ।"],
      "Revision": ["त्वरित पुनरावृत्ति | Quick Revision", "• मुख्य बिंदु 1\n• मुख्य बिंदु 2\n• मुख्य बिंदु 3"]
    };
    const preset = presets[kind] || ["नया Topic | New Topic", ""];
    const next = { id: Date.now() + Math.random(), kind, heading: preset[0], body: preset[1], imageUrl: "" };
    setSections(current => [...current, next]);
    setActiveSectionId(next.id);
  }
  function removeSection(id) {
    setSections(current => {
      const next = current.filter(s => s.id !== id);
      if (activeSectionId === id && next[0]) setActiveSectionId(next[0].id);
      return next;
    });
  }
  function insertText(text) {
    if (!activeSection) return;
    updateSection(activeSection.id, "body", (activeSection.body ? activeSection.body + "\n" : "") + text);
  }
  function resetDraft() {
    if (!window.confirm("क्या आप इस Notes Draft को साफ करके नया शुरू करना चाहते हैं?")) return;
    localStorage.removeItem(DRAFT_KEY);
    setBookTitle(""); setSubtitle("PREMIUM STUDY NOTES"); setBoard("UP Board"); setClassName("Class 12");
    setSubject("Physics"); setChapter(""); setMedium("Hindi"); setAuthor("STUDY HUB");
    setSections(starterSections); setActiveSectionId(starterSections[0].id);
  }
  async function importText(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setImportMessage("Text file 2 MB से छोटी होनी चाहिए।"); return; }
    const text = await file.text();
    const chunks = text.split(/\n(?=#{1,3}\s|\[SECTION\])/).map(x => x.trim()).filter(Boolean);
    const imported = chunks.length ? chunks : [text.trim()];
    const importedSections = imported.map((chunk, i) => {
      const lines = chunk.split("\n");
      const heading = lines[0].replace(/^#{1,3}\s*/, "").replace(/^\[SECTION\]\s*/i, "").trim() || `Imported Topic ${i + 1}`;
      return { id: Date.now() + i, kind: "Imported", heading, body: lines.slice(1).join("\n") || chunk, imageUrl: "" };
    });
    setSections(importedSections);
    setActiveSectionId(importedSections[0]?.id);
    setImportMessage(`${imported.length} section import हुए। Preview जाँचें।`);
    event.target.value = "";
  }

  function generatePdf() {
    if (!bookTitle.trim() && !chapter.trim()) {
      window.alert("पहले Notes का Title या Chapter Name लिखें।");
      return;
    }
    if (!sections.some(s => s.heading.trim() || s.body.trim())) {
      window.alert("कम से कम एक Topic में Content लिखें।");
      return;
    }
    const title = bookTitle.trim() || chapter.trim() || "Study Notes";
    const printWindow = window.open("", "_blank");
    if (!printWindow) { window.alert("PDF बनाने के लिए Browser में Pop-ups की अनुमति दें।"); return; }
    const contents = sections.map((s, i) => `<li>${escapeHtml(s.heading || `Topic ${i + 1}`)}</li>`).join("");
    const pages = sections.map((s, i) => `
      <section class="topic">
        <div class="topic-kicker">STUDY HUB • TOPIC ${String(i + 1).padStart(2, "0")}</div>
        <h2>${escapeHtml(s.heading)}</h2>
        <div class="topic-body">${escapeHtml(s.body).replace(/\n/g, "<br>")}</div>
        ${safeImageUrl(s.imageUrl) ? `<figure><img src="${escapeHtml(safeImageUrl(s.imageUrl))}" alt="${escapeHtml(s.heading)}"><figcaption>चित्र • ${escapeHtml(s.heading)}</figcaption></figure>` : ""}
      </section>`).join("");
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} | STUDY HUB</title>
<style>
@page{size:A4;margin:17mm 16mm 19mm}*{box-sizing:border-box}body{margin:0;color:#172033;background:#fff;font-family:"Noto Sans Devanagari","Noto Sans",Arial,sans-serif;font-size:11.5pt;line-height:1.72}
.cover{min-height:250mm;display:flex;flex-direction:column;justify-content:space-between;padding:18mm 10mm 12mm;border:2px solid #c49a42}.brand{font-size:14pt;letter-spacing:3px;font-weight:900;color:#8b6720}.brand span{color:#172033}.cover-label{display:inline-block;border:1px solid #c49a42;color:#8b6720;padding:5px 12px;letter-spacing:2px;font-size:9pt;font-weight:800}h1{font-size:32pt;line-height:1.2;margin:18mm 0 5mm;color:#14213d}.meta{border-top:1px solid #e6d6b0;padding-top:8mm;display:grid;grid-template-columns:1fr 1fr;gap:7mm}.meta div{padding:4mm;background:#f8f5ed;border-left:3px solid #c49a42}.meta small{display:block;color:#7c6a46;font-size:8pt;letter-spacing:1px}.contents{page-break-after:always;padding-top:8mm}.contents h2,.topic h2{color:#172b4d;border-bottom:2px solid #c49a42;padding-bottom:3mm}.contents li{padding:2mm 0;border-bottom:1px dotted #d6dbe4}.topic{margin:0 0 12mm;break-inside:auto}.topic-kicker{font-size:8pt;letter-spacing:2px;color:#9a762e;font-weight:800}.topic h2{font-size:17pt;margin:2mm 0 5mm}.topic-body{overflow-wrap:anywhere}.topic figure{margin:8mm auto;text-align:center;break-inside:avoid}.topic img{max-width:100%;max-height:150mm;object-fit:contain}.topic figcaption{font-size:9pt;color:#6b7280}.footer{margin-top:16mm;border-top:1px solid #e6d6b0;padding-top:4mm;font-size:8pt;color:#7d8491;display:flex;justify-content:space-between}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="cover"><div><div class="brand">STUDY <span>HUB</span></div><p class="cover-label">${escapeHtml(subtitle || "PREMIUM STUDY NOTES")}</p><h1>${escapeHtml(title)}</h1><p style="font-size:17pt;color:#64748b">${escapeHtml(subject)} • ${escapeHtml(chapter || "Chapter")}</p></div>
<div class="meta"><div><small>BOARD / COURSE</small><strong>${escapeHtml(board)}</strong></div><div><small>CLASS</small><strong>${escapeHtml(className)}</strong></div><div><small>SUBJECT</small><strong>${escapeHtml(subject)}</strong></div><div><small>MEDIUM</small><strong>${escapeHtml(medium)}</strong></div></div><div style="font-size:9pt;color:#7d8491">LEARN • GROW • SUCCEED <span style="float:right">${escapeHtml(author)}</span></div></div>
<div class="contents"><h2>विषय सूची | CONTENTS</h2><ol>${contents}</ol></div>${pages}<div class="footer"><span>STUDY HUB • LEARN • GROW • SUCCEED</span><span>${escapeHtml(title)}</span></div>
<script>window.onload=()=>{setTimeout(()=>window.print(),700)};<\/script></body></html>`);
    printWindow.document.close();
  }

  return <section className="premium-notes-creator">
    <style>{`
      .premium-notes-creator{color:var(--text,#f5f5f5);padding:clamp(12px,2vw,24px);border:1px solid rgba(207,170,91,.35);border-radius:22px;background:linear-gradient(145deg,#231c30,#0d1423);box-shadow:0 18px 55px rgba(0,0,0,.22)}
      .pnc-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap;margin-bottom:16px}.pnc-eyebrow{color:#e1bd70;font-size:11px;font-weight:900;letter-spacing:2px}.pnc-head h2{margin:6px 0;font-size:clamp(22px,4vw,32px);color:#fff}.pnc-head p{margin:0;color:#c3c8d3;font-size:13px}.pnc-actions,.pnc-tabs,.pnc-toolbar{display:flex;gap:8px;flex-wrap:wrap}.pnc-btn{border:1px solid rgba(220,187,115,.45);border-radius:11px;padding:10px 13px;background:#27243a;color:#fff;font-weight:800;cursor:pointer}.pnc-btn.primary{background:linear-gradient(110deg,#d9b56c,#a77a2b);color:#171523;border:0}.pnc-btn:disabled{opacity:.5}.pnc-tabs{margin:16px 0}.pnc-tabs button{padding:9px 15px;border-radius:10px;border:1px solid #51465a;background:#1c2030;color:#eee}.pnc-tabs button.active{background:#d4ad61;color:#171523;border-color:#d4ad61;font-weight:900}.pnc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.pnc-field{display:flex;flex-direction:column;gap:6px}.pnc-field.full{grid-column:1/-1}.pnc-field label{font-size:12px;color:#e7c982;font-weight:800}.pnc-field input,.pnc-field select,.pnc-field textarea{width:100%;min-width:0;border:1px solid #4a4b5d;border-radius:10px;padding:11px;background:#111827;color:#fff;font:inherit}.pnc-field textarea{min-height:135px;resize:vertical;line-height:1.65}.pnc-section{border:1px solid #414153;border-radius:15px;padding:14px;margin-top:12px;background:rgba(255,255,255,.035)}.pnc-section-top{display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:10px;flex-wrap:wrap}.pnc-section-top strong{color:#f0d28e}.pnc-remove{border:0;background:transparent;color:#ff9d9d;padding:5px;cursor:pointer}.pnc-toolbar{margin:10px 0}.pnc-toolbar button{border:1px solid #665b70;border-radius:8px;background:#25243a;color:#f5e5bd;padding:7px 10px;cursor:pointer;font-weight:700}.pnc-preview{background:#fff;color:#1b2434;border-radius:14px;padding:clamp(16px,4vw,34px);font-family:"Noto Sans Devanagari","Noto Sans",Arial,sans-serif;line-height:1.7}.pnc-preview-cover{min-height:310px;border:2px solid #c49a42;padding:22px;display:flex;flex-direction:column;justify-content:space-between}.pnc-preview-brand{font-weight:1000;letter-spacing:3px;color:#9a742d}.pnc-preview h1{font-size:30px;color:#17213a;line-height:1.2}.pnc-preview h3{color:#172b4d;border-bottom:2px solid #c49a42;padding-bottom:7px}.pnc-preview-topic{margin-top:24px;break-inside:avoid}.pnc-preview-topic p{white-space:pre-wrap;overflow-wrap:anywhere}.pnc-preview-topic img{max-width:100%;max-height:280px;object-fit:contain}.pnc-tip{color:#d5d8e1;font-size:12px;margin-top:12px}.pnc-count{color:#d8c28f;font-size:12px;font-weight:800}.pnc-muted{font-size:12px;color:#c8cbd5}.pnc-status{font-size:12px;color:#e6cc8f}.pnc-toolbar button:focus-visible,.pnc-btn:focus-visible,.pnc-field input:focus-visible,.pnc-field textarea:focus-visible{outline:2px solid #e3bd70;outline-offset:2px}
      @media(max-width:640px){.pnc-grid{grid-template-columns:1fr}.pnc-field.full{grid-column:auto}.pnc-actions{width:100%}.pnc-actions .pnc-btn{flex:1}.pnc-btn{font-size:12px}.pnc-section{padding:10px}}
    `}</style>
    <div className="pnc-head"><div><div className="pnc-eyebrow">✦ OWNER / ADMIN TOOL</div><h2>Premium Notes Creator</h2><p>आसान steps में branded study book तैयार करें। Draft अपने आप इसी device पर save होता रहेगा।</p><div className="pnc-status">Draft: {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Auto-saved ✓" : "Save नहीं हो पाया"}</div></div>
      <div className="pnc-actions"><button className="pnc-btn" type="button" onClick={onBack}>← Back</button><button className="pnc-btn primary" type="button" onClick={generatePdf}>⇩ Generate PDF</button></div>
    </div>
    <div className="pnc-tabs"><button type="button" className={activeTab === "edit" ? "active" : ""} onClick={() => setActiveTab("edit")}>1. Content लिखें</button><button type="button" className={activeTab === "preview" ? "active" : ""} onClick={() => setActiveTab("preview")}>2. Preview देखें</button></div>
    {activeTab === "edit" ? <>
      <div className="pnc-grid">
        <div className="pnc-field"><label>Notes का नाम / Book Title *</label><input value={bookTitle} onChange={e=>setBookTitle(e.target.value)} placeholder="जैसे: विद्युत आवेश तथा क्षेत्र" /></div>
        <div className="pnc-field"><label>Cover पर छोटा नाम</label><input value={subtitle} onChange={e=>setSubtitle(e.target.value)} /></div>
        <div className="pnc-field"><label>Board / Course</label><select value={board} onChange={e=>setBoard(e.target.value)}>{["UP Board","Bihar Board","CBSE","JEE","NEET","NDA","CUET","UPSC"].map(v=><option key={v}>{v}</option>)}</select></div>
        <div className="pnc-field"><label>Class</label><select value={className} onChange={e=>setClassName(e.target.value)}>{["Class 6","Class 7","Class 8","Class 9","Class 10","Class 11","Class 12","12th Pass Out"].map(v=><option key={v}>{v}</option>)}</select></div>
        <div className="pnc-field"><label>Subject</label><input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Physics / गणित / Biology" /></div>
        <div className="pnc-field"><label>Chapter का नाम और नंबर</label><input value={chapter} onChange={e=>setChapter(e.target.value)} placeholder="अध्याय 1 – विद्युत आवेश तथा क्षेत्र" /></div>
        <div className="pnc-field"><label>भाषा / Medium</label><select value={medium} onChange={e=>setMedium(e.target.value)}><option>Hindi</option><option>English</option><option>Hindi + English</option></select></div>
        <div className="pnc-field"><label>Prepared By</label><input value={author} onChange={e=>setAuthor(e.target.value)} /></div>
      </div>
      <div className="pnc-section">
        <strong style={{color:"#f0d28e"}}>⚡ आसान Content Tools</strong>
        <p className="pnc-muted">पहले नीचे किसी Topic को चुनें, फिर shortcut दबाएँ।</p>
        <div className="pnc-toolbar">{snippets.map(([label,value])=><button type="button" key={label} onClick={()=>insertText(value)}>{label}</button>)}</div>
        <div className="pnc-toolbar">
          {["Formula","Solved Example","Practice","Table","Diagram","Revision"].map(kind=><button type="button" key={kind} onClick={()=>addSection(kind)}>＋ {kind}</button>)}
        </div>
        <label className="pnc-btn" style={{display:"inline-flex",alignItems:"center",gap:8,cursor:"pointer"}}>⇧ Import .TXT File<input type="file" accept=".txt,text/plain" onChange={importText} style={{display:"none"}} /></label>
        {importMessage && <p className="pnc-status">{importMessage}</p>}
        <p className="pnc-muted">TXT में हर नए Topic की शुरुआत # Heading से करें। इससे अलग-अलग Sections बनेंगे।</p>
      </div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap",marginTop:20}}><strong>Chapter Content</strong><span className="pnc-count">{completedSections} Sections</span></div>
      {sections.map((s,i)=><div className="pnc-section" key={s.id} style={{borderColor:activeSectionId===s.id?"#c49a42":"#414153"}}>
        <div className="pnc-section-top"><button type="button" className="pnc-btn" onClick={()=>setActiveSectionId(s.id)}>✎ {String(i+1).padStart(2,"0")} · {s.kind || "Topic"}</button><button type="button" className="pnc-remove" onClick={()=>removeSection(s.id)}>Remove</button></div>
        <div className="pnc-field"><label>Topic Heading</label><input value={s.heading} onFocus={()=>setActiveSectionId(s.id)} onChange={e=>updateSection(s.id,"heading",e.target.value)} /><label>इस Topic की पूरी जानकारी लिखें</label><textarea value={s.body} onFocus={()=>setActiveSectionId(s.id)} onChange={e=>updateSection(s.id,"body",e.target.value)} placeholder="परिभाषा, explanation, formula, solved example या questions यहाँ लिखें..." />
          <label>Diagram / Image URL (वैकल्पिक)</label><input value={s.imageUrl || ""} onFocus={()=>setActiveSectionId(s.id)} onChange={e=>updateSection(s.id,"imageUrl",e.target.value)} placeholder="https://... (public image link)" />
          {s.imageUrl && safeImageUrl(s.imageUrl) && <img src={safeImageUrl(s.imageUrl)} alt="Topic illustration preview" style={{maxWidth:"100%",maxHeight:150,objectFit:"contain",borderRadius:8}} />}
        </div>
      </div>)}
      <div className="pnc-actions" style={{marginTop:14}}><button type="button" className="pnc-btn" onClick={()=>addSection("Topic")}>＋ नया Topic जोड़ें</button><button type="button" className="pnc-btn" onClick={resetDraft}>↺ नया Draft शुरू करें</button></div>
    </> : <div className="pnc-preview">
      <div className="pnc-preview-cover"><div><div className="pnc-preview-brand">STUDY HUB</div><p style={{color:"#a17b34",letterSpacing:2,fontWeight:900}}>{subtitle}</p><h1>{bookTitle || chapter || "Your Study Notes"}</h1><p>{subject} · {chapter || "Chapter"}</p></div><div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>{[["BOARD / COURSE",board],["CLASS",className],["MEDIUM",medium],["PREPARED BY",author]].map(([k,v])=><div key={k} style={{padding:10,background:"#f8f5ed",borderLeft:"3px solid #c49a42"}}><small>{k}</small><br/><strong>{v}</strong></div>)}</div></div>
      <h3>विषय सूची | CONTENTS</h3><ol>{sections.map(s=><li key={s.id}>{s.heading}</li>)}</ol>
      {sections.map((s,i)=><div className="pnc-preview-topic" key={s.id}><small style={{color:"#9a742d",fontWeight:900}}>TOPIC {String(i+1).padStart(2,"0")}</small><h3>{s.heading}</h3><p>{s.body}</p>{safeImageUrl(s.imageUrl) && <img src={safeImageUrl(s.imageUrl)} alt={s.heading} />}</div>)}
      <div style={{borderTop:"1px solid #e6d6b0",marginTop:28,paddingTop:12,fontSize:12,color:"#7d8491"}}>STUDY HUB · LEARN • GROW • SUCCEED</div>
    </div>}
    <p className="pnc-tip">PDF बनाने के बाद Print dialog में <b>Save as PDF</b> चुनें। फिर Owner Dashboard → Upload Material में वही PDF चुनकर सामान्य तरीके से Publish करें। Premium / Free और Download Permission वहीं सेट होगी। Draft इसी browser/device में auto-save होता है; दूसरे device पर अपने आप नहीं आएगा।</p>
  </section>;
}
