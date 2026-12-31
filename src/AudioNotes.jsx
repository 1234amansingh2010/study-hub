import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import { UPLOAD_COURSES, CLASSES, BOARDS, MEDIUMS, getSubjectsForCourse, getMaterialTypesFor } from "./courseCatalog";
import { MITHI_ASSETS_AVAILABLE } from "./mithiAssetsAvailable";
import { synthesizeMithiTiny } from "./lib/mithiTinyTts";
import "./AudioNotes.css";

const BUCKET = "audio-notes";
const MAX_AUDIO = 50 * 1024 * 1024; // Supabase Free global upload cap.
const MAX_PDF = 50 * 1024 * 1024;
const MAX_TEXT = 35000;
const TTS_CHUNK_SIZE = 2400;
const PDFJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs";
const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";
const LAME_URL = "https://cdnjs.cloudflare.com/ajax/libs/lamejs/1.2.1/lame.min.js";

function jsonError(data, fallback) {
  return data?.error || data?.message || fallback;
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function requestAudioWithRetry(url, options) {
  let attempt = 0;
  while (true) {
    let response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      if (attempt >= 2) throw new Error("Internet connection में समस्या है। सुरक्षित Parts नहीं हटे हैं; connection ठीक करके Resume करें।");
      await wait(1000 * (2 ** attempt));
      attempt++;
      continue;
    }
    const result = await response.json().catch(() => ({}));
    if (response.ok) return result;
    if (response.status === 429) {
      const retryAfter = Number(result?.retryAfterSeconds || response.headers.get("Retry-After"));
      if (attempt < 2 && Number.isFinite(retryAfter) && retryAfter > 0 && retryAfter <= 15) {
        await wait(retryAfter * 1000);
        attempt++;
        continue;
      }
      const error = new Error(result?.error || "Gemini की usage limit पूरी है। Quota reset होने पर Resume करें।");
      error.status = 429;
      error.retryAfterSeconds = Number.isFinite(retryAfter) ? retryAfter : null;
      throw error;
    }
    if (response.status >= 500 && attempt < 2) {
      await wait(1000 * (2 ** attempt));
      attempt++;
      continue;
    }
    throw new Error(jsonError(result, "Voice generation असफल रही (HTTP " + response.status + ")"));
  }
}

async function extractPdfText(file) {
  const pdfjs = await import(/* @vite-ignore */ PDFJS_URL);
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  if (pdf.numPages > 250) throw new Error("PDF में 250 से अधिक pages हैं। कृपया छोटे भागों में PDF upload करें।");
  const pages = [];
  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
    const page = await pdf.getPage(pageNo);
    const textContent = await page.getTextContent();
    const line = textContent.items.map(item => item.str || "").join(" ").replace(/\s+/g, " ").trim();
    if (line) pages.push("पृष्ठ " + pageNo + "\n" + line);
  }
  const text = pages.join("\n\n").trim();
  if (!text) throw new Error("इस PDF में selectable text नहीं मिला। यह scanned/image PDF हो सकती है; Notes manually paste करें।");
  return text;
}

