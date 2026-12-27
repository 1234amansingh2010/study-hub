const MODEL_BASE = new URL(`${import.meta.env.BASE_URL}mithi/`, window.location.origin).href;
const WORKER_URL = new URL(`${import.meta.env.BASE_URL}mithi/worker.mjs`, window.location.origin);

const STARTUP_TIMEOUT_MS = 240000;
const SYNTHESIS_TIMEOUT_MS = 240000;

let worker = null;
let readyPromise = null;
let nextRequestId = 0;
let progressHandler = null;
const pending = new Map();

function resetWorker(error) {
  const current = worker;
  worker = null;
  readyPromise = null;
  current?.terminate();
  for (const request of pending.values()) {
    window.clearTimeout(request.timeout);
    request.reject(error);
  }
  pending.clear();
}

function createWorker(onProgress) {
  progressHandler = onProgress;
  const nextWorker = new Worker(WORKER_URL, { type: "module" });
  worker = nextWorker;

  readyPromise = new Promise((resolve, reject) => {
    let ready = false;
    const startupTimeout = window.setTimeout(() => {
      if (ready) return;
      const error = new Error(
        "Mithi Tiny का text frontend 4 मिनट में शुरू नहीं हुआ। संभव है browser में Pyodide या language files लोड न हो रही हों। Internet connection जाँचें; फिर पेज reload करके दोबारा कोशिश करें।"
      );
      resetWorker(error);
      reject(error);
    }, STARTUP_TIMEOUT_MS);

    const fail = reason => {
      const error = reason instanceof Error ? reason : new Error(String(reason || "Mithi Tiny Worker असफल रहा।"));
      window.clearTimeout(startupTimeout);
      if (!ready) {
        ready = true;
        reject(error);
      }
      resetWorker(error);
    };

    nextWorker.onmessage = event => {
      const message = event.data || {};
      if (message.type === "progress") {
        progressHandler?.(message);
        return;
      }

      if (message.type === "ready") {
        if (!ready) {
          ready = true;
          window.clearTimeout(startupTimeout);
          resolve(nextWorker);
        }
        return;
      }

      if (message.type === "chunk") {
        const request = pending.get(message.id);
        if (request && message.audio) {
          request.chunks.push(message.audio instanceof Float32Array ? message.audio : new Float32Array(message.audio));
        }
        return;
      }

      if (message.type === "done") {
        const request = pending.get(message.id);
        if (!request) return;
        pending.delete(message.id);
        window.clearTimeout(request.timeout);
        const length = request.chunks.reduce((total, chunk) => total + chunk.length, 0);
        const samples = new Float32Array(length);
        let offset = 0;
        for (const chunk of request.chunks) {
          samples.set(chunk, offset);
          offset += chunk.length;
        }
        request.resolve(samples);
        return;
      }

      if (message.type === "error") {
        const error = new Error(message.message || "Mithi Tiny voice generate नहीं कर सका।");
        const request = pending.get(message.id);
        if (request) {
          pending.delete(message.id);
          window.clearTimeout(request.timeout);
          request.reject(error);
        } else {
          fail(error);
        }
      }
    };

    nextWorker.onerror = event => {
      const detail = [event.message, event.filename, event.lineno ? "line " + event.lineno : ""].filter(Boolean).join(" • ");
      fail(new Error(detail || "Mithi Tiny Worker शुरू नहीं हो सका।"));
    };
    nextWorker.onmessageerror = () => fail(new Error("Browser Mithi Tiny का response पढ़ नहीं सका।"));

    try {
      nextWorker.postMessage({ type: "init", base: MODEL_BASE, threads: 1, frontend: true });
    } catch (error) {
      fail(error);
    }
  });

  return readyPromise;
}

export async function synthesizeMithiTiny(text, { language = "hi", voice = "charvi", onProgress } = {}) {
  if (typeof Worker === "undefined") throw new Error("इस browser में local TTS Worker supported नहीं है।");
  if (!String(text || "").trim()) throw new Error("बोलने के लिए Notes खाली हैं।");
  if (!["hi", "en"].includes(language)) throw new Error("Mithi Tiny केवल Hindi और English mode में configured है।");
  if (!["charvi", "satvik"].includes(voice)) throw new Error("Mithi Tiny voice selection सही नहीं है।");

  if (!worker || !readyPromise) createWorker(onProgress);
  else progressHandler = onProgress;

  const modelWorker = await readyPromise;
  const id = ++nextRequestId;

  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      const error = new Error("Mithi Tiny का voice generation 4 मिनट से आगे नहीं बढ़ा। Device पर memory या browser processing की समस्या हो सकती है। पेज reload करके छोटे text से जाँचें।");
      resetWorker(error);
    }, SYNTHESIS_TIMEOUT_MS);

    pending.set(id, { resolve, reject, chunks: [], timeout });
    try {
      modelWorker.postMessage({ type: "synth", id, text: String(text), lang: language, voice, opts: {}, pieces: null });
    } catch (error) {
      pending.delete(id);
      window.clearTimeout(timeout);
      reject(error);
    }
  });
}

export function stopMithiTiny() {
  worker?.postMessage({ type: "stop" });
  const error = new Error("Mithi Tiny generation रोक दी गई।");
  for (const request of pending.values()) {
    window.clearTimeout(request.timeout);
    request.reject(error);
  }
  pending.clear();
}
