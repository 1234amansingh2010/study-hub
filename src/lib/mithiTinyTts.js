const MODEL_BASE = new URL(`${import.meta.env.BASE_URL}mithi/`, window.location.origin).href;
const WORKER_URL = new URL(`${import.meta.env.BASE_URL}mithi/worker.mjs`, window.location.origin);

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
  for (const request of pending.values()) request.reject(error);
  pending.clear();
}

function createWorker(onProgress) {
  progressHandler = onProgress;
  const nextWorker = new Worker(WORKER_URL, { type: "module" });
  worker = nextWorker;
  readyPromise = new Promise((resolve, reject) => {
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      const error = new Error("Mithi Tiny को load होने में बहुत समय लग रहा है। Internet connection जाँचें और फिर कोशिश करें।");
      resetWorker(error);
      reject(error);
    }, 180000);

    const fail = error => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      resetWorker(error instanceof Error ? error : new Error(String(error)));
      reject(error instanceof Error ? error : new Error(String(error)));
    };

    nextWorker.onmessage = event => {
      const message = event.data || {};
      if (message.type === "progress") {
        progressHandler?.(message);
      } else if (message.type === "ready") {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          resolve(nextWorker);
        }
      } else if (message.type === "chunk") {
        const request = pending.get(message.id);
        if (request && message.audio) {
          request.chunks.push(message.audio instanceof Float32Array ? message.audio : new Float32Array(message.audio));
        }
      } else if (message.type === "done") {
        const request = pending.get(message.id);
        if (!request) return;
        pending.delete(message.id);
        const length = request.chunks.reduce((total, chunk) => total + chunk.length, 0);
        const samples = new Float32Array(length);
        let offset = 0;
        for (const chunk of request.chunks) {
          samples.set(chunk, offset);
          offset += chunk.length;
        }
        request.resolve(samples);
      } else if (message.type === "error") {
        const error = new Error(message.message || "Mithi Tiny voice generate नहीं कर सका।");
        const request = pending.get(message.id);
        if (request) {
          pending.delete(message.id);
          request.reject(error);
        } else {
          fail(error);
        }
      }
    };

    nextWorker.onerror = event => fail(new Error(event.message || "Mithi Tiny Worker शुरू नहीं हो सका।"));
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
    pending.set(id, { resolve, reject, chunks: [] });
    try {
      modelWorker.postMessage({ type: "synth", id, text: String(text), lang: language, voice, opts: {}, pieces: null });
    } catch (error) {
      pending.delete(id);
      reject(error);
    }
  });
}

export function stopMithiTiny() {
  worker?.postMessage({ type: "stop" });
  const error = new Error("Mithi Tiny generation रोक दी गई।");
  for (const request of pending.values()) request.reject(error);
  pending.clear();
}