function loadExternalScript(src, globalName) {
  return new Promise((resolve, reject) => {
    if (window[globalName]) return resolve(window[globalName]);
    const existing = document.querySelector('script[data-audio-tool="' + globalName + '"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(window[globalName]), { once: true });
      existing.addEventListener("error", () => reject(new Error("Audio conversion library load नहीं हुई।")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.audioTool = globalName;
    script.onload = () => window[globalName] ? resolve(window[globalName]) : reject(new Error("Audio conversion library उपलब्ध नहीं है।"));
    script.onerror = () => reject(new Error("Audio conversion library डाउनलोड नहीं हो सकी। Internet connection जाँचें।"));
    document.head.appendChild(script);
  });
}

async function uploadAudioResumable(file, path, contentType, onProgress) {
  const tus = await loadExternalScript("https://cdn.jsdelivr.net/npm/tus-js-client@4.3.1/dist/tus.min.js", "tus");
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const token = sessionData?.session?.access_token;
  if (!token) throw new Error("Session समाप्त हो गई है। दोबारा login करके upload करें।");
  const endpoint = (supabase.supabaseUrl.endsWith("/") ? supabase.supabaseUrl.slice(0, -1) : supabase.supabaseUrl) + "/storage/v1/upload/resumable";
  const options = {
    endpoint,
    chunkSize: 6 * 1024 * 1024,
    retryDelays: [0, 1000, 3000, 5000, 10000, 20000],
    headers: { authorization: "Bearer " + token, apikey: supabase.supabaseKey, "x-upsert": "false" },
    metadata: { bucketName: BUCKET, objectName: path, contentType, cacheControl: "3600" },
    uploadDataDuringCreation: true,
    removeFingerprintOnSuccess: true,
    onProgress(bytesUploaded, bytesTotal) {
      if (bytesTotal > 0) onProgress(Math.min(99, Math.round((bytesUploaded / bytesTotal) * 100)));
    }
  };
  // Register completion callbacks BEFORE constructing the tus upload.
  // tus-js-client may capture callback options in its constructor; assigning
  // them afterwards can leave the UI waiting forever at 99%.
  let resolveUpload;
  let rejectUpload;
  const completed = new Promise((resolve, reject) => {
    resolveUpload = resolve;
    rejectUpload = reject;
  });
  options.onError = error => rejectUpload(error instanceof Error ? error : new Error(String(error || "Audio upload failed.")));
  options.onSuccess = () => resolveUpload();
  const upload = new tus.Upload(file, options);
  const previous = await upload.findPreviousUploads();
  if (previous.length) upload.resumeFromPreviousUpload(previous[0]);
  upload.start();
  await completed;
  onProgress(100);
}

async function wavToMp3(file) {
  const lamejs = await loadExternalScript(LAME_URL, "lamejs");
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error("इस browser में Audio conversion supported नहीं है।");
  const context = new AudioContextClass();
  try {
    const decoded = await context.decodeAudioData(await file.arrayBuffer());
    if (decoded.duration > 900) throw new Error("MP3 conversion के लिए Audio 15 मिनट से छोटा होना चाहिए।");
    const channels = decoded.numberOfChannels > 1 ? 2 : 1;
    const targetRate = 44100;
    const ratio = decoded.sampleRate / targetRate;
    const length = Math.ceil(decoded.length / ratio);
    const left = new Int16Array(length);
    const right = channels === 2 ? new Int16Array(length) : null;
    const sourceLeft = decoded.getChannelData(0);
    const sourceRight = channels === 2 ? decoded.getChannelData(1) : null;
    const toInt16 = value => Math.max(-32768, Math.min(32767, Math.round(value < 0 ? value * 32768 : value * 32767)));
    for (let i = 0; i < length; i++) {
      const position = i * ratio;
      const low = Math.floor(position);
      const high = Math.min(low + 1, decoded.length - 1);
      const mix = position - low;
      left[i] = toInt16(sourceLeft[low] * (1 - mix) + sourceLeft[high] * mix);
      if (right) right[i] = toInt16(sourceRight[low] * (1 - mix) + sourceRight[high] * mix);
    }
    const encoder = new lamejs.Mp3Encoder(channels, targetRate, 128);
    const chunks = [];
    for (let i = 0; i < length; i += 1152) {
      const encoded = encoder.encodeBuffer(left.subarray(i, i + 1152), right ? right.subarray(i, i + 1152) : undefined);
      if (encoded.length) chunks.push(new Uint8Array(encoded));
    }
    const end = encoder.flush();
    if (end.length) chunks.push(new Uint8Array(end));
    return new File(chunks, file.name.replace(/\.wav$/i, "") + ".mp3", { type: "audio/mpeg" });
  } finally {
    await context.close().catch(() => {});
  }
}

function splitText(text, maxLength = TTS_CHUNK_SIZE) {
  const normalized = String(text || "").replace(/\r/g, "").replace(/[ \t]+/g, " ").trim();
  if (!normalized) return [];
  const sentences = normalized.match(/[^.!?।\n]+[.!?।]*/g) || [normalized];
  const chunks = [];
  let current = "";
  const push = () => { if (current.trim()) chunks.push(current.trim()); current = ""; };
  for (const sentenceRaw of sentences) {
    let sentence = sentenceRaw.trim();
    if (!sentence) continue;
    while (sentence.length > maxLength) {
      const cut = sentence.lastIndexOf(" ", maxLength);
      const point = cut > maxLength * 0.55 ? cut : maxLength;
      const piece = sentence.slice(0, point).trim();
      if (piece) {
        if (current) push();
        chunks.push(piece);
      }
      sentence = sentence.slice(point).trim();
    }
    if (!sentence) continue;
    if ((current + " " + sentence).trim().length > maxLength) push();
    current = (current + " " + sentence).trim();
  }
  push();
  return chunks;
}

function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function readWavData(bytes) {
  if (bytes.length < 44 || String.fromCharCode(...bytes.slice(0, 4)) !== "RIFF" || String.fromCharCode(...bytes.slice(8, 12)) !== "WAVE") {
    throw new Error("TTS से valid WAV audio नहीं मिला। दोबारा Generate करें।");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  let format = null;
  let channels = 0;
  let sampleRate = 0;
  let bits = 0;
  let pcm = null;
  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + size > bytes.length) break;
    if (id === "fmt ") {
      format = view.getUint16(start, true);
      channels = view.getUint16(start + 2, true);
      sampleRate = view.getUint32(start + 4, true);
      bits = view.getUint16(start + 14, true);
    } else if (id === "data") {
      pcm = bytes.slice(start, start + size);
      break;
    }
    offset = start + size + (size % 2);
  }
  if (format !== 1 || channels !== 1 || sampleRate !== 24000 || bits !== 16 || !pcm) {
    throw new Error("Generated WAV का audio format अपेक्षित format से अलग है।");
  }
  return pcm;
}


function floatSamplesToWavBase64(samples) {
  if (!(samples instanceof Float32Array) || !samples.length) throw new Error("Mithi Tiny से audio नहीं मिला।");
  const dataBytes = samples.length * 2;
  const wav = new Uint8Array(44 + dataBytes);
  const view = new DataView(wav.buffer);
  const write = (offset, value) => { for (let i = 0; i < value.length; i++) wav[offset + i] = value.charCodeAt(i); };
  write(0, "RIFF"); view.setUint32(4, 36 + dataBytes, true); write(8, "WAVE");
  write(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 1, true); view.setUint32(24, 24000, true);
  view.setUint32(28, 48000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, dataBytes, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 32768 : sample * 32767, true);
  }
  let binary = "";
  for (let i = 0; i < wav.length; i += 0x8000) binary += String.fromCharCode(...wav.subarray(i, i + 0x8000));
  return btoa(binary);
}

function combineWavChunks(base64Chunks) {
  const pcmChunks = base64Chunks.map(value => readWavData(base64ToBytes(value)));
  const total = pcmChunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const wav = new Uint8Array(44 + total);
  const view = new DataView(wav.buffer);
  const write = (offset, value) => { for (let i = 0; i < value.length; i++) wav[offset + i] = value.charCodeAt(i); };
  write(0, "RIFF");
  view.setUint32(4, 36 + total, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 24000, true);
  view.setUint32(28, 48000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, total, true);
  let offset = 44;
  for (const chunk of pcmChunks) { wav.set(chunk, offset); offset += chunk.length; }
  return new Blob([wav], { type: "audio/wav" });
}


async function processAudioFile(file, { speed = 1, pitch = 0, volume = 100 } = {}) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const OfflineContextClass = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AudioContextClass || !OfflineContextClass) throw new Error("इस browser में Audio processing supported नहीं है।");
  const decoder = new AudioContextClass();
  let decoded;
  try { decoded = await decoder.decodeAudioData(await file.arrayBuffer()); }
  finally { await decoder.close().catch(() => {}); }
  const duration = decoded.duration / speed;
  if (!Number.isFinite(duration) || duration <= 0 || duration > 900) throw new Error("Processed audio 15 मिनट से अधिक होगा। कृपया छोटा Audio बनाएँ।");
  const length = Math.ceil(duration * decoded.sampleRate);
  const offline = new OfflineContextClass(decoded.numberOfChannels, length, decoded.sampleRate);
  const source = offline.createBufferSource();
  const gain = offline.createGain();
  source.buffer = decoded;
  source.playbackRate.value = speed;
  // Compensate for playback-rate pitch shift, then apply the requested independent pitch.
  source.detune.value = pitch - (1200 * Math.log2(speed));
  gain.gain.value = volume / 100;
  source.connect(gain);
  gain.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  const channels = rendered.numberOfChannels;
  const frames = rendered.length;
  const dataBytes = frames * channels * 2;
  const wav = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(wav);
  const write = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  write(0, "RIFF"); view.setUint32(4, 36 + dataBytes, true); write(8, "WAVE");
  write(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, channels, true); view.setUint32(24, rendered.sampleRate, true);
  view.setUint32(28, rendered.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, dataBytes, true);
  let offset = 44;
  const channelData = Array.from({ length: channels }, (_, channel) => rendered.getChannelData(channel));
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      const sample = Math.max(-1, Math.min(1, channelData[channel][frame]));
      view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true);
      offset += 2;
    }
  }
  const baseName = file.name.replace(/\.(wav|mp3)$/i, "");
  return new File([wav], baseName + "-edited.wav", { type: "audio/wav" });
}

