# STUDY HUB Audio Notes — implementation plan

## Status
This is an isolated implementation plan on `feature/audio-notes-creator`. It does not change production, existing materials, authentication, coins, notifications, or Supabase data.

## Agreed product scope
- Staff: Owner and Admin Audio Notes Creator.
- Students: separate Audio Library.
- Inputs: PDF upload and pasted notes.
- Voices: Mithi Tiny Satvik (male) and Charvi (female).
- Access: Free and Premium.
- Output: WAV first; MP3 only after a real encoder is integrated and verified.
- Mobile-first, Hindi-first UI.

## Verified TTS engine
Mithi Tiny is Apache-2.0, supports Hindi and 10 other Indian languages, offers Satvik and Charvi, and produces 24 kHz mono audio. Its repository documents an ONNX folder for its browser demo. Keep the upstream LICENSE and attribution with redistributed model/runtime assets.

Upstream: https://huggingface.co/Oomni/mithi-tiny
Demo: https://huggingface.co/spaces/Oomni/mithi-tiny-demo

## Implementation gates
1. Integrate the actual browser ONNX inference pipeline and verify both voices produce playable PCM/WAV in Chrome Android. A successful upstream demo test alone is not proof that the engine is integrated into Study Hub.
2. Add PDF text extraction (including a clear OCR-unavailable message for scanned PDFs), text cleanup, chunking, progress, cancellation, and retry.
3. Add a dedicated `audio_notes` metadata table and a separate private `audio-notes` storage bucket. Do not modify the existing `study-materials` bucket or its policies.
4. Add RLS and Storage policies based on the existing trusted role/permission helpers. Students must only receive Free audio or Premium audio for which existing purchase/grant authorization is verified. Never expose a service-role key in the browser.
5. Add staff creator and student library routes in `src/App.jsx`, keeping the feature isolated and preserving the global back-button behavior.
6. Verify upload, playback, premium denial/allow cases, download setting, mobile memory limits, and production build before opening a PR for review.

## Data and security design
Suggested metadata fields: id, title, board, class_name, subject, chapter, medium, voice, format, access_tier, storage_path, download_enabled, duration_seconds, status, created_by, created_at, updated_at.

Use a private bucket. Store audio objects under an owner-controlled path and use authenticated access. Premium object access must be authorized server-side or through a policy that checks the actual purchase/grant schema; do not assume table columns or grant access to all authenticated users.

## Export notes
- WAV is the initial target because Mithi documents 24 kHz WAV output.
- MP3 is not available merely by renaming WAV/WebM. Add a tested MP3 encoder before enabling MP3 export.
- Browser SpeechSynthesis can be used only as a fallback preview, not as a substitute for Mithi-generated downloadable audio.

## Current limitation
The model's ONNX assets are listed upstream, but the demo's complete browser inference implementation has not yet been ported into this repository. Do not show a Generate/Download success state until the real synthesis pipeline is integrated and tested.
