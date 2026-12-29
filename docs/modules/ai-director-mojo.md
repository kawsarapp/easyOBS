# Module Note: AI Auto-Director, News Script/SEO Generator, Offline Whisper Translation, Viral Bangla Reels, MoJo Bot & 1-Click Tunnel (`v1.2.0`)

**Package/App Scope:** `@kawsar/shared` (`schemas/aiDirector.ts`), `@kawsar/media-worker` (ASS Bangla Burn-In Reels), `@kawsar/server` (`AiDirectorMojoService`, Migration `007_phase8_aidirector_mojo`), `@kawsar/overlay` (`.kawsar-caption-translated`), `@kawsar/studio-ui` (`AiDirectorAndMojoTab.tsx`)
**Owner / Namespace:** `kawsar` (`bd.kawsar.easyobs`, `kawsar_easyobs_viral_*`, `kawsar_easyobs_mojo_*`, `kawsar_easyobs_ai_tk_*`)
**Implemented In:** Phase 8 (`v1.2.0`, `schemaVersion: 7`)
**Cross-Platform Parity:** Windows 10/11 & Linux (`spawn(..., { shell: false })`, libass UTF-8 `.ass` subtitle burn-in with bundled `assets/fonts/NotoSansBengali-Bold.ttf`, Windows/Linux binary detection for `cloudflared` & `tailscale`)

---

## 1. Architecture & Components

### A. AI Auto Camera / Active-Speaker Director (`F-AI-04`)
- Hooks directly into WebRTC `webrtc:speaking` events and `POST /api/v1/aidirector/director/simulate-speaker`.
- Enforces configurable `cooldownSeconds` hysteresis so brief coughs or cross-talk never trigger jarring cuts.
- Automatically updates `StudioRoomService.spotlightPeerId` AND calls `obsBridge.switchScene(mappedScene)` when connected to OBS.

### B. AI Instant News Script, Ticker & SEO Generator (`F-AI-05`)
- Parses Bangla (`।` sentence boundary aware) & English notes or fetched article URLs into:
  - Broadcast Lower-Third Headline & Subheadline
  - 3–5 Ticker items (`AI ডেস্ক`)
  - Structured Anchor Teleprompter Script (`[অ্যাঙ্কর ওপেনিং]`, `[প্রধান শিরোনাম]`, `[বিস্তারিত বুলেটিন]`, `[ক্লোজিং]`)
  - YouTube / Facebook SEO Title, Description & Tags
- Works 100% offline via built-in broadcast heuristic extractor, with config slots for local Ollama (`http://127.0.0.1:11434/api/generate`) or OpenAI-compatible APIs.
- 1-click `POST /api/v1/aidirector/news/apply` populates Preview lower-third + tickers AND loads the script into the Mirrored Teleprompter.

### C. Offline Whisper.cpp Bridge & Bilingual Dual-Line Subtitles (`F-AI-06`)
- Pings local `whisper.cpp` HTTP inference server (`POST /api/v1/aidirector/whisper/check`).
- Supports Bangla↔English live translation (`offline_glossary` built-in + optional `libretranslate` / `ollama_local` endpoint), rendering a crisp yellow 2nd line (`.kawsar-caption-translated`) directly inside `.kawsar-caption-box` on the On-Air overlay.

### D. Viral Moment Detector & Burned-In Bangla Captioned 9:16 Reels (`F-AI-07`)
- Generates temporary UTF-8 ASS subtitle scripts styled for `1080×1920` vertical video (`KawsarViral`, `Noto Sans Bengali`, bold yellow on semi-transparent dark pill, `MarginV=340`) and renders via FFmpeg `ass=filename=...:fontsdir=<assets/fonts>` (libass + HarfBuzz Bangla conjunct shaping!).
- Exports ready-to-upload MP4 files under `/uploads/clips/kawsar_easyobs_viral_*_captioned_9x16.mp4`.

### E. Telegram & WhatsApp Field Reporter Bot (`F-MOJO-01`)
- Stores Telegram Bot Token safely in isolated SQLite table `mojo_secrets` and runs Telegram Bot API `getUpdates` long-polling.
- Exposes universal WhatsApp/MoJo webhook `POST /api/v1/mojo/webhook` feeding an editorial Review Queue with 1-click **`Go Live` (Lower-Third)**, **`টিকার` (Ticker Preview)**, **`PiP/Quote Card`**, or **`Reject`**.

### F. 1-Click Zero-Config Public HTTPS Tunnel (`F-MOJO-02`)
- Auto-detects installed `cloudflared` (PATH + `~/.local/bin/cloudflared` / Windows Program Files) & `tailscale` binaries.
- Launches `cloudflared tunnel --url http://127.0.0.1:<port>` (or reads `tailscale status --json`) and surfaces the live `https://*.trycloudflare.com` URL with 1-click Copy for nationwide 4G guest/camera/scorer invites.

---

## 2. Database Migration (`schemaVersion: 7`)
- Migration `007_phase8_aidirector_mojo` creates `aidirector_mojo_state` and `mojo_secrets` tables with automatic `kawsar_easyobs.db.bak-v6` pre-migration backup.