function makeTitle({ course, board, className, subject, chapter, audioType }) {
  return [course === "School" ? board : course, className, subject, chapter, audioType]
    .filter(Boolean).join(" • ");
}

const RESUME_DB = "study-hub-audio-resume";
const RESUME_DB_VERSION = 1;

function openResumeDb() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("इस browser में सुरक्षित Resume storage उपलब्ध नहीं है।"));
    const request = indexedDB.open(RESUME_DB, RESUME_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("jobs")) db.createObjectStore("jobs", { keyPath: "id" });
      if (!db.objectStoreNames.contains("chunks")) db.createObjectStore("chunks", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Resume storage नहीं खुल सका।"));
  });
}

async function resumeDbRequest(storeName, mode, action) {
  const db = await openResumeDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = action(tx.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Resume data पढ़/लिख नहीं सका।"));
    tx.oncomplete = () => db.close();
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Resume storage transaction असफल रही।")); };
  });
}

async function makeResumeId(text, voice, language, provider = "gemini") {
  if (!globalThis.crypto?.subtle) throw new Error("इस browser में सुरक्षित Resume पहचान उपलब्ध नहीं है।");
  // Keep the original Gemini hash unchanged so existing Gemini Resume jobs remain usable.
  const jobIdentity = provider === "gemini" ? { text, voice, language } : { text, voice, language, provider };
  const source = new TextEncoder().encode(JSON.stringify(jobIdentity));
  const digest = await crypto.subtle.digest("SHA-256", source);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

function saveResumeJob(job) {
  return resumeDbRequest("jobs", "readwrite", store => store.put(job));
}
function readResumeJob(id) {
  return resumeDbRequest("jobs", "readonly", store => store.get(id));
}
function saveResumeChunk(id, index, text, audioBase64) {
  return resumeDbRequest("chunks", "readwrite", store => store.put({ key: id + ":" + index, jobId: id, index, text, audioBase64 }));
}
function readResumeChunk(id, index) {
  return resumeDbRequest("chunks", "readonly", store => store.get(id + ":" + index));
}
async function readLatestResumeJob() {
  const jobs = await resumeDbRequest("jobs", "readonly", store => store.getAll());
  return (jobs || []).sort((a, b) => b.updatedAt - a.updatedAt)[0] || null;
}
async function deleteResumeJob(id) {
  const chunks = await resumeDbRequest("chunks", "readonly", store => store.getAll());
  const db = await openResumeDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(["jobs", "chunks"], "readwrite");
    tx.objectStore("jobs").delete(id);
    for (const chunk of chunks || []) if (chunk.jobId === id) tx.objectStore("chunks").delete(chunk.key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error("पुराना Resume data साफ़ नहीं हो सका।"));
  }).finally(() => db.close());
}

