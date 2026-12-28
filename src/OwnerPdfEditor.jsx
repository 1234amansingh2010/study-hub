import React, { useEffect, useRef, useState } from "react";

const PDF_LIB_URL = "https://esm.sh/pdf-lib@1.17.1";
const PDF_JS_URL = "https://esm.sh/pdfjs-dist@4.10.38/build/pdf.mjs";
const PDF_JS_WORKER_URL = "https://esm.sh/pdfjs-dist@4.10.38/build/pdf.worker.mjs";

export default function OwnerPdfEditor({ item, supabase, onClose, onSaved }) {
  const [pdfLib, setPdfLib] = useState(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pageNumber, setPageNumber] = useState("1");
  const [oldWord, setOldWord] = useState("");
  const [newWord, setNewWord] = useState("");
  const [x, setX] = useState("50");
  const [y, setY] = useState("650");
  const [boxWidth, setBoxWidth] = useState("180");
  const [boxHeight, setBoxHeight] = useState("28");
  const [fontSize, setFontSize] = useState("12");
  const [fontFile, setFontFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [pageCount, setPageCount] = useState(0);
  const [pageSize, setPageSize] = useState(null);
  const canvasRef = useRef(null);

  const currentPage = Math.max(1, Math.min(Number(pageNumber) || 1, pageCount || 1));

  useEffect(() => {
    let active = true;
    let localUrl = "";
    (async () => {
      try {
        setBusy(true);
        const path = String(item.file_url || "");
        if (!/\.pdf($|[?#])/i.test(path)) throw new Error("यह PDF फ़ाइल नहीं लगती। अभी Editor केवल PDF फ़ाइलों के लिए उपलब्ध है।");
        const [{ data, error: signedError }, lib] = await Promise.all([
          supabase.storage.from("study-materials").createSignedUrl(path, 120),
          import(/* @vite-ignore */ PDF_LIB_URL)
        ]);
        if (signedError || !data?.signedUrl) throw signedError || new Error("PDF खोलने का सुरक्षित लिंक नहीं मिला।");
        const response = await fetch(data.signedUrl);
        if (!response.ok) throw new Error("PDF डाउनलोड नहीं हो सकी। कृपया दोबारा कोशिश करें।");
        const bytes = await response.arrayBuffer();
        const doc = await lib.PDFDocument.load(bytes);
        if (!active) return;
        setPdfLib(lib);
        setPdfDoc(doc);
        setPageCount(doc.getPageCount());
        const first = doc.getPage(0);
        const size = first.getSize();
        setPageSize(size);
        setY(String(Math.max(30, Math.round(size.height - 100))));
        const saved = await doc.save();
        localUrl = URL.createObjectURL(new Blob([saved], { type: "application/pdf" }));
        setPreviewUrl(localUrl);
        setError("");
      } catch (e) {
        if (active) setError(e?.message || "PDF Editor खुल नहीं पाया।");
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => {
      active = false;
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [item.id, item.file_url, supabase]);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    if (!previewUrl || !canvasRef.current) return;
    let cancelled = false;
    let renderTask;
    (async () => {
      try {
        const pdfjs = await import(/* @vite-ignore */ PDF_JS_URL);
        pdfjs.GlobalWorkerOptions.workerSrc = PDF_JS_WORKER_URL;
        const response = await fetch(previewUrl);
        const data = await response.arrayBuffer();
        const loadingTask = pdfjs.getDocument({ data });
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(Math.max(1, Math.min(Number(pageNumber) || 1, pdf.numPages)));
        if (cancelled || !canvasRef.current) return;
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(1.6, Math.max(0.65, 720 / base.width));
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = "100%";
        canvas.style.height = "auto";
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        renderTask = page.render({ canvasContext: context, viewport });
        await renderTask.promise;
      } catch (e) {
        if (!cancelled) setError("PDF Preview render नहीं हो पाया: " + (e?.message || "कृपया दोबारा खोलें।"));
      }
    })();
    return () => { cancelled = true; try { renderTask?.cancel(); } catch {} };
  }, [previewUrl, pageNumber]);

  async function refreshPreview(doc = pdfDoc) {
    if (!doc) return;
    const bytes = await doc.save();
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    setPreviewUrl(previous => {
      if (previous) URL.revokeObjectURL(previous);
      return url;
    });
    setPageCount(doc.getPageCount());
    const safePage = Math.min(currentPage, doc.getPageCount());
    setPageNumber(String(Math.max(1, safePage)));
    if (doc.getPageCount()) setPageSize(doc.getPage(safePage - 1).getSize());
  }

  async function replaceWord() {
    if (!pdfDoc || !pdfLib) return;
    const replacement = newWord.trim();
    if (!replacement) { setError("नया सही शब्द लिखें।"); return; }
    const pageIndex = currentPage - 1;
    const page = pdfDoc.getPage(pageIndex);
    const px = Number(x), py = Number(y), width = Number(boxWidth), height = Number(boxHeight), size = Number(fontSize);
    if (![px, py, width, height, size].every(Number.isFinite) || width <= 0 || height <= 0 || size <= 0) {
      setError("X, Y, Box Width, Box Height और Font Size की सही संख्या भरें।"); return;
    }
    if (px < 0 || py < 0 || px + width > page.getWidth() || py + height > page.getHeight()) {
      setError("दिए गए X/Y और Box का आकार PDF पेज की सीमा के अंदर रखें।"); return;
    }
    try {
      const { rgb, StandardFonts } = pdfLib;
      const needsHindi = Array.from(replacement).some(ch => ch.charCodeAt(0) >= 0x0900 && ch.charCodeAt(0) <= 0x097F);
      let font;
      if (fontFile) {
        const fontkitModule = await import(/* @vite-ignore */ "https://esm.sh/@pdf-lib/fontkit@1.1.1");
        pdfDoc.registerFontkit(fontkitModule.default || fontkitModule);
        font = await pdfDoc.embedFont(await fontFile.arrayBuffer(), { subset: true });
      } else if (needsHindi) {
        throw new Error("Hindi शब्द के लिए Devanagari TTF/OTF Font फ़ाइल चुनें, तभी अक्षर सही दिखेंगे।");
      } else {
        font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      }
      page.drawRectangle({ x: px, y: py, width, height, color: rgb(1, 1, 1), borderColor: rgb(1, 1, 1), borderWidth: 0 });
      page.drawText(replacement, { x: px + 3, y: py + Math.max(2, (height - size) / 2), size, font, color: rgb(0, 0, 0), maxWidth: Math.max(1, width - 6) });
      setNotice(oldWord.trim()
        ? "सुधार Preview में लगाया गया है। पुराने शब्द की जगह सफेद बॉक्स और नया शब्द रखा गया है।"
        : "नया Text Preview में जोड़ दिया गया है।");
      setError("");
      await refreshPreview();
    } catch (e) { setError(e?.message || "Text जोड़ने में समस्या हुई।"); }
  }

  async function deletePage() {
    if (!pdfDoc) return;
    if (pdfDoc.getPageCount() <= 1) { setError("PDF में कम-से-कम एक पेज रहना जरूरी है।"); return; }
    if (!window.confirm("क्या PDF का पेज " + currentPage + " हटाना चाहते हैं?")) return;
    pdfDoc.removePage(currentPage - 1);
    setNotice("पेज हटाया गया। Save Changes दबाने पर PDF अपडेट होगी।");
    setError("");
    await refreshPreview();
  }

  async function savePdf() {
    if (!pdfDoc || !supabase || saving) return;
    try {
      setSaving(true); setError(""); setNotice("PDF सेव हो रही है…");
      const bytes = await pdfDoc.save();
      const { error: uploadError } = await supabase.storage.from("study-materials").upload(
        item.file_url,
        new Blob([bytes], { type: "application/pdf" }),
        { contentType: "application/pdf", upsert: true, cacheControl: "0" }
      );
      if (uploadError) throw uploadError;
      await onSaved?.(item);
      setNotice("सफलता! उसी Material की PDF वेबसाइट पर अपडेट हो गई है।");
    } catch (e) {
      setError("PDF सेव नहीं हुई: " + (e?.message || "Storage Permission जाँचें।"));
      setNotice("");
    } finally { setSaving(false); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Owner PDF Editor" className="owner-pdf-editor">
      <header className="owner-pdf-editor-head">
        <div><b>✦ STUDY HUB PDF EDITOR</b><small>{item.title}</small></div>
        <button type="button" onClick={onClose}>✕ बंद करें</button>
      </header>
      {busy ? <div className="owner-pdf-editor-status">PDF खुल रही है…</div> : error && !pdfDoc ? <div className="owner-pdf-editor-error">{error}</div> : (
        <div className="owner-pdf-editor-layout">
          <section className="owner-pdf-editor-tools">
            <b>PDF में सुधार करें</b>
            <p>गलत शब्द के ऊपर सफेद बॉक्स रखकर नया शब्द लिखें। X/Y और Box का आकार PDF points में है (X बाएँ से, Y नीचे से)।</p>
            <label>Page Number<input type="number" min="1" max={pageCount} value={pageNumber} onChange={e => setPageNumber(e.target.value)} /></label>
            <label>गलत शब्द (पहचान के लिए)<input value={oldWord} onChange={e => setOldWord(e.target.value)} placeholder="जैसे: प्रकाश" /></label>
            <label>सही शब्द / नया Text<input value={newWord} onChange={e => setNewWord(e.target.value)} placeholder="सही शब्द लिखें" /></label>
            <div className="owner-pdf-editor-grid">
              <label>X<input type="number" value={x} onChange={e => setX(e.target.value)} /></label>
              <label>Y<input type="number" value={y} onChange={e => setY(e.target.value)} /></label>
              <label>Box Width<input type="number" value={boxWidth} onChange={e => setBoxWidth(e.target.value)} /></label>
              <label>Box Height<input type="number" value={boxHeight} onChange={e => setBoxHeight(e.target.value)} /></label>
            </div>
            <label>Font Size<input type="number" min="6" max="48" value={fontSize} onChange={e => setFontSize(e.target.value)} /></label>
            <label>Hindi Font (जरूरत पड़ने पर TTF/OTF चुनें)<input type="file" accept=".ttf,.otf,font/ttf,font/otf" onChange={e => setFontFile(e.target.files?.[0] || null)} /></label>
            <button type="button" className="owner-pdf-editor-primary" onClick={replaceWord}>✏️ Preview में सुधार लगाएँ</button>
            <button type="button" className="owner-pdf-editor-danger" onClick={deletePage}>🗑️ यह Page Delete करें</button>
            <button type="button" className="owner-pdf-editor-save" disabled={saving} onClick={savePdf}>{saving ? "Saving…" : "💾 Save Changes – PDF Update करें"}</button>
            <small>कुल पेज: {pageCount}{pageSize ? " • Page size: " + Math.round(pageSize.width) + " × " + Math.round(pageSize.height) + " pt" : ""}</small>
            {error && <div className="owner-pdf-editor-error">{error}</div>}
            {notice && <div className="owner-pdf-editor-notice">{notice}</div>}
            <p className="owner-pdf-editor-hint">नोट: यह Editor PDF के ऊपर नया Text रखता है; पुराने embedded text को स्वतः नहीं खोजता। Hindi लिखने के लिए Devanagari TTF/OTF Font चुनें। Save करने से पहले Preview जाँचें।</p>
          </section>
          <section className="owner-pdf-editor-preview">
            {previewUrl ? <div className="owner-pdf-canvas-wrap"><canvas ref={canvasRef} aria-label={"PDF Page " + currentPage} /></div> : <div>PDF Preview तैयार हो रहा है…</div>}
          </section>
        </div>
      )}
    </div>
  );
}
