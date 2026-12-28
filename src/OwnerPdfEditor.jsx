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
  const [tool, setTool] = useState("pan");
  const [eraseColor, setEraseColor] = useState("#ffffff");
  const [pageLocked, setPageLocked] = useState(true);
  const [brushSize, setBrushSize] = useState(16);
  const [textValue, setTextValue] = useState("");
  const [fontSize, setFontSize] = useState(14);
  const [fontFile, setFontFile] = useState(null);
  const [pendingText, setPendingText] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [renderVersion, setRenderVersion] = useState(0);
  const [rendered, setRendered] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [canUndoErase, setCanUndoErase] = useState(false);
  const pagesRef = useRef(null);
  const strokeRef = useRef(null);
  const canvasMap = useRef(new Map());
  const undoSnapshotRef = useRef(null);
  const renderTargetPageRef = useRef(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setBusy(true);
        const path = String(item.file_url || "");
        if (!/\.pdf($|[?#])/i.test(path)) throw new Error("यह PDF फ़ाइल नहीं लगती।");
        const [{ data, error: signedError }, lib] = await Promise.all([
          supabase.storage.from("study-materials").createSignedUrl(path, 120),
          import(/* @vite-ignore */ PDF_LIB_URL)
        ]);
        if (signedError || !data?.signedUrl) throw signedError || new Error("PDF का सुरक्षित लिंक नहीं मिला।");
        const response = await fetch(data.signedUrl, { cache: "no-store" });
        if (!response.ok) throw new Error("PDF डाउनलोड नहीं हो सकी।");
        const doc = await lib.PDFDocument.load(await response.arrayBuffer());
        if (!active) return;
        setPdfLib(lib);
        setPdfDoc(doc);
        setPageCount(doc.getPageCount());
        setError("");
      } catch (e) {
        if (active) setError(e?.message || "PDF Editor खुल नहीं पाया।");
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => { active = false; };
  }, [item.id, item.file_url, supabase]);

  useEffect(() => {
    if (!pdfDoc || !pagesRef.current) return;
    let cancelled = false;
    const tasks = [];
    setRendered(false);
    setRendering(true);
    (async () => {
      try {
        const pdfjs = await import(/* @vite-ignore */ PDF_JS_URL);
        pdfjs.GlobalWorkerOptions.workerSrc = PDF_JS_WORKER_URL;
        const bytes = await pdfDoc.save();
        const loading = pdfjs.getDocument({ data: bytes });
        const pdf = await loading.promise;
        const host = pagesRef.current;
        if (!host) return;
        const allCanvases = Array.from(host.querySelectorAll("canvas[data-pdf-page]"));
        const targetPage = renderTargetPageRef.current;
        const canvases = targetPage == null ? allCanvases : allCanvases.filter(canvas => Number(canvas.dataset.pdfPage) === targetPage);
        for (const canvas of canvases) {
          if (cancelled) break;
          const pageNo = Number(canvas.dataset.pdfPage);
          const page = await pdf.getPage(pageNo);
          const base = page.getViewport({ scale: 1 });
          const available = Math.max(280, Math.min(host.clientWidth - 24, 900));
          const scale = Math.min(1.65, available / base.width);
          const viewport = page.getViewport({ scale });
          const ratio = Math.min(window.devicePixelRatio || 1, 1.6);
          canvas.width = Math.floor(viewport.width * ratio);
          canvas.height = Math.floor(viewport.height * ratio);
          canvas.style.width = viewport.width + "px";
          canvas.style.height = viewport.height + "px";
          const ctx = canvas.getContext("2d");
          ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
          const task = page.render({ canvasContext: ctx, viewport });
          tasks.push(task);
          await task.promise;
        }
        if (!cancelled) setRendered(true);
      } catch (e) {
        if (!cancelled) setError("PDF पेज दिखाने में समस्या: " + (e?.message || "फिर कोशिश करें।"));
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();
    return () => {
      cancelled = true;
      tasks.forEach(task => { try { task.cancel(); } catch {} });
    };
  }, [pdfDoc, pageCount, renderVersion]);

  function getPoint(event, wrapper, pageNo) {
    const canvas = wrapper.querySelector("canvas");
    if (!canvas || !Number.isInteger(pageNo) || pageNo < 1 || pageNo > pdfDoc.getPageCount()) {
      throw new Error("PDF पेज की पहचान नहीं हो सकी। पेज दोबारा खोलें।");
    }
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) throw new Error("PDF पेज अभी तैयार नहीं है।");
    const page = pdfDoc.getPage(pageNo - 1);
    const scaleX = page.getWidth() / rect.width;
    const scaleY = page.getHeight() / rect.height;
    return {
      x: Math.max(0, Math.min(page.getWidth(), (event.clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(page.getHeight(), page.getHeight() - (event.clientY - rect.top) * scaleY))
    };
  }

  function handlePointerDown(event, pageNo) {
    if (!pdfDoc || saving || rendering || tool === "pan") return;
    const wrapper = event.currentTarget;
    const point = getPoint(event, wrapper, pageNo);
    if (tool === "text") {
      setPendingText({ pageNo, x: point.x, y: point.y });
      setNotice("Text की जगह चुन ली गई है। ऊपर Text लिखकर ‘यहाँ Text लगाएँ’ दबाएँ।");
      return;
    }
    if (event.pointerType === "touch" && tool === "pan") return;
    event.preventDefault();
    wrapper.setPointerCapture?.(event.pointerId);
    strokeRef.current = { pageNo, points: [point] };
  }

  function handlePointerMove(event) {
    if (!strokeRef.current) return;
    const wrapper = event.currentTarget;
    const point = getPoint(event, wrapper, strokeRef.current.pageNo);
    strokeRef.current.points.push(point);
  }

  async function handlePointerUp() {
    const stroke = strokeRef.current;
    if (!stroke || !pdfDoc || !pdfLib) return;
    strokeRef.current = null;
    try {
      setSaving(true);
      // Keep one undo checkpoint for the most recent erase stroke.
      const checkpoint = await pdfDoc.save();
      undoSnapshotRef.current = checkpoint;
      setCanUndoErase(true);
      const page = pdfDoc.getPage(stroke.pageNo - 1);
      const { rgb } = pdfLib;
      const hex = String(eraseColor || "#ffffff").replace("#", "");
      const color = rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
      const rectWidth = canvasMap.current.get(stroke.pageNo)?.clientWidth || page.getWidth();
      const radius = Math.max(2, Number(brushSize) || 16) * page.getWidth() / Math.max(1, rectWidth) / 2;
      const points = stroke.points;
      if (points.length === 1) {
        page.drawCircle({ x: points[0].x, y: points[0].y, size: radius, color, borderColor: color });
      } else {
        // Draw one line per pointer sample instead of thousands of interpolated circles.
        for (let i = 1; i < points.length; i++) {
          page.drawLine({
            start: points[i - 1], end: points[i],
            thickness: radius * 2, color
          });
        }
        page.drawCircle({ x: points[0].x, y: points[0].y, size: radius, color, borderColor: color });
        const last = points[points.length - 1];
        page.drawCircle({ x: last.x, y: last.y, size: radius, color, borderColor: color });
      }
      renderTargetPageRef.current = stroke.pageNo;
      setNotice("Erase/Cover हो गया। पिछला Erase वापस करने के लिए ↶ Undo दबाएँ। Save दबाकर बदलाव स्थायी करें।");
      setError("");
      setRenderVersion(v => v + 1);
    } catch (e) {
      setError("Erase पूरा नहीं हो पाया: " + (e?.message || "फिर कोशिश करें।"));
    } finally {
      setSaving(false);
    }
  }

  async function undoLastErase() {
    if (!undoSnapshotRef.current || !pdfLib || saving || rendering) return;
    try {
      setSaving(true);
      setNotice("पिछला Erase वापस किया जा रहा है…");
      const restored = await pdfLib.PDFDocument.load(undoSnapshotRef.current);
      setPdfDoc(restored);
      setPageCount(restored.getPageCount());
      undoSnapshotRef.current = null;
      setCanUndoErase(false);
      renderTargetPageRef.current = null;
      setNotice("↶ पिछला Erase वापस हो गया।");
      setError("");
      setRenderVersion(v => v + 1);
    } catch (e) {
      setError("Undo नहीं हो पाया: " + (e?.message || "फिर कोशिश करें।"));
    } finally {
      setSaving(false);
    }
  }

  async function addText() {
    if (!pdfDoc || !pdfLib || !pendingText) {
      setError("पहले PDF पेज पर Text की जगह को टच करें।");
      return;
    }
    const value = textValue.trim();
    if (!value) { setError("पहले नया Text लिखें।"); return; }
    try {
      const page = pdfDoc.getPage(pendingText.pageNo - 1);
      const { rgb, StandardFonts } = pdfLib;
      const needsHindi = /[\u0900-\u097F]/.test(value);
      let font;
      if (fontFile) {
        const fm = await import(/* @vite-ignore */ "https://esm.sh/@pdf-lib/fontkit@1.1.1");
        pdfDoc.registerFontkit(fm.default || fm);
        font = await pdfDoc.embedFont(await fontFile.arrayBuffer(), { subset: true });
      } else if (needsHindi) {
        throw new Error("Hindi Text के लिए Devanagari TTF/OTF font चुनें।");
      } else {
        font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      }
      page.drawText(value, {
        x: pendingText.x, y: pendingText.y,
        size: Math.max(6, Math.min(48, Number(fontSize) || 14)),
        font, color: rgb(0.05, 0.08, 0.16),
        maxWidth: Math.max(30, page.getWidth() - pendingText.x - 12)
      });
      setPendingText(null);
      setTextValue("");
      renderTargetPageRef.current = pendingText.pageNo;
      undoSnapshotRef.current = null;
      setCanUndoErase(false);
      setNotice("Text PDF में जोड़ दिया गया है। बदलाव स्थायी करने के लिए Save दबाएँ।");
      setError("");
      setRenderVersion(v => v + 1);
    } catch (e) { setError(e?.message || "Text जोड़ने में समस्या हुई।"); }
  }

  async function deletePage(pageNo) {
    if (!pdfDoc || pdfDoc.getPageCount() <= 1) {
      setError("PDF में कम-से-कम एक पेज रहना जरूरी है।");
      return;
    }
    if (!window.confirm("क्या यह पूरा पेज हटाना चाहते हैं?")) return;
    pdfDoc.removePage(pageNo - 1);
    undoSnapshotRef.current = null;
    setCanUndoErase(false);
    renderTargetPageRef.current = null;
    setPageCount(pdfDoc.getPageCount());
    setPendingText(null);
    setNotice("पेज हटाया गया। बदलाव स्थायी करने के लिए Save दबाएँ।");
    setError("");
    setRenderVersion(v => v + 1);
  }

  async function savePdf() {
    if (!pdfDoc || !supabase || saving) return;
    try {
      setSaving(true); setError(""); setNotice("PDF सेव हो रही है…");
      const bytes = await pdfDoc.save();
      const blob = new Blob([bytes], { type: "application/pdf" });
      const storage = supabase.storage.from("study-materials");
      // Update the existing object at the SAME path so every material reference sees the edited PDF.
      const { error: updateError } = await storage.update(item.file_url, blob, {
        contentType: "application/pdf", cacheControl: "0", upsert: true
      });
      if (updateError) throw updateError;
      const { data: checkBlob, error: checkError } = await storage.download(item.file_url);
      if (checkError) throw checkError;
      if (!checkBlob || checkBlob.size !== blob.size) {
        throw new Error("Storage पर नई PDF की पुष्टि नहीं हो सकी। कृपया फिर Save करें।");
      }
      await onSaved?.(item);
      undoSnapshotRef.current = null;
      setCanUndoErase(false);
      setNotice("✓ PDF अपडेट और Verify हो गई। यही फ़ाइल सभी जगह खुलेगी।");
    } catch (e) {
      setError("PDF सेव नहीं हुई: " + (e?.message || "Storage Permission जाँचें।"));
      setNotice("");
    } finally { setSaving(false); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Study Hub PDF Editor" className="owner-pdf-editor owner-pdf-editor-touch">
      <header className="owner-pdf-editor-head">
        <div><b>✦ STUDY HUB PDF EDITOR</b><small>{item.title}</small></div>
        <button type="button" onClick={onClose}>✕ बंद करें</button>
      </header>
      {busy ? <div className="owner-pdf-editor-status">पूरी PDF खुल रही है…</div> : error && !pdfDoc ? <div className="owner-pdf-editor-error">{error}</div> : (
        <>
          <div className="owner-pdf-toolbar">
            <button type="button" className={tool === "pan" ? "active" : ""} onClick={() => {setTool("pan");setPendingText(null);}}>🔒 Lock / Scroll</button>
            <button type="button" className={tool === "erase" ? "active" : ""} onClick={() => {setTool("erase");setPendingText(null);}}>🔓 Unlock + 🧽 Erase</button>
            <button type="button" className={tool === "text" ? "active" : ""} onClick={() => setTool("text")}>✏️ Text जोड़ें</button>
            <button type="button" onClick={undoLastErase} disabled={!canUndoErase || saving || rendering} title="पिछला Erase वापस करें">↶ Undo Erase</button>
            <label>Erase/Cover रंग
              <select value={eraseColor} onChange={e => setEraseColor(e.target.value)} disabled={tool === "pan"}>
                <option value="#ffffff">White / सफेद</option>
                <option value="#000000">Black / काला</option>
                <option value="#ff0000">Red / लाल</option>
                <option value="#0000ff">Blue / नीला</option>
                <option value="#00aa00">Green / हरा</option>
                <option value="#ffff00">Yellow / पीला</option>
                <option value="#f4f4f4">Light Grey / हल्का ग्रे</option>
              </select>
            </label>
            <label>Custom रंग <input type="color" value={eraseColor} onChange={e => setEraseColor(e.target.value)} disabled={tool === "pan"}/></label>
            <button type="button" className={pageLocked ? "active" : ""} onClick={() => setPageLocked(v => !v)}>{pageLocked ? "📌 Page Structure Locked" : "📄 Page Structure Unlocked"}</button>
            <label>Brush <input type="range" min="5" max="42" value={brushSize} onChange={e => setBrushSize(Number(e.target.value))}/></label>
            <label>Text <input value={textValue} onChange={e => setTextValue(e.target.value)} placeholder="नया Text लिखें"/></label>
            <label>Size <input type="number" min="6" max="48" value={fontSize} onChange={e => setFontSize(Number(e.target.value))}/></label>
            <label className="owner-pdf-font-pick">Hindi Font <input type="file" accept=".ttf,.otf,font/ttf,font/otf" onChange={e => setFontFile(e.target.files?.[0] || null)}/></label>
            {pendingText && <button type="button" onClick={addText}>यहाँ Text लगाएँ</button>}
            <button type="button" className="owner-pdf-save-touch" disabled={saving || rendering} onClick={savePdf}>{saving ? "सेव हो रही है…" : "💾 Save PDF"}</button>
          </div>
          {error && <div className="owner-pdf-editor-error">{error}</div>}
          {notice && <div className="owner-pdf-editor-notice">{notice}</div>}
          {rendering && <div className="owner-pdf-editor-status">पेज अपडेट हो रहा है… कृपया थोड़ी देर रुकें।</div>}
          <div className="owner-pdf-scroll" ref={pagesRef}>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map(pageNo => (
              <section className="owner-pdf-page" key={pageNo} data-page={pageNo}>
                <div className="owner-pdf-page-top">
                  <span>PDF पेज {pageNo} / {pageCount}</span>
                  <button type="button" disabled={pageLocked || tool === "pan"} title={pageLocked || tool === "pan" ? "पहले Page Structure और Editor Unlock करें" : "यह पेज हटाएँ"} onClick={() => deletePage(pageNo)}>🗑️ पेज हटाएँ</button>
                </div>
                <div className="owner-pdf-touch-surface" ref={el => { if (el) canvasMap.current.set(pageNo, el); else canvasMap.current.delete(pageNo); }}
                  style={{ touchAction: tool === "pan" ? "pan-y pinch-zoom" : "none", userSelect: "none", WebkitUserSelect: "none", position: "relative" }}
                  data-page-locked={pageLocked ? "true" : "false"}
                  onPointerDown={e => handlePointerDown(e, pageNo)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}>
                  <canvas data-pdf-page={pageNo}/>
                </div>
              </section>
            ))}
            {!rendered && <div className="owner-pdf-editor-status">PDF के सभी पेज तैयार हो रहे हैं…</div>}
          </div>
        </>
      )}
    </div>
  );
}