export default function AudioNotes({ profile, onBack }) {
  const staff = profile?.role === "owner" || profile?.role === "admin";
  const [items, setItems] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [titleTouched, setTitleTouched] = useState(false);
  const [course, setCourse] = useState("School");
  const [board, setBoard] = useState("UP Board");
  const [className, setClassName] = useState("Class 12");
  const [medium, setMedium] = useState("Hindi");
  const [subject, setSubject] = useState("Physics");
  const [chapter, setChapter] = useState("");
  const [chapterOptions, setChapterOptions] = useState([]);
  const [chapterCatalogReady, setChapterCatalogReady] = useState(false);
  const [audioType, setAudioType] = useState("Audio Lecture");
  const [language, setLanguage] = useState("Hindi");
  const [ttsProvider, setTtsProvider] = useState("gemini");
  const [relatedMaterialId, setRelatedMaterialId] = useState("");
  const [access, setAccess] = useState("free");
  const [voice, setVoice] = useState("female");
  const [notes, setNotes] = useState("");
  const [pdf, setPdf] = useState(null);
  const [audio, setAudio] = useState(null);
  const [originalAudio, setOriginalAudio] = useState(null);
  const [speed, setSpeed] = useState(1);
  const [pitch, setPitch] = useState(0);
  const [volume, setVolume] = useState(100);
  const [processing, setProcessing] = useState(false);
  const [filter, setFilter] = useState("all");
  const [librarySearch, setLibrarySearch] = useState("");
  const audioPreviewUrl = React.useRef(null);
  const generateLock = React.useRef(false);
  const [apiPartsRequested, setApiPartsRequested] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const [draftSavedId, setDraftSavedId] = useState("");
  const [draftSavedPath, setDraftSavedPath] = useState("");

  const subjects = useMemo(() => getSubjectsForCourse(course, className), [course, className]);
  const materialTypes = useMemo(() => [...new Set([...getMaterialTypesFor(course, subject), "Audio Lecture"])], [course, subject]);

  useEffect(() => {
    if (!subjects.includes(subject)) setSubject(subjects[0] || "");
  }, [subjects, subject]);

  useEffect(() => {
    setChapter("");
  }, [course, board, className, subject, medium]);

  useEffect(() => {
    let active = true;
    setChapterCatalogReady(false);
    import("./chapterCatalog").then(module => {
      if (!active) return;
      const entries = module.getChapterEntries({
        board: course === "School" ? board : null,
        course: course === "School" ? null : course,
        className,
        subject
      });
      setChapterOptions(entries.map(item => ({ value: module.getChapterLabel(item, medium), label: module.getChapterLabel(item, medium) })));
      setChapterCatalogReady(true);
    }).catch(() => { if (active) { setChapterOptions([]); setChapterCatalogReady(true); } });
    return () => { active = false; };
  }, [course, board, className, subject, medium]);

  useEffect(() => {
    if (!materialTypes.includes(audioType)) setAudioType(materialTypes[0] || "Complete Chapter Notes");
  }, [materialTypes, audioType]);

  useEffect(() => {
    if (!titleTouched) setTitle(makeTitle({ course, board, className, subject, chapter, audioType }));
  }, [course, board, className, subject, chapter, audioType, titleTouched]);

  useEffect(() => {
    if (audioPreviewUrl.current) URL.revokeObjectURL(audioPreviewUrl.current);
    audioPreviewUrl.current = audio ? URL.createObjectURL(audio) : null;
    setPreviewUrl(audioPreviewUrl.current || "");
    return () => {
      if (audioPreviewUrl.current) URL.revokeObjectURL(audioPreviewUrl.current);
      audioPreviewUrl.current = null;
    };
  }, [audio]);

  async function load() {
    setLoading(true);
    let query = supabase.from("audio_notes").select("*").order("created_at", { ascending: false }).limit(100);
    // Drafts belong exclusively to the Owner. Admins and students only see published audio.
    if (profile?.role !== "owner") query = query.eq("status", "published");
    const { data, error: e } = await query;
    if (e) {
      setError(e.message);
      setLoading(false);
      return;
    }
    const rows = data || [];
    // Pre-create signed playback URLs while the library loads, so Play does not wait for a network round-trip.
    const paths = [...new Set(rows.map(item => item.storage_path).filter(Boolean))];
    let signedByPath = {};
    if (paths.length) {
      const { data: signedRows } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
      signedByPath = Object.fromEntries((signedRows || []).filter(row => row.signedUrl).map(row => [row.path, row.signedUrl]));
    }
    setItems(rows.map(item => ({ ...item, signedUrl: signedByPath[item.storage_path] || "" })));
    setLoading(false);
  }

  async function saveAudioDraft(file = audio) {
    if (profile?.role !== "owner") throw new Error("Saved Voice Draft केवल Owner Panel में सुरक्षित की जा सकती है।");
    if (!file) throw new Error("पहले Voice Generate करें या MP3/WAV upload करें।");
    if (draftSavedId) { setNotice("यह Voice पहले से Saved Voice Library में सुरक्षित है।"); return draftSavedId; }
    const sourceExt = file.name.split(".").pop().toLowerCase();
    if (!["mp3", "wav"].includes(sourceExt)) throw new Error("केवल MP3/WAV audio चुनें।");
    setBusy(true); setUploadProgress(0);
    let path = null;
    try {
      let uploadFile = file;
      let ext = sourceExt;
      if (ext === "wav" && uploadFile.size > MAX_AUDIO) {
        setNotice("बड़ी WAV Voice को छोटे MP3 में compress किया जा रहा है...");
        uploadFile = await wavToMp3(uploadFile);
        ext = "mp3";
      }
      if (uploadFile.size > MAX_AUDIO) throw new Error("Compressed Audio भी 50 MB से बड़ी है। इसे छोटा करके फिर upload करें।");
      const id = crypto.randomUUID();
      path = "audio/drafts/" + id + "." + ext;
      await uploadAudioResumable(uploadFile, path, ext === "mp3" ? "audio/mpeg" : "audio/wav", value => setUploadProgress(value));
      const { error: insertError } = await supabase.from("audio_notes").insert({
        id, title: (title.trim() || uploadFile.name.replace(/\.(mp3|wav)$/i, "")).slice(0, 180),
        board, course, class_name: className, medium, subject: subject.trim() || "General",
        chapter: chapter.trim() || "General", audio_type: audioType, language,
        related_material_id: relatedMaterialId || null, access_tier: access, voice,
        audio_format: ext, storage_path: path, source_pdf_path: null,
        notes_text: notes.trim() || null, status: "draft", created_by: profile.id
      });
      if (insertError) throw insertError;
      setDraftSavedId(id); setDraftSavedPath(path); setUploadProgress(100);
      await load();
      setNotice("Voice Saved Voice Library में सुरक्षित हो गई। वेबसाइट बंद करने पर भी यह बनी रहेगी।");
      return id;
    } catch (error) {
      if (path) await supabase.storage.from(BUCKET).remove([path]).catch(() => {});
      const message = String(error?.message || "");
      if (/maximum allowed size|payload too large|file size limit/i.test(message)) throw new Error("Supabase की 50 MB upload सीमा के कारण यह Voice upload नहीं हुई। WAV को MP3 में compress करके दोबारा कोशिश करें।");
      throw error;
    } finally { setBusy(false); setUploadProgress(0); }
  }

  async function deleteSavedVoice(item) {
    if (!staff || !item?.id) return;
    if (!window.confirm("इस Saved Voice को हमेशा के लिए Delete करें?")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: storageError } = await supabase.storage.from(BUCKET).remove([item.storage_path, item.source_pdf_path].filter(Boolean));
      if (storageError) throw storageError;
      const { error: rowError } = await supabase.from("audio_notes").delete().eq("id", item.id);
      if (rowError) throw rowError;
      if (draftSavedId === item.id) { setDraftSavedId(""); setDraftSavedPath(""); }
      await load(); setNotice("Saved Voice delete हो गई।");
    } catch (error) { setError(error.message || "Voice delete नहीं हो सकी।"); }
    finally { setBusy(false); }
  }

  async function publishSavedVoice(item) {
    if (profile?.role !== "owner" || !item?.id) return;
    if (item.access_tier === "premium" && !item.related_material_id) { setError("इस Premium Voice को publish करने से पहले संबंधित Premium Study Material जोड़ें।"); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: updateError } = await supabase.from("audio_notes").update({ status: "published", updated_at: new Date().toISOString() }).eq("id", item.id);
      if (updateError) throw updateError;
      await load(); setNotice("Voice अब Student Audio Library में Publish हो गई।");
    } catch (error) { setError(error.message || "Voice publish नहीं हो सकी।"); }
    finally { setBusy(false); }
  }

  async function loadMaterials() {
    if (!staff) return;
    const { data, error: e } = await supabase.from("materials").select("id,title,board,class_name,subject").eq("is_premium", true).order("created_at", { ascending: false }).limit(300);
    if (e) setError("Premium material list नहीं खुली: " + e.message);
    else setMaterials(data || []);
  }

  useEffect(() => { load(); loadMaterials(); }, []);

  useEffect(() => {
    let active = true;
    readLatestResumeJob().then(async job => {
      if (!active || !job || notes.trim()) return;
      const chunks = splitText(job.text || "");
      let completed = 0;
      for (let index = 0; index < chunks.length; index++) {
        const saved = await readResumeChunk(job.id, index);
        if (saved?.text === chunks[index] && saved.audioBase64) completed++;
      }
      if (!active) return;
      setNotes(job.text || "");
      setVoice(job.voice || "female");
      setLanguage(job.language || "Hindi");
      setTtsProvider(job.provider === "mithi" && MITHI_ASSETS_AVAILABLE ? "mithi" : "gemini");
      setProgress(chunks.length ? Math.round(completed / chunks.length * 100) : 0);
      setProgressLabel(completed ? "पहले से सुरक्षित " + completed + " / " + chunks.length + " Parts • आगे जारी रखें" : "");
      if (completed) setNotice("पिछली अधूरी Voice सुरक्षित मिली। Generate दबाने पर बने हुए Parts दोबारा नहीं बनेंगे; वहीं से आगे शुरू होगा।");
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function handlePdf(file) {
    setPdf(file || null);
    if (!file) return;
    setError(""); setNotice("");
    if (file.type !== "application/pdf" || file.size > MAX_PDF) {
      setPdf(null); setError("केवल PDF file चुनें (अधिकतम 50 MB)।"); return;
    }
    setExtracting(true);
    try {
      const extracted = await extractPdfText(file);
      setNotes(previous => previous.trim() ? previous.trim() + "\n\n" + extracted : extracted);
      setNotice("PDF से text निकल गया। Notes box में जाँच/सुधार कर लें।");
    } catch (e) {
      setError(e.message || "PDF से text नहीं निकल पाया।");
    } finally { setExtracting(false); }
  }

  async function handleAudio(file) {
    setAudio(file || null);
    setOriginalAudio(file || null);
    setError(""); setNotice("");
    if (!file) return;
    const ext = file.name.split(".").pop().toLowerCase();
    if (!["mp3", "wav"].includes(ext) || file.size > MAX_AUDIO) {
      setAudio(null); setError("केवल MP3/WAV audio चुनें (अधिकतम 100 MB)।");
    }
  }

  async function generateAudio() {
    if (generateLock.current) return;
    setError(""); setNotice("");
    const text = notes.trim();
    if (!text) { setError("पहले Notes paste करें या selectable-text PDF upload करें।"); return; }
    if (text.length > MAX_TEXT) { setError("Notes अभी अधिकतम 35,000 characters तक generate हो सकते हैं। बड़े chapter को छोटे भागों में बनाएँ।"); return; }
    const chunks = splitText(text);
    if (!chunks.length) { setError("Generate करने के लिए पढ़ने योग्य text नहीं मिला।"); return; }
    generateLock.current = true;
    setGenerating(true); setProgress(0); setApiPartsRequested(0); setProgressLabel("पुराने सुरक्षित Parts जाँचे जा रहे हैं...");
    try {
      const jobId = await makeResumeId(text, voice, language, ttsProvider);
      await saveResumeJob({ id: jobId, text, voice, language, provider: ttsProvider, totalChunks: chunks.length, updatedAt: Date.now(), status: "generating" });
      let token = null;
      if (ttsProvider === "gemini") {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        token = sessionData?.session?.access_token;
        if (!token) throw new Error("Login session समाप्त हो गया है। दोबारा Login करें।");
      }
      const generated = [];
      let completed = 0;
      for (let index = 0; index < chunks.length; index++) {
        const saved = await readResumeChunk(jobId, index);
        if (saved?.text === chunks[index] && saved.audioBase64) {
          generated.push(saved.audioBase64);
          completed++;
          setProgress(Math.round((completed / chunks.length) * 100));
          setProgressLabel("पहले से सुरक्षित Parts इस्तेमाल हो रहे हैं • " + completed + " / " + chunks.length);
          continue;
        }
        setProgressLabel((ttsProvider === "mithi" ? "Mithi Tiny local भाग " : "नया Gemini Audio भाग ") + (index + 1) + " / " + chunks.length + " बन रहा है...");
        let audioBase64 = "";
        if (ttsProvider === "mithi") {
          const samples = await synthesizeMithiTiny(chunks[index], {
            language: language === "Hindi" ? "hi" : "en",
            voice: voice === "female" ? "charvi" : "satvik",
            onProgress: detail => {
              if (detail?.stage) setProgressLabel("Mithi Tiny • " + detail.stage + " • भाग " + (index + 1) + " / " + chunks.length);
            }
          });
          audioBase64 = floatSamplesToWavBase64(samples);
        } else {
          setApiPartsRequested(count => count + 1);
          const result = await requestAudioWithRetry("/api/generate-audio", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
            body: JSON.stringify({ text: chunks[index], voice, language })
          });
          audioBase64 = result.audioBase64 || "";
        }
        if (!audioBase64) throw new Error("Voice Engine ने खाली audio दिया।");
        await saveResumeChunk(jobId, index, chunks[index], audioBase64);
        generated.push(audioBase64);
        completed++;
        await saveResumeJob({ id: jobId, text, voice, language, provider: ttsProvider, totalChunks: chunks.length, completedChunks: completed, updatedAt: Date.now(), status: "generating" });
        setProgress(Math.round((completed / chunks.length) * 100));
      }
      await saveResumeJob({ id: jobId, text, voice, language, provider: ttsProvider, totalChunks: chunks.length, completedChunks: chunks.length, updatedAt: Date.now(), status: "complete" });
      setProgress(100);
      setProgressLabel("सभी सुरक्षित Parts एक Audio में जोड़े जा रहे हैं...");
      const wavBlob = combineWavChunks(generated);
      if (wavBlob.size > MAX_AUDIO) throw new Error("Generated audio 100 MB से बड़ी है। Notes को छोटे भागों में बनाएँ।");
      const safeTitle = (title || "STUDY HUB Audio").replace(/[^a-z0-9\u0900-\u097F -]/gi, "").trim().slice(0, 70) || "STUDY HUB Audio";
      const file = new File([wavBlob], safeTitle + ".wav", { type: "audio/wav" });
      setOriginalAudio(file);
      setAudio(file);
      if (profile?.role === "owner") {
        setProgressLabel("Voice तैयार • Owner की Saved Voice Library में सुरक्षित की जा रही है...");
        await saveAudioDraft(file);
        setNotice(ttsProvider === "mithi" ? "Mithi Tiny Voice Owner की Saved Voice Library में Draft के रूप में सुरक्षित हो गई। Students इसे नहीं देख सकते।" : "Generated Voice Owner की Saved Voice Library में Draft के रूप में सुरक्षित हो गई। Owner के Publish करने तक Students इसे नहीं देख सकते।");
      } else {
        setProgressLabel("Voice तैयार • अभी केवल Preview में उपलब्ध है");
        setNotice("Voice तैयार है। यह अपने-आप upload या publish नहीं हुई। Owner इसे अपनी Saved Voice Library में सुरक्षित करके Publish कर सकता है।");
      }
      setProgressLabel("Audio तैयार • सभी " + chunks.length + " Parts सुरक्षित और जुड़े हुए हैं");
      // A completed lecture is already in the cloud library; remove its resume payload and clear the editor for the next lecture.
      await deleteResumeJob(jobId).catch(() => {});
      setNotes("");
      setPdf(null);
    } catch (e) {
      setError(e.message || "Voice generation पूरी नहीं हो सकी।");
      setProgressLabel("");
    } finally {
      generateLock.current = false;
      setGenerating(false);
    }
  }

  async function applyAudioSettings() {
    if (!originalAudio) return;
    setProcessing(true); setError(""); setNotice("");
    try {
      const edited = await processAudioFile(originalAudio, { speed, pitch, volume });
      if (edited.size > MAX_AUDIO) throw new Error("बनी हुई Audio 100 MB से बड़ी है।");
      setAudio(edited);
      setNotice("Audio पर Speed, Pitch और Volume के बदलाव लागू हो गए। अब Preview सुनें या Publish करें।");
    } catch (e) { setError(e.message || "Audio बदलाव लागू नहीं हो पाए।"); }
    finally { setProcessing(false); }
  }

  function resetAudioSettings() {
    setSpeed(1); setPitch(0); setVolume(100);
    if (originalAudio) setAudio(originalAudio);
    setNotice("मूल Audio वापस लगा दी गई है।");
  }

  function downloadEditedAudio() {
    if (!audio) return;
    const url = URL.createObjectURL(audio);
    const link = document.createElement("a");
    link.href = url; link.download = audio.name;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function convertToMp3() {
    if (!audio || !/\.wav$/i.test(audio.name)) return;
    setConverting(true); setError(""); setNotice("");
    try {
      const converted = await wavToMp3(audio);
      if (converted.size > MAX_AUDIO) throw new Error("बनी हुई MP3 100 MB से बड़ी है।");
      setAudio(converted);
      setNotice("WAV सफलतापूर्वक MP3 में convert हो गई। अब Publish कर सकते हैं।");
    } catch (e) { setError(e.message || "MP3 conversion असफल रहा।"); }
    finally { setConverting(false); }
  }

  async function publish() {
    setError(""); setNotice("");
    if (profile?.role !== "owner") { setError("Audio को Students के लिए Publish करने का अधिकार केवल Owner को है।"); return; }
    if (!title.trim() || !subject.trim() || !chapter.trim()) { setError("Title, Subject और Chapter भरें।"); return; }
    if (!audio) { setError("पहले Voice Generate करें या MP3/WAV file चुनें।"); return; }
    if (access === "premium" && !relatedMaterialId) { setError("Premium Audio को किसी Premium Study Material से जोड़ें, ताकि सही students को access मिले।"); return; }
    const sourceExt = audio.name.split(".").pop().toLowerCase();
    if (!["mp3", "wav"].includes(sourceExt)) { setError("केवल MP3/WAV audio चुनें।"); return; }
    if (pdf && (pdf.type !== "application/pdf" || pdf.size > MAX_PDF)) { setError("PDF अधिकतम 50 MB की होनी चाहिए।"); return; }
    setBusy(true); setUploadProgress(0);
    let audioPath = null;
    let sourcePath = null;
    try {
      let uploadAudio = audio;
      let ext = sourceExt;
      if (ext === "wav" && uploadAudio.size > MAX_AUDIO) {
        setNotice("बड़ी WAV Voice को छोटे MP3 में compress किया जा रहा है...");
        uploadAudio = await wavToMp3(uploadAudio);
        ext = "mp3";
      }
      if (uploadAudio.size > MAX_AUDIO) throw new Error("Compressed Audio भी 50 MB से बड़ी है। इसे छोटा करके फिर upload करें।");
      const id = crypto.randomUUID();
      audioPath = "audio/" + id + "." + ext;
      await uploadAudioResumable(uploadAudio, audioPath, ext === "mp3" ? "audio/mpeg" : "audio/wav", value => setUploadProgress(value));
      if (pdf) {
        sourcePath = "sources/" + id + ".pdf";
        const { error: pdfErr } = await supabase.storage.from(BUCKET).upload(sourcePath, pdf, { contentType: "application/pdf", upsert: false });
        if (pdfErr) throw pdfErr;
      }
      const { error: dbErr } = await supabase.from("audio_notes").insert({
        id, title: title.trim(), board, course, class_name: className, medium, subject: subject.trim(),
        chapter: chapter.trim(), audio_type: audioType, language, related_material_id: relatedMaterialId || null,
        access_tier: access, voice, audio_format: ext, storage_path: audioPath, source_pdf_path: sourcePath,
        notes_text: notes.trim() || null, status: "published", created_by: profile.id
      });
      if (dbErr) throw dbErr;
      setUploadProgress(100);
      if (draftSavedId && draftSavedPath) {
        await supabase.storage.from(BUCKET).remove([draftSavedPath]).catch(() => {});
        await supabase.from("audio_notes").delete().eq("id", draftSavedId).catch(() => {});
      }
      setDraftSavedId(""); setDraftSavedPath("");
      setTitle(""); setTitleTouched(false); setSubject(subjects[0] || ""); setChapter(""); setRelatedMaterialId("");
      setNotes(""); setPdf(null); setAudio(null); setOriginalAudio(null); setSpeed(1); setPitch(0); setVolume(100); setAccess("free"); setProgress(0); setProgressLabel("");
      const resumeId = await makeResumeId(notes.trim(), voice, language, ttsProvider).catch(() => null);
      if (resumeId) await deleteResumeJob(resumeId).catch(() => {});
      setNotice("Audio Note STUDY HUB पर publish हो गया।");
      await load();
    } catch (e) {
      const paths = [audioPath, sourcePath].filter(Boolean);
      if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
      const message = String(e?.message || "");
      setError(/maximum allowed size|payload too large|file size limit/i.test(message)
        ? "Supabase की 50 MB upload सीमा पार हो गई। WAV को MP3 में compress करके फिर कोशिश करें।"
        : (e.message || "Publish असफल रहा।"));
    } finally { setBusy(false); setUploadProgress(0); }
  }

  function play(item) {
    const audioEl = document.getElementById("audio-player");
    if (!audioEl) return;
    if (item.signedUrl) {
      if (audioEl.src !== item.signedUrl) audioEl.src = item.signedUrl;
      audioEl.play().catch(() => setError("Audio चलाने के लिए दोबारा Play दबाएँ।"));
      return;
    }
    // Fallback for an expired/missing cached URL.
    supabase.storage.from(BUCKET).createSignedUrl(item.storage_path, 3600).then(({ data, error: e }) => {
      if (e || !data?.signedUrl) throw e || new Error("Audio link नहीं खुला।");
      audioEl.src = data.signedUrl;
      return audioEl.play();
    }).catch(e => setError(e.message || "Audio नहीं चल सकी।"));
  }

  async function download(item) {
    const { data, error: e } = await supabase.storage.from(BUCKET).createSignedUrl(item.storage_path, 3600, { download: item.title + "." + item.audio_format });
    if (e) { setError(e.message); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  const normalizedSearch = librarySearch.trim().toLocaleLowerCase();
  const searchTerms = normalizedSearch.split(/\s+/).filter(Boolean);
  const visible = items
    .filter(item => staff ? filter === "all" || item.access_tier === filter : true)
    .map(item => {
      const searchable = [item.title, item.subject, item.chapter, item.course, item.board, item.class_name, item.audio_type, item.status, item.access_tier].filter(Boolean).join(" ").toLocaleLowerCase();
      const titleText = String(item.title || "").toLocaleLowerCase();
      const score = !normalizedSearch ? 0 : titleText.startsWith(normalizedSearch) ? 0 : titleText.includes(normalizedSearch) ? 1 : 2;
      return { item, searchable, score };
    })
    .filter(entry => !searchTerms.length || searchTerms.every(term => entry.searchable.includes(term)))
    .sort((a, b) => a.score - b.score || String(b.item.created_at || "").localeCompare(String(a.item.created_at || "")))
    .map(entry => entry.item);

  return <main className="audio-notes-page">
    <header className="an-header">
      <button type="button" onClick={onBack}>← Back</button>
      <div><span>STUDY HUB • AUDIO LEARNING</span><h1>🎧 {staff ? "Audio Notes Creator" : "Audio Library"}</h1><p>{staff ? "Owner/Admin Studio" : "अपनी Audio Notes सुनें"}</p></div>
      <button type="button" onClick={() => { load(); loadMaterials(); }}>↻ Refresh</button>
    </header>
    {error && <p className="an-alert error" role="alert">{error}</p>}
    {notice && <p className="an-alert" role="status">{notice}</p>}
    {staff && <section className="an-panel">
      <h2>🎙️ Audio Studio • Voice Generate & Publish</h2>
      <p className="an-hint">PDF upload करें या Notes paste करें। STUDY HUB के अंदर ही Hindi/English voice generate करें, Preview सुनें और एक क्लिक में publish करें।</p>
      <div className="an-grid">
        <label>Course<select value={course} onChange={e=>setCourse(e.target.value)}>{UPLOAD_COURSES.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Board<select value={board} onChange={e=>setBoard(e.target.value)}>{BOARDS.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Class<select value={className} onChange={e=>setClassName(e.target.value)}>{CLASSES.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Medium<select value={medium} onChange={e=>setMedium(e.target.value)}>{MEDIUMS.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Subject<select value={subject} onChange={e=>setSubject(e.target.value)}>{subjects.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Chapter<select value={chapter} onChange={e=>setChapter(e.target.value)} disabled={!chapterCatalogReady || chapterOptions.length === 0}><option value="">{!chapterCatalogReady ? "अध्याय लोड हो रहे हैं..." : chapterOptions.length ? "अध्याय चुनें..." : "इस Subject के अध्याय उपलब्ध नहीं"}</option>{chapterOptions.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select>{chapterOptions.length === 0 && chapterCatalogReady && <small>इस Subject के लिए सूची नहीं मिली। अध्याय का नाम लिखने के लिए नीचे का विकल्प चुनें।</small>}</label>
        {chapterCatalogReady && chapterOptions.length === 0 && <label>Chapter Name<input value={chapter} onChange={e=>setChapter(e.target.value)} placeholder="अध्याय का नाम लिखें"/></label>}
        <label>Audio Type<select value={audioType} onChange={e=>setAudioType(e.target.value)}>{materialTypes.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Audio Title<input value={title} onChange={e=>{setTitle(e.target.value);setTitleTouched(true);}} placeholder="Selections से अपने आप बनेगा"/></label>
        <label>Voice Engine<select value={ttsProvider} onChange={e=>setTtsProvider(e.target.value)}><option value="gemini">Gemini TTS • Cloud</option>{MITHI_ASSETS_AVAILABLE && <option value="mithi">Mithi Tiny • On-device</option>}</select></label>
        <label>Voice<select value={voice} onChange={e=>setVoice(e.target.value)}><option value="female">{ttsProvider === "mithi" ? "Female • Charvi" : "Female Voice"}</option><option value="male">{ttsProvider === "mithi" ? "Male • Satvik" : "Male Voice"}</option></select></label>
        <label>Voice Language<select value={language} onChange={e=>setLanguage(e.target.value)}><option>Hindi</option><option>English</option></select></label>
        <label>Access<select value={access} onChange={e=>setAccess(e.target.value)}><option value="free">Free</option><option value="premium">Premium</option></select></label>
        {access === "premium" && <label className="an-wide">जिस Premium Study Material की खरीद पर Audio खुलेगा
          <select value={relatedMaterialId} onChange={e=>setRelatedMaterialId(e.target.value)}>
            <option value="">Premium material चुनें...</option>
            {materials.map(material=><option key={material.id} value={material.id}>{material.title} • {material.board || ""} • {material.class_name || ""} • {material.subject || ""}</option>)}
          </select>
        </label>}
        <label className="an-wide">Source PDF (optional)<input type="file" accept="application/pdf,.pdf" onChange={e=>handlePdf(e.target.files?.[0] || null)}/>{extracting && <small>PDF से text निकाला जा रहा है...</small>}</label>
        <label className="an-wide">Notes Paste / PDF से निकला Text<textarea value={notes} onChange={e=>setNotes(e.target.value)} rows="8" placeholder="यहाँ पूरा Hindi/English notes paste करें..."/><small>{notes.length.toLocaleString("en-IN")} / {MAX_TEXT.toLocaleString("en-IN")} characters</small></label>
      </div>
      <div className="an-actions">
        <button type="button" disabled={generating || extracting || busy || processing || !notes.trim()} onClick={generateAudio}>{generating ? "Voice बन रही है..." : progress > 0 && progress < 100 ? "↻ Resume / आगे Generate करें" : "🎙️ Generate Voice"}</button>
        {audio && /\.wav$/i.test(audio.name) && <button type="button" disabled={converting || busy || generating || processing} onClick={convertToMp3}>{converting ? "MP3 बन रही है..." : "Convert to MP3"}</button>}
        <label className="an-file-fallback">Already have MP3/WAV? <input type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" onChange={e=>handleAudio(e.target.files?.[0] || null)}/></label>
      </div>
      {(generating || progress > 0) && <div className="an-progress-wrap"><div className="an-progress-label"><span>{progressLabel}</span><b>{progress}%</b></div><div className="an-progress-track"><div className="an-progress-fill" style={{width: progress + "%"}}/></div><small className="an-hint">{ttsProvider === "gemini" ? "इस run में नए Gemini Parts के अनुरोध: " + apiPartsRequested + " • पुराने सुरक्षित Parts दोबारा नहीं भेजे जाते।" : "Mithi Tiny आपके device पर एक-एक Part बनाता है; कोई Gemini API request नहीं जाती।"}</small></div>}
      {audio && <section className="an-audio-controls">
        <div className="an-audio-controls-head"><b>🎚️ Audio Editing Studio</b><span>Generate के बाद आवाज़ बदलें</span></div>
        <label className="an-control">Speed <strong>{Number(speed).toFixed(2)}×</strong>
          <input type="range" min="0.75" max="1.5" step="0.05" value={speed} onChange={e=>setSpeed(Number(e.target.value))}/>
          <small>धीमी 0.75× · सामान्य 1.00× · तेज़ 1.50×</small>
        </label>
        <label className="an-control">Pitch / आवाज़ की मोटाई <strong>{pitch > 0 ? "+" : ""}{pitch} semitone</strong>
          <input type="range" min="-6" max="6" step="1" value={pitch} onChange={e=>setPitch(Number(e.target.value))}/>
          <small>भारी −6 · सामान्य 0 · पतली +6</small>
        </label>
        <label className="an-control">Volume <strong>{volume}%</strong>
          <input type="range" min="0" max="150" step="5" value={volume} onChange={e=>setVolume(Number(e.target.value))}/>
          <small>कम 0% · सामान्य 100% · अधिक 150%</small>
        </label>
        <div className="an-actions">
          <button type="button" disabled={processing || generating || busy} onClick={applyAudioSettings}>{processing ? "बदलाव लागू हो रहे हैं..." : "✓ Apply Changes"}</button>
          <button type="button" disabled={processing || generating || busy} onClick={resetAudioSettings}>↺ Reset</button>
        </div>
        <p className="an-hint">Apply Changes के बाद बनी edited WAV ही Preview, MP3 conversion और Publish में इस्तेमाल होगी। Reset से मूल आवाज़ वापस मिलेगी।</p>
      </section>}
      {audio && <div className="an-preview"><b>🎧 Preview • {audio.name} • {(audio.size / (1024 * 1024)).toFixed(1)} MB</b><audio controls preload="metadata" src={previewUrl}/><div className="an-actions"><button type="button" onClick={downloadEditedAudio}>↓ Download Edited Audio</button>{profile?.role === "owner" && <button type="button" disabled={busy || generating || processing} onClick={() => saveAudioDraft().catch(e => setError(e.message || "Voice save नहीं हो सकी।"))}>{busy ? "Saving..." : draftSavedId ? "✓ Saved to Owner Library" : "⬆ Save to Owner Library"}</button>}</div></div>}
      {profile?.role === "owner" && <div className="an-actions"><button type="button" disabled={busy || generating || extracting || converting || processing || !audio} onClick={publish}>{busy ? "Uploading..." : "⬆ Publish to Students"}</button></div>}
      {busy && <div className="an-progress-wrap"><div className="an-progress-label"><span>Audio Library में upload</span><b>{uploadProgress}%</b></div><div className="an-progress-track"><div className="an-progress-fill" style={{width: uploadProgress + "%"}}/></div></div>}
      <p className="an-hint">लंबे Notes छोटे Parts में बनते हैं। हर पूरा Part इसी browser में सुरक्षित रहता है; Generate दोबारा दबाने पर केवल छूटे हुए Parts बनेंगे। सभी Parts अपने-आप एक WAV में जुड़ेंगे। MP3 conversion browser में होती है। {ttsProvider === "mithi" ? "Mithi Tiny में पहली बार लगभग 50 MB browser engine files डाउनलोड हो सकती हैं; उसके बाद browser cache मदद करेगा। Text और generation आपके device पर रहते हैं; Gemini API quota नहीं लगती। कमजोर फोन पर धीमा चल सकता है और voice quality Gemini से अलग हो सकती है।" : "Gemini TTS के लिए Cloudflare Pages में पहले से configured GEMINI_API_KEY जरूरी है; provider usage के अनुसार शुल्क/सीमा हो सकती है।"} Scanned PDF के लिए OCR अभी उपलब्ध नहीं है।</p>
    </section>}
    <section className="an-panel">
      <div className="an-library-head"><h2>{profile?.role === "owner" ? "Owner Saved Voice Library • Draft + Published" : staff ? "Published Audio Library" : "Available Audio Notes"}</h2><div className="an-library-tools"><input type="search" value={librarySearch} onChange={e=>setLibrarySearch(e.target.value)} placeholder="🔎 Audio lecture खोजें: title, subject, chapter..." aria-label="Search audio lectures"/>{staff && <select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter audio access"><option value="all">All</option><option value="free">Free</option><option value="premium">Premium</option></select>}</div></div>
      {loading ? <p>Loading...</p> : visible.length === 0 ? <p>{normalizedSearch ? "इससे मिलता-जुलता कोई Audio Lecture नहीं मिला।" : "अभी कोई Audio Note उपलब्ध नहीं है।"}</p> : <div className="an-list">{visible.map(item=><article className="an-item" key={item.id}><div className="an-item-info"><b>{item.title}</b><small>{item.board} • {item.class_name} • {item.subject} • {item.chapter}</small><span>{item.status === "draft" ? "DRAFT • केवल Owner/Admin" : "PUBLISHED"} • {item.access_tier.toUpperCase()} • {item.audio_format.toUpperCase()} • {item.voice}</span></div><div className="an-actions"><button type="button" onClick={()=>play(item)}>▶ Play</button><button type="button" onClick={()=>download(item)}>↓ Download</button>{profile?.role === "owner" && item.status === "draft" && <button type="button" disabled={busy} onClick={()=>publishSavedVoice(item)}>⬆ Publish to Students</button>}{staff && <button type="button" disabled={busy} onClick={()=>deleteSavedVoice(item)}>🗑 Delete</button>}</div></article>)}</div>}
      <audio id="audio-player" controls preload="auto"/>
    </section>
  </main>;
}