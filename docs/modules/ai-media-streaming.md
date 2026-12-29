# Module Note: AI Subtitles, 9:16 Reels Clip Maker, Teleprompter & Multi-RTMP / SRT (`v0.5.0`)

**Package/App Scope:** `@kawsar/media-worker`, `@kawsar/shared` (`schemas/production.ts`), `@kawsar/server` (`ProductionToolsService`), `@kawsar/overlay` (Captions & SRT Fallback Slate), `@kawsar/studio-ui` (`AiAndMediaTab`, `TeleprompterView`)
**Owner / Namespace:** `kawsar` (`bd.kawsar.easyobs`, `kawsar_easyobs_clip_*`, `kawsar_easyobs_rtmp_*`, `kawsar_easyobs_cap_*`)
**Implemented In:** Phase 5 (`v0.5.0`, `schemaVersion: 5`)
**Cross-Platform Parity:** Windows 10/11 & Linux (`spawn("ffmpeg", args, { shell: false })`, OS-neutral `path.join` clip paths)

---

## 1. Architecture & Components

### A. Real-Time Bangla / English Auto Captions (`F-AI-01`)
- **Pluggable STT Provider Config (`CaptionsState`):** Supports `browser_speech` (built-in Chromium Web Speech API with `bn-BD` / `en-US` continuous interim + final transcription), plus offline/cloud adapter slots (`whisper_local`, `vosk_local`, `cloud_webhook`) pushing directly to `POST /api/v1/captions/push`.
- **Sanitization & History:** Every caption is strictly stripped via `sanitizeText(text, 360)` before broadcast and persisted in the recent 50-entry caption log.
- **Overlay Renderer (`.kawsar-caption-box`):** Positioned cleanly above the lower-third & alert ribbons with configurable font size (`22px–48px`), dimmed italic interim text, and automatic expiration after `clearAfterSeconds`.

### B. 1-Click 9:16 Reels / Shorts Clip Maker (`F-AI-02`)
- **Dedicated Media Worker (`packages/media-worker`):**
  - Uses Node `child_process.spawn("ffmpeg", args, { shell: false })` — safe from command injection on both Windows and Linux.
  - Supports two broadcast-ready vertical framing pipelines (`1080×1920`, `H.264` + `AAC`, `+faststart` for instant mobile playback):
    - **`center_crop`:** `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1`
    - **`blur_pad`:** Dual-branch blurred full-height background (`boxblur=20:5`) with sharp centered `1080px` foreground overlay.
  - Automatically picks the latest OBS Replay/Highlight clip from `uploads/highlights/` (or synthesizes a clean 16:9 SMPTE demo clip via `generateDemoSourceClip` when OBS isn't actively recording, allowing offline testing anytime).
- **Direct MP4 Download:** Rendered vertical clips are saved under `uploads/clips/kawsar_easyobs_clip_<id>_reel_9x16.mp4` and exposed immediately in Studio UI with a 1-click MP4 download button.

### C. Synchronized Mirrored Anchor Teleprompter (`F-AI-03`)
- **Producer Control (`AiAndMediaTab.tsx`):** Edit Bangla/English anchor script live, Play/Pause scroll, reset to top (`scrollCommandId` jump sync), adjust speed (`10–150 px/s`) and font size (`30–100 px`), and toggle Horizontal Mirror (`scaleX(-1)`) or Vertical Flip (`scaleY(-1)`) for beam-splitter teleprompter glass.
- **Standalone Anchor View (`/?view=prompter`, `TeleprompterView.tsx`):** Pure-black `#000000` high-contrast view with a fixed red eye-line reading bar (`top: 34%`), smooth `requestAnimationFrame` scrolling, Spacebar local pause/resume, and inner-content mirroring so the scroll bar stays naturally on the right edge.

### D. Multi-Destination RTMP, Clean/Dirty Recording & SRT Fallback (`F-OBS-02`, `F-PROD-05`)
- **Multi-RTMP Relay (`MultiRtmpRelayController`):** Builds fault-tolerant FFmpeg `tee` muxer outputs (`[f=flv:onfail=ignore]<url><key>|...`) so a drop on one platform (e.g., Facebook) never kills YouTube or custom RTMP.
- **Secret Isolation (`rtmp_secrets` table):** Raw stream keys are persisted strictly in SQLite `rtmp_secrets` and never leaked in API/WebSocket state (`streamKeyMasked` shows `abc••••••xyz`).
- **Clean/Dirty Recording Preset:** Switch between `clean_and_dirty` (clean camera feed without graphics + overlaid dirty feed) and `dirty_only`.
- **SRT Field Ingest & Automatic Fallback Slate:** Tracks SRT listener URL (e.g. `srt://0.0.0.0:9000?mode=listener&latency=300` for Larix Broadcaster / 4G field units). Whenever `signalStatus` transitions to `reconnecting` while SRT auto-fallback is enabled, `fallbackSlateActive` automatically engages `.kawsar-srt-fallback` on the On-Air overlay (`● SRT FIELD SIGNAL · RECONNECTING`) and clears automatically upon `connected`.

---

## 2. Database Migration (`schemaVersion: 5`)
- Migration `005_phase5_ai_media_streaming` creates:
  - `production_tools_state (brand_id TEXT PRIMARY KEY, state_json TEXT NOT NULL, updated_at INTEGER NOT NULL)`
  - `rtmp_secrets (dest_id TEXT PRIMARY KEY, brand_id TEXT NOT NULL, stream_key TEXT NOT NULL, updated_at INTEGER NOT NULL)`
- Automatically saves `kawsar_easyobs.db.bak-v4` prior to migration.

---

## 3. REST & WebSocket Contract
- **WebSocket Event:** `{ type: "production:sync", production: ProductionToolsState }`
- **REST Routes:**
  - `GET /api/v1/production`
  - `PUT /api/v1/captions/config`, `POST /api/v1/captions/push`, `POST /api/v1/captions/clear`
  - `PUT /api/v1/teleprompter`
  - `POST /api/v1/clips/bookmark`, `POST /api/v1/clips/:id/render`, `DELETE /api/v1/clips/:id`
  - `POST /api/v1/streaming/destinations`, `DELETE /api/v1/streaming/destinations/:id`, `PUT /api/v1/streaming/recording-mode`
  - `PUT /api/v1/streaming/srt`

---

## 4. Future Upgrade Notes
- **Local Offline Whisper (`whisper.cpp`):** Plug a local `whisper-server` HTTP daemon or WebSocket bridge into `POST /api/v1/captions/push` with `provider: "whisper_local"` for 100% offline Bangla/English speech-to-text without changing any overlay or UI code.
- **MediaMTX Auto-Webhook for SRT:** Point MediaMTX `runOnNotReady` / `runOnReady` hooks at `PUT /api/v1/streaming/srt` (`signalStatus: "reconnecting"` / `"connected"`) for zero-touch automated 4G field failover.
