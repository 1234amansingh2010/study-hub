import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./lib/supabase";

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const SAVED_KEY = "studyhub-ai-saved-replies";

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("फ़ाइल पढ़ी नहीं जा सकी।"));
    reader.readAsDataURL(file);
  });
}

export default function StudentAISupport({ profile, language = "hi" }) {
  const hi = language === "hi";
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [expanded, setExpanded] = useState(false);
  const [saved, setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch { return []; }
  });
  const [showSaved, setShowSaved] = useState(false);
  const [aiDataConsent, setAiDataConsent] = useState(false);
  const [thinkingStep, setThinkingStep] = useState(0);
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const listRef = useRef(null);
  const savedKey = useMemo(() => SAVED_KEY + "-" + (profile?.id || "guest"), [profile?.id]);

  useEffect(() => {
    try { setSaved(JSON.parse(localStorage.getItem(savedKey) || "[]")); } catch { setSaved([]); }
  }, [savedKey]);
  useEffect(() => {
    try { localStorage.setItem(savedKey, JSON.stringify(saved.slice(0, 100))); } catch {}
  }, [saved, savedKey]);
  useEffect(() => {
    if (!busy) { setThinkingStep(0); return; }
    const timer = window.setInterval(() => setThinkingStep(v => (v + 1) % 4), 1300);
    return () => window.clearInterval(timer);
  }, [busy]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);
  useEffect(() => {
    const openFull = () => setExpanded(true);
    window.addEventListener("studyhub:expand-ai", openFull);
    return () => window.removeEventListener("studyhub:expand-ai", openFull);
  }, []);
  useEffect(() => {
    if (!expanded) return;
    const onKey = event => { if (event.key === "Escape") setExpanded(false); };
    const onPop = () => setExpanded(false);
    window.history.pushState({ studyHubAI: true }, "");
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
    };
  }, [expanded]);

  async function addFiles(fileList) {
    const incoming = Array.from(fileList || []);
    const allowed = incoming.filter(file => file.type.startsWith("image/") || file.type === "application/pdf");
    if (allowed.length !== incoming.length) setError(hi ? "केवल PDF और फोटो अपलोड कर सकते हैं।" : "Only PDF files and photos are supported.");
    const next = [];
    for (const file of allowed) {
      if (file.size > MAX_FILE_BYTES) { setError(hi ? file.name + " 8 MB से बड़ी है। छोटी फ़ाइल चुनें।" : file.name + " is over 8 MB."); continue; }
      if (attachments.length + next.length >= 4) { setError(hi ? "एक बार में अधिकतम 4 फ़ाइलें जोड़ें।" : "Attach up to 4 files at once."); break; }
      try {
        const data = await fileToBase64(file);
        next.push({ name: file.name, mimeType: file.type, data, preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : "" });
      } catch (e) { setError(e.message); }
    }
    setAttachments(current => [...current, ...next].slice(0, 4));
  }

  function removeAttachment(index) {
    setAttachments(current => {
      const item = current[index];
      if (item?.preview) URL.revokeObjectURL(item.preview);
      return current.filter((_, i) => i !== index);
    });
  }

  async function ask(event) {
    event.preventDefault();
    const prompt = question.trim();
    if ((!prompt && !attachments.length) || busy) return;
    if (!aiDataConsent) { setError(hi ? "AI को सवाल/फ़ाइल भेजने से पहले नीचे सहमति दें।" : "Please consent below before sending your question/files to AI."); return; }
    if (prompt.length > 2500) { setError("कृपया सवाल 2500 अक्षरों से छोटा रखें।"); return; }
    setError("");
    const outgoingFiles = attachments.map(({ name, mimeType, data }) => ({ name, mimeType, data }));
    const visibleUser = { role: "user", content: prompt || (hi ? "इस फ़ाइल को समझाइए।" : "Please explain this attachment."), files: outgoingFiles.map(f => ({ name: f.name, mimeType: f.mimeType })) };
    const next = [...messages, visibleUser];
    setMessages(next);
    setQuestion("");
    setAttachments([]);
    busy && setBusy(false);
    setBusy(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("gemini-ai", {
        body: { mode: "support", question: visibleUser.content, history: next.slice(-4).map(({role,content})=>({role,content})), attachments: outgoingFiles }
      });
      if (invokeError) {
        const detail = await invokeError.context?.json?.().catch(() => null);
        throw new Error(detail?.error || invokeError.message || "AI से संपर्क नहीं हो सका।");
      }
      if (data?.error) throw new Error(data.error);
      setMessages(current => [...current, { role: "assistant", content: data?.answer || "जवाब उपलब्ध नहीं है।" }]);
    } catch (err) {
      const detail = err?.message || "";
      if (/busy|overload|503|429|high demand|unavailable/i.test(detail)) {
        setError(hi ? "अभी AI पर बहुत सवाल आ रहे हैं। आपका सवाल सुरक्षित है—थोड़ी देर बाद फिर भेजें।" : "The AI is receiving many requests right now. Please try again shortly.");
      } else setError(detail || "AI से संपर्क नहीं हो सका।");
    } finally { setBusy(false); }
  }

  function saveReply(message, index) {
    const entry = { id: String(Date.now()) + "-" + index, content: message.content, savedAt: new Date().toISOString() };
    setSaved(current => [entry, ...current].slice(0, 100));
  }
  function isSaved(message) { return saved.some(item => item.content === message.content); }

  const thinkingLabels = hi
    ? ["आपका सवाल पढ़ रहा हूँ…", "सही तरीका खोज रहा हूँ…", "जवाब तैयार कर रहा हूँ…", "एक बार जाँच रहा हूँ…"]
    : ["Reading your question…", "Finding the right approach…", "Preparing an explanation…", "Checking the answer…"];

  if (!expanded) {
    return <button
      type="button"
      className="sh-ai-mini-launcher"
      onClick={() => setExpanded(true)}
      aria-label={hi ? "AI साथी खोलें" : "Open AI study assistant"}
      title={hi ? "AI साथी से पूछें" : "Ask AI Study Assistant"}
    >
      <span className="sh-ai-mini-icon">✦</span>
      <span>{hi ? "AI साथी" : "AI Tutor"}</span>
      <style>{`
        .sh-ai-mini-launcher{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(18px,calc(env(safe-area-inset-bottom) + 12px));z-index:10040;display:inline-flex;align-items:center;gap:7px;min-height:42px;padding:0 13px;border:1px solid #f4d47d;border-radius:999px;background:linear-gradient(135deg,#251b43,#12365a 58%,#174e63);color:#fff7dc;font-size:12px;font-weight:900;letter-spacing:.15px;box-shadow:0 7px 24px #02061788,0 0 16px #d9b64f35;cursor:pointer;-webkit-tap-highlight-color:transparent}
        .sh-ai-mini-launcher:active{transform:scale(.96)}
        .sh-ai-mini-icon{width:23px;height:23px;display:grid;place-items:center;border-radius:50%;background:linear-gradient(135deg,#f8df93,#d69b31);color:#271b31;font-size:14px;box-shadow:0 0 12px #f5c85b66}
        @media(min-width:900px){.sh-ai-mini-launcher{right:24px;bottom:24px}}
        @media(prefers-reduced-motion:reduce){.sh-ai-mini-launcher{transition:none}}
      `}</style>
    </button>;
  }

  return <section className="student-ai-support sh-ai-expanded" style={{ margin: 0, padding: 16, borderRadius: 0, background: "linear-gradient(135deg,#17152b,#25334b)", border: "1px solid #c49a42", color: "#fff" }}>
    <style>{`
      .student-ai-support .sh-ai-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      .student-ai-support .sh-ai-expand{margin-left:auto;border:1px solid #d9bd75;border-radius:10px;padding:8px 11px;background:#ffffff12;color:#fff;font-weight:800}
      .student-ai-support .sh-ai-suggestions{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
      .student-ai-support .sh-ai-suggestions button,.student-ai-support .sh-ai-tool{border:1px solid #a88c55;border-radius:20px;padding:7px 10px;background:#ffffff12;color:white}
      .student-ai-support .sh-ai-messages{height: min(58vh,560px);min-height:260px;max-height:560px;overflow-y:auto;display:flex;flex-direction:column;align-items:stretch;gap:14px;padding:12px 3px;overscroll-behavior:contain;scrollbar-width:thin;scroll-behavior:smooth}
      .student-ai-support .sh-ai-bubble{width:fit-content;max-width:min(88%,760px);min-width:0;padding:12px 14px;border-radius:17px;white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;line-height:1.7;font-size:15px;box-shadow:0 3px 12px #0002}
      .student-ai-support .sh-ai-bubble.user{align-self:flex-end;background:linear-gradient(135deg,#76572a,#9b7436);border-bottom-right-radius:5px}
      .student-ai-support .sh-ai-bubble.assistant{align-self:flex-start;background:#ffffff12;border:1px solid #ffffff24;border-bottom-left-radius:5px}
      .student-ai-support .sh-ai-bubble p{margin:7px 0;white-space:pre-wrap}
      .student-ai-support .sh-ai-bubble .sh-ai-message-text{white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%}
      .student-ai-support .sh-ai-compose{display:flex;gap:8px;align-items:end;margin-top:14px;flex-wrap:wrap}
      .student-ai-support .sh-ai-compose textarea{flex:1;min-width:160px;resize:vertical;border-radius:10px;padding:11px;color:#17213a}
      .student-ai-support .sh-ai-send{border:0;border-radius:10px;padding:12px 15px;background:#e3c477;color:#211a28;font-weight:900}
      .student-ai-support .sh-ai-tools{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
      .student-ai-support .sh-ai-file{display:flex;align-items:center;gap:8px;padding:7px 9px;background:#ffffff12;border:1px solid #ffffff2b;border-radius:10px;font-size:12px;max-width:100%;overflow-wrap:anywhere}
      .student-ai-support .sh-ai-file img{width:38px;height:38px;object-fit:cover;border-radius:7px}
      .student-ai-support .sh-ai-thinking{display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;background:linear-gradient(110deg,#172554,#312e81,#164e63);border:1px solid #c4b5fd55}
      .student-ai-support .sh-ai-orbit{width:40px;height:40px;position:relative;flex:0 0 40px;border:2px solid #ffffff40;border-radius:50%;animation:shAiSpin 2.4s linear infinite}
      .student-ai-support .sh-ai-orbit:before{content:"";position:absolute;width:9px;height:9px;left:1px;top:4px;border-radius:50%;background:#facc15;box-shadow:0 0 12px #facc15}
      .student-ai-support .sh-ai-orbit:after{content:"✦";position:absolute;inset:0;display:grid;place-items:center;color:#fef3c7;font-size:17px}
      .student-ai-support .sh-ai-spark{animation:shAiPulse 1.1s ease-in-out infinite alternate}
      .student-ai-support .sh-ai-saved{border:1px solid #d9bd75;border-radius:12px;padding:10px;margin-top:10px;background:#ffffff0d}
      .student-ai-support.sh-ai-expanded{position:fixed!important;inset:0!important;z-index:10050!important;margin:0!important;width:100%!important;height:100dvh!important;max-height:100dvh!important;overflow:hidden!important;border-radius:0!important;padding:calc(14px + env(safe-area-inset-top)) 12px calc(12px + env(safe-area-inset-bottom))!important;display:flex;flex-direction:column}
      .sh-ai-expanded .sh-ai-messages{flex:1;height:auto;max-height:none;min-height:100px}
      .sh-ai-expanded .sh-ai-bubble{max-width:min(90%,820px)}
      @media(max-width:520px){.student-ai-support .sh-ai-bubble{max-width:92%;font-size:14px;padding:11px 12px}.student-ai-support .sh-ai-messages{height:52vh;min-height:230px}}
      .sh-ai-expanded .sh-ai-compose{flex-shrink:0;display:flex;flex-direction:column;align-items:stretch;padding-bottom:env(safe-area-inset-bottom)}\n      .sh-ai-expanded .sh-ai-compose textarea{width:100%;min-height:76px;box-sizing:border-box;flex:none}\n      .sh-ai-expanded .sh-ai-tools{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}\n      .sh-ai-expanded .sh-ai-tool,.sh-ai-expanded .sh-ai-send{min-height:46px;width:100%;border-radius:12px;font-size:14px}\n      .sh-ai-expanded .sh-ai-tool:focus-visible,.sh-ai-expanded .sh-ai-send:focus-visible{outline:3px solid #facc15;outline-offset:2px}
      @keyframes shAiSpin{to{transform:rotate(360deg)}} @keyframes shAiPulse{from{opacity:.55;transform:scale(.96)}to{opacity:1;transform:scale(1.04)}}
      @media(prefers-reduced-motion:reduce){.student-ai-support .sh-ai-orbit,.student-ai-support .sh-ai-spark{animation:none}}
    `}</style>
    <div className="sh-ai-head">
      <span style={{fontSize:28}}>🤖</span>
      <div><b style={{fontSize:19}}>STUDY HUB AI साथी</b><div style={{color:"#d9d9e7",fontSize:12}}>पढ़ाई से जुड़ा कोई भी सवाल पूछें • हिन्दी और English</div></div>
      <button type="button" className="sh-ai-expand" onClick={() => setExpanded(v=>!v)}>{expanded ? (hi ? "↓ छोटा करें" : "↓ Minimize") : (hi ? "⛶ पूरा खोलें" : "⛶ Expand")}</button>
    </div>
    {showSaved && <div className="sh-ai-saved"><b>⭐ {hi ? "सेव किए गए जवाब" : "Saved answers"}</b>{saved.length ? saved.map(item=><div key={item.id} style={{padding:"8px 0",borderBottom:"1px solid #ffffff20",whiteSpace:"pre-wrap"}}>{item.content}<button type="button" onClick={()=>setSaved(v=>v.filter(x=>x.id!==item.id))} style={{float:"right",background:"transparent",color:"#fecaca",border:0}}>हटाएँ</button></div>) : <p>{hi ? "अभी कोई जवाब सेव नहीं है।" : "No saved answers yet."}</p>}</div>}
    <div ref={listRef} aria-live="polite" className="sh-ai-messages">
      {messages.map((m,i)=><div key={i} className={"sh-ai-bubble "+(m.role==="user"?"user":"assistant")}>
        <b style={{display:"block",fontSize:12,marginBottom:6,color:m.role==="user"?"#fff1c2":"#f5d98d"}}>{m.role==="user"?"आप":"🤖 AI साथी"}</b><div className="sh-ai-message-text">{m.content}</div>
        {m.files?.map(file=><small key={file.name} style={{display:"block",color:"#fde68a"}}>📎 {file.name}</small>)}
        {m.role==="assistant" && <button type="button" onClick={()=>saveReply(m,i)} disabled={isSaved(m)} style={{marginTop:8,border:"1px solid #d9bd75",borderRadius:8,padding:"5px 9px",background:"#ffffff12",color:"#fff"}}>{isSaved(m) ? "✓ सेव है" : "⭐ जवाब सेव करें"}</button>}
      </div>)}
      {busy && <div className="sh-ai-thinking"><div className="sh-ai-orbit"/><div><b className="sh-ai-spark">{thinkingLabels[thinkingStep]}</b><div style={{fontSize:11,color:"#dbeafe",marginTop:3}}>{hi?"थोड़ा समय लग सकता है—आपका जवाब तैयार हो रहा है।":"Please wait while your answer is prepared."}</div></div></div>}
    </div>
    {attachments.length>0 && <div style={{display:"flex",gap:7,flexWrap:"wrap",marginTop:10}}>{attachments.map((file,i)=><div className="sh-ai-file" key={file.name+i}>{file.preview?<img src={file.preview} alt="Photo preview"/>:"📄"}<span>{file.name}</span><button type="button" onClick={()=>removeAttachment(i)} aria-label="Remove file" style={{border:0,background:"transparent",color:"#fecaca"}}>×</button></div>)}</div>}
    {error && <p role="alert" style={{color:"#ffd0d0",fontSize:13}}>{error}</p>}
    <form onSubmit={ask} className="sh-ai-compose">
      <textarea value={question} onChange={e=>setQuestion(e.target.value)} maxLength={2500} rows={expanded?3:2} placeholder={hi?"अपना सवाल लिखें या PDF/फोटो जोड़ें…":"Ask a question or attach a PDF/photo…"} aria-label="अपना सवाल लिखें"/>
      <div className="sh-ai-tools">
        <input ref={fileRef} type="file" accept="application/pdf,image/*" multiple hidden onChange={e=>{addFiles(e.target.files);e.target.value="";}}/>
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={e=>{addFiles(e.target.files);e.target.value="";}}/>
        <button type="button" className="sh-ai-tool" onClick={()=>fileRef.current?.click()} title="PDF या फोटो चुनें">📎 PDF / फोटो</button>
        <button type="button" className="sh-ai-tool" onClick={()=>cameraRef.current?.click()} title="कैमरे से फोटो खींचें">📷 फोटो खींचें</button>
        <button type="submit" className="sh-ai-send" disabled={busy||(!question.trim()&&!attachments.length)}>{busy?"…":"भेजें ➤"}</button>
      </div>
    </form>
    <label style={{display:"flex",alignItems:"flex-start",gap:9,marginTop:10,fontSize:12,lineHeight:1.55,color:"#e2e8f0"}}>
      <input type="checkbox" checked={aiDataConsent} onChange={e=>setAiDataConsent(e.target.checked)} style={{marginTop:3,flex:"0 0 auto"}} />
      <span>{hi ? "मैं समझता/समझती हूँ कि भेजा गया सवाल और चुनी गई PDF/फोटो AI जवाब बनाने के लिए Google Gemini को भेजी जाएगी। मैं पासवर्ड, OTP, पता या निजी दस्तावेज़ साझा नहीं करूँगा/करूँगी।" : "I understand my question and selected PDF/photo will be sent to Google Gemini to generate an AI response. I will not share passwords, OTPs, addresses or private documents."} <a href="/privacy-policy.html" target="_blank" rel="noreferrer" style={{color:"#f5d98d",textDecoration:"underline"}}>{hi ? "Privacy Policy पढ़ें" : "Read Privacy Policy"}</a></span>
    </label>
    <small style={{display:"block",marginTop:8,color:"#cbd5e1"}}>AI के उत्तरों को अपनी किताब और शिक्षक से जाँच लें। PDF/फोटो अधिकतम 8 MB प्रति फ़ाइल; अधिकतम 4 फ़ाइलें।</small>
  </section>;
}
