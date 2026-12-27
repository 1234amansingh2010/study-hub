# Mithi Tiny browser TTS — third-party notices

Study Hub optionally bundles the Mithi Tiny browser inference runtime.

- Model: Oomni/mithi-tiny, Apache License 2.0, pinned to revision b56ed156bbcbd059bc70985542c01c16ed1d06ef. The upstream LICENSE is included as `LICENSE`.
- Browser runtime: Oomni/mithi-tiny-demo, pinned to revision 3638bcfb4a32ba0c0953e0fae7bfbfcb48b8c587. The runtime's upstream license is Apache-2.0.
- ONNX Runtime Web 1.20.1: MIT license; runtime files are included under `vendor/ort/`.
- eSpeak NG: GPL-3.0-or-later; its license text is included at `vendor/espeak/COPYING`. Upstream source: https://github.com/espeak-ng/espeak-ng
- Pyodide 0.26.4 is loaded from its public CDN and is distributed under the Mozilla Public License 2.0; https://github.com/pyodide/pyodide

The Mithi inference worker runs locally in the browser. Text is not sent to a TTS API. The first use downloads model/runtime assets; browser caching may reduce later downloads. The model offers two voices: Satvik (male) and Charvi (female). It may sound less natural than cloud TTS and can mispronounce some words.
