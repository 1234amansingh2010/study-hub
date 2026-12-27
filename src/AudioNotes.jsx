import React, { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import "./AudioNotes.css";

const BUCKET = "audio-notes";
const MAX_AUDIO = 100 * 1024 * 1024;
const MAX_PDF = 50 * 1024 * 1024;

export default function AudioNotes({ profile, onBack }) {
  const staff = profile?.role === "owner" || profile?.role === "admin";
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [board, setBoard] = useState("UP Board");
  const [className, setClassName] = useState("Class 12");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [relatedMaterialId, setRelatedMaterialId] = useState("");
  const [access, setAccess] = useState("free");
  const [voice, setVoice] = useState("female");
  const [notes, setNotes] = useState("");
  const [pdf, setPdf] = useState(null);
  const [audio, setAudio] = useState(null);
  const [filter, setFilter] = useState("all");

  async function load() {
    setLoading(true); setError("");
    const { data, error: e } = await supabase.from("audio_notes").select("*").eq("status", "published").order("created_at", { ascending: false });
    if (e) setError(e.message);
    else setItems(data || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  function preview() {
    if (!notes.trim()) { setError("पहले Notes Paste करें।"); return; }
    if (!("speechSynthesis" in window)) { setError("इस Browser में Speech Preview उपलब्ध नहीं है।"); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(notes.slice(0, 12000));
    utterance.lang = "hi-IN";
    const voices = window.speechSynthesis.getVoices();
    const hindi = voices.filter(v => /^hi(-|_)/i.test(v.lang));
    const chosen = hindi.find(v => voice === "female" ? /female|woman|charvi/i.test(v.name) : /male|man|satvik/i.test(v.name)) || hindi[voice === "female" ? hindi.length - 1 : 0];
    if (chosen) utterance.voice = chosen;
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
    setNotice("Device Hindi voice से preview शुरू हुआ। यह preview MP3/WAV file नहीं बनाता।");
  }
  function stopPreview() { window.speechSynthesis?.cancel(); }

  async function publish() {
    setError(""); setNotice("");
    if (!staff) return;
    if (!title.trim() || !subject.trim() || !chapter.trim()) { setError("Title, Subject और Chapter भरें।"); return; }
    if (!audio) { setError("Publish करने के लिए तैयार MP3 या WAV audio file चुनें। केवल बोलकर सुनाने वाला preview publish नहीं होता।"); return; }
    const ext = audio.name.split(".").pop().toLowerCase();
    if (!["mp3", "wav"].includes(ext) || audio.size > MAX_AUDIO) { setError("केवल MP3/WAV audio (अधिकतम 100 MB) चुनें।"); return; }
    if (pdf && (pdf.type !== "application/pdf" || pdf.size > MAX_PDF)) { setError("PDF अधिकतम 50 MB की होनी चाहिए।"); return; }
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      const audioPath = "audio/" + id + "." + ext;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(audioPath, audio, { contentType: ext === "mp3" ? "audio/mpeg" : "audio/wav", upsert: false });
      if (upErr) throw upErr;
      let sourcePath = null;
      if (pdf) {
        sourcePath = "sources/" + id + ".pdf";
        const { error: pdfErr } = await supabase.storage.from(BUCKET).upload(sourcePath, pdf, { contentType: "application/pdf", upsert: false });
        if (pdfErr) {
          await supabase.storage.from(BUCKET).remove([audioPath]);
          throw pdfErr;
        }
      }
      const { error: dbErr } = await supabase.from("audio_notes").insert({
        id, title: title.trim(), board, class_name: className, subject: subject.trim(),
        chapter: chapter.trim(), related_material_id: relatedMaterialId.trim() || null, access_tier: access, voice, audio_format: ext,
        storage_path: audioPath, source_pdf_path: sourcePath,
        notes_text: notes.trim() || null, status: "published", created_by: profile.id
      });
      if (dbErr) {
        await supabase.storage.from(BUCKET).remove([audioPath, ...(sourcePath ? [sourcePath] : [])]);
        throw dbErr;
      }
      setTitle(""); setSubject(""); setChapter(""); setRelatedMaterialId(""); setNotes(""); setPdf(null); setAudio(null);
      setNotice("Audio Note publish हो गया।");
      await load();
    } catch (e) { setError(e.message || "Publish असफल रहा।"); }
    finally { setBusy(false); }
  }

  async function play(item) {
    const { data, error: e } = await supabase.storage.from(BUCKET).createSignedUrl(item.storage_path, 3600);
    if (e) { setError(e.message); return; }
    const audioEl = document.getElementById("audio-player");
    if (audioEl) { audioEl.src = data.signedUrl; audioEl.play().catch(() => setError("Play दबाकर Audio चलाएँ।")); }
  }
  async function download(item) {
    const { data, error: e } = await supabase.storage.from(BUCKET).createSignedUrl(item.storage_path, 3600, { download: item.title + "." + item.audio_format });
    if (e) { setError(e.message); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  const visible = items.filter(item => {
    if (staff) return filter === "all" || item.access_tier === filter;
    return true;
  });

  return <main className="audio-notes-page">
    <header className="an-header">
      <button type="button" onClick={onBack}>← Back</button>
      <div><span>STUDY HUB • AUDIO LEARNING</span><h1>🎧 {staff ? "Audio Notes Creator" : "Audio Library"}</h1><p>{staff ? "Owner/Admin Studio" : "अपनी Audio Notes सुनें"}</p></div>
      <button type="button" onClick={load}>↻ Refresh</button>
    </header>
    {error && <p className="an-alert error">{error}</p>}
    {notice && <p className="an-alert">{notice}</p>}
    {staff && <section className="an-panel">
      <h2>नया Audio Note Publish करें</h2>
      <p className="an-hint">Mithi Tiny को इसी पेज में खोलकर Hindi text से Satvik (Male) या Charvi (Female) WAV बनाएँ। फिर WAV डाउनलोड करके नीचे upload करें और Publish करें।</p>
      <div className="an-model-wrap">
        <div className="an-model-heading"><b>🎙️ Mithi Tiny • Hindi AI Voice Studio</b><span>On-device • Satvik / Charvi • WAV</span></div>
        <iframe className="an-model-frame" src="https://oomni-mithi-tiny-demo.static.hf.space/index.html" title="Mithi Tiny Hindi Text to Speech" loading="lazy" allow="autoplay; clipboard-read; clipboard-write" />
        <p className="an-hint">नीचे Notes paste करें और Copy Notes दबाएँ। Mithi Studio में paste करके Male/Female voice चुनें, Speak करें और Download WAV दबाएँ। डाउनलोड हुई WAV फाइल को नीचे upload करें।</p>
        <div className="an-actions"><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(notes); setNotice("Notes copy हो गए। अब Mithi Studio में paste करें।"); } catch { setError("Copy नहीं हुआ। Notes manually copy करें।"); } }} disabled={!notes.trim()}>Copy Notes for Mithi Studio</button><a href="https://oomni-mithi-tiny-demo.static.hf.space/index.html" target="_blank" rel="noreferrer">Open Mithi in new tab ↗</a></div>
      </div>
      <div className="an-grid">
        <label>Audio Title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="जैसे: भौतिकी अध्याय 1"/></label>
        <label>Board<select value={board} onChange={e=>setBoard(e.target.value)}><option>UP Board</option><option>Bihar Board</option><option>CBSE</option><option>JEE</option><option>NEET</option><option>NDA</option><option>CUET</option><option>UPSC</option></select></label>
        <label>Class<input value={className} onChange={e=>setClassName(e.target.value)}/></label>
        <label>Subject<input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Physics"/></label>
        <label>Chapter<input value={chapter} onChange={e=>setChapter(e.target.value)} placeholder="अध्याय का नाम"/></label>\n        <label>Linked Study Material ID (optional)<input value={relatedMaterialId} onChange={e=>setRelatedMaterialId(e.target.value)} placeholder="Premium purchase access link"/></label>
        <label>Access<select value={access} onChange={e=>setAccess(e.target.value)}><option value="free">Free</option><option value="premium">Premium</option></select></label>
        <label>Preview Voice<select value={voice} onChange={e=>setVoice(e.target.value)}><option value="female">Female</option><option value="male">Male</option></select></label>
        <label>Source PDF (optional)<input type="file" accept="application/pdf" onChange={e=>setPdf(e.target.files?.[0] || null)}/></label>
        <label className="an-wide">Notes Paste (copy into Mithi Studio)<textarea value={notes} onChange={e=>setNotes(e.target.value)} rows="5" placeholder="यहाँ Hindi notes paste करें..."/></label>
        <label className="an-wide">Generated Audio File (WAV / MP3)<input type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" onChange={e=>setAudio(e.target.files?.[0] || null)}/></label>
      </div>
      <div className="an-actions"><button type="button" disabled={busy} onClick={publish}>{busy ? "Publishing..." : "Publish Audio Note"}</button></div>
      <p className="an-hint">इस workflow में Mithi Tiny से WAV मिलता है। MP3 export के लिए अलग encoder integration और testing बाकी है।</p>
    </section>}
    <section className="an-panel">
      <div className="an-library-head"><h2>{staff ? "Published Audio Notes" : "Available Audio Notes"}</h2>{staff && <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All</option><option value="free">Free</option><option value="premium">Premium</option></select>}</div>
      {loading ? <p>Loading...</p> : visible.length === 0 ? <p>अभी कोई Audio Note उपलब्ध नहीं है।</p> : <div className="an-list">{visible.map(item=><article className="an-item" key={item.id}><div><b>{item.title}</b><small>{item.board} • {item.class_name} • {item.subject} • {item.chapter}</small><span>{item.access_tier.toUpperCase()} • {item.audio_format.toUpperCase()} • {item.voice}</span></div><div className="an-actions"><button type="button" onClick={()=>play(item)}>▶ Play</button><button type="button" onClick={()=>download(item)}>↓ Download</button></div></article>)}</div>}
      <audio id="audio-player" controls preload="none" />
    </section>
  </main>;
}
