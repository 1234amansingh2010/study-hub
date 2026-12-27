// Fetch pinned Mithi Tiny browser-runtime assets before Vite builds the app.
// TTS inference stays on the user's device; no TTS API/server is called.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const root = join(process.cwd(), "public", "mithi");
const marker = join(process.cwd(), "src", "mithiAssetsAvailable.js");
const SPACE = "https://huggingface.co/spaces/Oomni/mithi-tiny-demo/resolve/3638bcfb4a32ba0c0953e0fae7bfbfcb48b8c587/";
const MODEL = "https://huggingface.co/Oomni/mithi-tiny/resolve/b56ed156bbcbd059bc70985542c01c16ed1d06ef/";
const files = [
  ...[
    "worker.mjs", "decoder_worker.mjs", "engine.mjs", "espeak_g2p.mjs", "mithi_en.zip", "mithi_py.zip",
    "vendor/espeak/COPYING", "vendor/espeak/espeak-ng.data", "vendor/espeak/espeak-ng.js",
    "vendor/ort/ort-wasm-simd-threaded.mjs", "vendor/ort/ort.wasm.min.mjs"
  ].map(path => [SPACE + path, path]),
  ...[
    "decoder.onnx.gz", "reader.onnx.gz", "word_encoder.onnx.gz", "writer_kv.onnx.gz",
    "writer_mem.onnx.gz", "depth.bin.gz", "depth.json", "files.json", "mithi.json",
    "old2new.npy.gz", "spiece.model.gz", "voices.json", "LICENSE"
  ].map(path => [MODEL + (path === "LICENSE" ? path : "onnx/" + path), path === "LICENSE" ? path : "onnx/" + path])
];

const required = ["worker.mjs", "engine.mjs", "mithi_en.zip", "mithi_py.zip", "onnx/files.json", "LICENSE"];
if (required.every(path => existsSync(join(root, path)))) {
  writeFileSync(marker, "export const MITHI_ASSETS_AVAILABLE = true;\n");
  console.log("[mithi] pinned browser assets already exist");
  process.exit(0);
}

try {
  rmSync(root, { recursive: true, force: true });
  await Promise.all(files.map(async ([url, path]) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw new Error(path + ": HTTP " + response.status);
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    let bytes = Buffer.from(await response.arrayBuffer());
    if (path === "worker.mjs") {
      const from = 'url.endsWith(".gz")&&(body=';
      if (!bytes.toString().includes(from)) throw new Error("Upstream worker changed; review its gzip handling before updating.");
      bytes = Buffer.from(bytes.toString().replace(from, 'url.endsWith(".gz")&&!/gzip/i.test(r.headers.get("content-encoding")||"")&&(body='));
    }
    writeFileSync(target, bytes);
  }));
  writeFileSync(marker, "export const MITHI_ASSETS_AVAILABLE = true;\n");
  console.log("[mithi] pinned browser TTS assets are ready");
} catch (error) {
  rmSync(root, { recursive: true, force: true });
  writeFileSync(marker, "export const MITHI_ASSETS_AVAILABLE = false;\n");
  console.warn("[mithi] browser TTS assets unavailable; Gemini remains available:", error.message);
}
