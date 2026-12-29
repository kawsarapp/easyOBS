# Phased Implementation & Work Plan (`PLAN.md`)

This document outlines the exact execution order from **Phase 0 (Foundation)** to **Phase 6 (Production Packaging & Hardening)**, ensuring **Windows PC and Linux** parity at every milestone, clean modular code, and continuous documentation updates.

---

## Guiding Principles
1. **Windows + Linux Parity at Every Phase:** Never merge OS-specific code without an OS adapter (`win32` / `linux`) and verification.
2. **Fresh, Modular Codebase:** Strict TypeScript, shared versioned Zod contracts, plugin-style domain modules, zero copy-paste sprawl.
3. **Documentation-First Discipline:** Every completed step updates `docs/FEATURES.md`, `docs/WORKLOG.md`, `docs/UPGRADE_NOTES.md`, and its module doc under `docs/modules/`.
4. **Shippable Vertical Slices:** At the end of every phase, the software is runnable, testable in OBS Studio, and genuinely usable on-air.

---

## Phase 0 — Repository Foundation, Cross-Platform Architecture & Tooling
**Goal:** Establish a clean, scalable monorepo with CI checks, font assets, schema versioning, and Windows/Linux path abstractions.

### Tasks
- [x] **0.1** Initialize Git repo, npm workspaces monorepo (`apps/*`, `packages/*`), root `tsconfig.base.json`, Vitest test runner.
- [x] **0.2** Create `packages/shared`: versioned state schemas (`schemaVersion: 1`), Zod validators, XSS sanitization helpers, WebSocket event protocol types, OS path resolver (`win32` vs `linux` native & Flatpak OBS directories).
- [x] **0.3** Bundle offline open-source Bangla & English font pack in `assets/fonts/` (`Noto Sans Bengali`, `Noto Serif Bengali`, `Noto Sans`).
- [x] **0.4** Set up SQLite database engine (`node:sqlite`) with automated forward-only schema migration runner (`001_init_kawsar_easyobs`).
- [x] **0.5** Set up GitHub Actions CI workflow template testing build + unit tests on both `ubuntu-latest` and `windows-latest`.
- [x] **0.6** Write `docs/modules/core-foundation.md` and update `WORKLOG.md` & `UPGRADE_NOTES.md`.

**Exit Gate:** `npm test` and `npm run build` pass cleanly; OS path detection unit tests pass for both Windows and Linux paths.

---

## Phase 1 — Core Newsroom Engine, In-OBS Dock & 1-Click OBS Setup (MVP)
**Goal:** Build a complete newsroom overlay and live control workflow for OBS Studio on Windows and Linux.

### Features Covered
`F-NEWS-01..06`, `F-CTRL-01..02`, `F-CTRL-06..07`, `F-AD-01`, `F-OBS-01`, `F-PROD-01..03`, `F-PROD-11..12`, `F-PROD-15`

### Tasks
- [x] **1.1 Backend Broadcast Server (`apps/server`):** Fastify HTTP + WebSocket hub, local asset upload/cache manager, SQLite state persistence, RSS/WordPress auto-headline poller, Preview vs. On-Air state machine with Undo history stack, Emergency Panic switch.
- [x] **1.2 Zero-Flicker Overlay Engine (`apps/overlay`):** Transparent `16:9` & `9:16` renderer with 8 distinct TV-style Bengali/English broadcast templates, 60fps GPU-accelerated scrolling ticker with logo separator, `LIVE`/`JUST IN`/`BREAKING` animated badges, live clock/date/location, lower-thirds with auto-hide timers, 4 ad slots, asset preloader, WebSocket auto-reconnect + instant state sync.
- [x] **1.3 Control Dashboard & OBS Dock (`apps/studio-ui`):** Responsive UI usable inside an OBS Custom Browser Dock AND remote browsers (LAN Wi-Fi). Split Preview (with Facebook/YouTube/Reels Safe-Zone overlay guides) & On-Air monitor, `Ctrl+Enter` push live, 1-click Undo, Panic/BRB button, custom font upload.
- [x] **1.4 OBS Bridge (`packages/obs-bridge`):** OBS WebSocket v5 client + 1-click auto scene/source builder (`লাইভ`, `শুধু ক্যামেরা`, `শুধু লেখা`) + Windows & Linux OBS Profile/Scene Collection JSON exporter/injector.
- [x] **1.5 Verification & Docs:** Tested live transitions, Bangla conjunct rendering, 60fps ticker smoothness, WebSocket disconnect recovery, and XSS injection resistance. Wrote `docs/modules/newsroom-core.md` and updated `FEATURES.md`, `WORKLOG.md`, `UPGRADE_NOTES.md`.

**Exit Gate:** User opens OBS on Windows or Linux, clicks "Auto Setup OBS", docks the Control Panel, switches among 8 designs, runs Bangla RSS tickers & ads with zero flicker, and triggers Preview -> On-Air (`Ctrl+Enter`) & Panic cleanly.

---

## Phase 2 — Broadcast Automation, L-Band Ads, Multi-Brand, Audio & Security
**Goal:** Elevate the core newsroom into a studio-grade production desk with rundowns, L-Band ads, multi-channel profiles, audio presets, and team security.

### Features Covered
`F-NEWS-07..08`, `F-CTRL-03..05`, `F-AD-02..04`, `F-GST-06`, `F-SOC-03`, `F-OBS-03..05`, `F-PROD-07..08`, `F-PROD-13..14`, `F-PROD-16`

### Tasks
- [x] **2.1 Visual Theme Editor & Info/Quote/PiP Cards:** Drag/color/font customizer with JSON Export/Import; Quote Card, Key Highlights, and Side PiP photo/video inset overlays.
- [x] **2.2 Rundown Playlist, Hotkeys & Mobile Touch Pad:** Pre-show rundown cue manager (`Next & Go Live` execution), global keyboard shortcuts, and full-screen mobile Touch Control Pad (`/?view=touch`).
- [x] **2.3 Advanced Ad Engine:** TV-style L-Band (L-Shape) sponsor mode, automated rotation scheduler, and Proof-of-Play impression tracker (CSV/PDF export).
- [x] **2.4 Broadcast Soundboard & Dynamic QR Overlay:** SFX trigger deck (4 built-in Web Audio TV stings + custom `.mp3/.wav` uploads routed to OBS Audio Mixer) + instant corner QR code generator.
- [x] **2.5 Multi-Brand Switcher, Dual Canvas & Health Monitor:** 1-click channel profile switching, simultaneous `16:9` + `9:16` overlay endpoints & dual OBS scene setup, OBS stream health / dropped frames alert bar, cross-platform hardware encoder detection (`NVENC`/`QSV`/`AMF`/`VAAPI`/`x264`), 1-click OBS Audio Cleanup preset (`RNNoise` + Compressor + Limiter).
- [x] **2.6 Security, RBAC, Audit Log & Onboarding Wizard:** Role-based operator access (`Admin`, `Producer`, `Graphics`, `Scorer`, `Host`, `Overlay`), expiring tokenized URLs (`kawsar_tok_*`) with 1-click Revoke, filterable Audit Trail, Connected Device list + Kick, and 3-step Setup Wizard.
- [x] **2.7 Docs & Upgrade Notes:** Wrote `docs/modules/automation-ads-security.md`, added DB migration `002_phase2_automation_security`, updated `FEATURES.md`, `WORKLOG.md`, `UPGRADE_NOTES.md`, and `CHANGELOG.md`.

**Exit Gate:** Multi-operator team controls rundown, L-Band ads (with Proof-of-Play report), dual 16:9+9:16 output, and secure revocable links cleanly on Windows & Linux.

---

## Phase 3 — Sports Broadcast Engine, Instant Replay & Social Engagement
**Goal:** Full multi-sport live scoreboard + remote QR scorer + OBS slow-motion replay + Facebook/YouTube live audience interaction.

### Features Covered
`F-SPT-01..05`, `F-SOC-01..02`, `F-SOC-04`, `F-PROD-09`

### Tasks
- [x] **3.1 Multi-Sport Scoreboard Core (`SportsEngine`):** Cricket, Football, Badminton, Volleyball, Kabaddi, Basketball state engines + 8 broadcast templates + 1-click Bangla/English language toggle.
- [x] **3.2 Zero-Install Remote Scorer Web App (`/?view=scorer&token=...`):** QR-linked mobile-friendly scorer console with rapid event buttons, 30-step Undo stack, auto CRR/RRR, partnership tracking, Playing XI, Batting/Bowling cards, Match Summary, Man of the Match, Fixtures & auto Points Table.
- [x] **3.3 Sports Stingers & OBS Slow-Motion Replay:** Full-screen `4!`, `6!`, `OUT!`, `GOAL!`, `SUPER RAID!`, `3-POINTER!` stinger overlays + OBS Replay Buffer automation (`0.25x`/`0.5x`/`0.75x` playback via Media Source with `REPLAY` badge & auto highlight save).
- [x] **3.4 Social Media Live Engine (`SocialLiveService`):** Facebook Live & YouTube Live comment ingestion (strictly sanitized), 1-click On-Screen Comment Pin with viewer avatar, live comment-driven Poll/Voting bars (deduplicated per author), unified live viewer count.
- [x] **3.5 Audio Ducking & A/V Sync Calibrator:** Auto-ducking controller via OBS WebSocket + interactive 1-second clap/flash ms A/V sync calibration utility.
- [x] **3.6 Docs & Upgrade Notes:** Wrote `docs/modules/sports-and-social.md`, added DB migration `003_phase3_sports_social`, updated `FEATURES.md`, `WORKLOG.md`, `UPGRADE_NOTES.md`, and `CHANGELOG.md`.

**Exit Gate:** Scorer updates cricket/football score from phone via QR, triggers `6!` stinger and 0.5x OBS Replay Buffer playback, while producer pins live Facebook/YouTube comments & polls on-air.

---

## Phase 4 — Multi-Camera Ingest, Podcast & Multi-Guest Studio (WebRTC)
**Goal:** Browser-link guest joining (2–8+ participants), multi-camera mobile ingest (up to 8 cams), Green Room, Mix-Minus, and ISO recording.

### Features Covered
`F-SPT-06`, `F-GST-01..05`, `F-PROD-10`, `F-PROD-17`

### Tasks
- [x] **4.1 WebRTC Signaling & Media Hub (`StudioRoomService` + `/ws`):** Modular WebRTC signaling supporting LAN P2P and configurable STUN/TURN (`Coturn` / `LiveKit`) for 4G/CGNAT mobile networks across Bangladesh.
- [x] **4.2 Podcast (2) & Guest Live (8+) Studio:** No-app browser guest links (`/?view=guest`), 6 dynamic layouts (`side_by_side`, `main_plus_side`, `pip`, `grid`, `solo`, `screen_focus`) with per-box lower-thirds, active-speaker glow & screen-share layout.
- [x] **4.3 Green Room, IFB & Mix-Minus:** Backstage waiting room for pre-air A/V check, producer bring-on-screen toggle, private producer chat / IFB, WebRTC AEC + Mix-Minus configuration.
- [x] **4.4 Multi-Camera Mobile/HDMI Ingest & ISO Recording:** Connect up to 8 mobile cameras (`/?view=cam&slot=1..8`) with per-camera ms sync delay, 8-slot program switcher, red `ON PROGRAM` tally, and per-participant ISO WebM track recording & upload.
- [x] **4.5 Docs & Upgrade Notes:** Wrote `docs/modules/webrtc-studio.md` (including Coturn self-hosting guide), added DB migration `004_phase4_webrtc_studio`, updated `FEATURES.md`, `WORKLOG.md`, `UPGRADE_NOTES.md`, and `CHANGELOG.md`.

**Exit Gate:** Host invites 2–8 remote guests via browser link, screens them in Green Room, switches layouts smoothly inside OBS with Mix-Minus audio and zero echo, and ingests multiple phone cameras.

---

## Phase 5 — AI Smart Tools, Clip Maker, Teleprompter & Multi-Stream/SRT
**Goal:** Add high-leverage smart newsroom utilities and resilient multi-platform / field streaming.

### Features Covered
`F-AI-01..03`, `F-OBS-02`, `F-OBS-05` (SRT), `F-PROD-05`

### Tasks
- [x] **5.1 1-Click Reels/Shorts Clip Maker (`packages/media-worker`):** Live `Bookmark` button marks timestamps -> background FFmpeg worker cuts last 30–60s from recording/replay buffer and auto-exports `9:16` vertical clip (`center_crop` & `blur_pad`) ready for instant MP4 download.
- [x] **5.2 Real-Time Bangla/English Auto Captions:** Pluggable Speech-to-Text adapter supporting browser Web Speech API (`bn-BD`/`en-US`), local offline adapters (`whisper_local` / `vosk_local`), and cloud STT webhook push, rendering styled live captions inside the overlay.
- [x] **5.3 Teleprompter Mode:** Dedicated synchronized mirrored-text web view (`/?view=prompter`) for anchors/presenters with producer speed/scroll/font/mirror controls and Spacebar pause.
- [x] **5.4 Multi-Destination Streaming, Clean/Dirty Feeds & SRT Fallback:** Simultaneous Facebook + YouTube + custom RTMP destination manager (masked stream keys + FFmpeg `tee` relay controller), clean vs. overlaid local recording presets, and SRT field ingest monitor with automatic "Reconnecting..." On-Air fallback slate.
- [x] **5.5 Docs & Upgrade Notes:** Wrote `docs/modules/ai-media-streaming.md`, added DB migration `005_phase5_ai_media_streaming`, updated `FEATURES.md`, `WORKLOG.md`, `UPGRADE_NOTES.md`, and `CHANGELOG.md`.

**Exit Gate:** Producer bookmarks a live moment and gets an instant `9:16` clip via FFmpeg, runs mirrored teleprompter, enables live captions, and tests SRT disconnect fallback slate.

---

## Phase 6 — Desktop Packaging (Windows & Linux), Watchdog, Updater & Soak QA
**Goal:** Package everything into polished, production-hardened installers for Windows PC and Linux with zero manual setup.

### Features Covered
`F-PROD-04`, `F-PROD-06`, `F-PROD-18..20`

### Tasks
- [x] **6.1 Cross-Platform Desktop Wrapper (`apps/desktop` — Tauri v2 / Rust) & Node Watchdog (`apps/server/src/watchdog.ts`):** System tray shell & cross-platform Watchdog supervising the local broadcast engine, auto-restarting on crash (`watchdog_events.jsonl`), restoring exact SQLite On-Air state, and 1-click launching OBS Studio.
- [x] **6.2 Performance & 24-Hour Soak QA:** Implemented live `60fps GPU Mode` vs `30fps Lite Mode` toggle (`/api/v1/system/fps-mode`), real-time RSS/Heap/event-loop telemetry (`/api/v1/system/health`), and automated soak/memory-leak test harness (`scripts/soak-test.mjs`, `npm run test:soak`, verified `p95: 38.45ms` & SQLite `integrity_check: ok`).
- [x] **6.3 Safe Idle Auto-Updater & 1-Click Diagnostics:** Update checker strictly blocking updates/restarts (`HTTP 409`) whenever OBS is streaming or recording; zero-dependency PKZIP Diagnostic Bundle exporter (`GET /api/v1/system/diagnostics.zip`) redacting all stream keys, OBS passwords, and `kawsar_tok_*` tokens.
- [x] **6.4 Windows & Linux Installers + CI Release Pipeline:** Built & verified real Linux `.deb` (`dist-packages/easyobs_1.0.0_amd64.deb`) & portable `.tar.gz` via `scripts/package-linux.sh`, Windows 10/11 Inno Setup `.exe` + portable `.zip` via `scripts/package-windows.ps1` + `installer/windows/easyobs.iss`, and automated Win+Linux `.github/workflows/release.yml`.
- [x] **6.5 Final Documentation Audit:** Wrote bilingual user manuals (`docs/USER_GUIDE_BN.md` & `docs/USER_GUIDE_EN.md`), Phase 6 module note (`docs/modules/production-packaging-ops.md`), `CHANGELOG.md` v1.0.0, `UPGRADE_NOTES.md`, `WORKLOG.md`, and `README.md`.

**Exit Gate:** Clean install on both a fresh Windows 10/11 PC and Ubuntu/Linux machine takes under 2 minutes with zero terminal commands required, passes 24h stability soak test, and produces full diagnostics safely.

---

## Phase 7 (`v1.1.0`) — Real Multi-Platform Connect Hub, Active Multi-RTMP & Unified Chat/Alerts
**Goal:** Connect Facebook, YouTube, TikTok, Instagram, Twitch, LinkedIn, Kick, X (Twitter) & Custom RTMP into one live broadcast hub with real FFmpeg relay control, live chat aggregation, Bangla+English auto-moderation, and SuperChat/Stars/Donation alerts.

### Features Covered
`F-MP-01..05`

### Tasks
- [x] **7.1 Multi-Platform Schemas & DB Migration v6 (`006_phase7_multiplatform`):** Added `multiplatform_state` and isolated `platform_secrets` tables supporting all 9 platforms, unified broadcast metadata, auto-moderation rules, quarantined messages, and alert queue.
- [x] **7.2 Active FFmpeg Multi-RTMP Relay Engine (`@kawsar/media-worker`):** Upgraded `MultiRtmpRelayController` to manage live FFmpeg processes per canvas (`16:9` landscape & `9:16` vertical), auto-reconnect on disconnect, and parse real-time bitrate/fps telemetry.
- [x] **7.3 Live Multi-Platform Chat Connectors, Auto-Moderation & Cross-Post Reply:** Built-in real Twitch IRC WebSocket client, YouTube Live Chat API poller, Facebook Live Video Comments API poller, and Kick/TikTok/Instagram/X/LinkedIn webhook ingest + Bangla/English profanity/URL/spam Auto-Moderator + Quarantine Queue + Unified Cross-Post Reply.
- [x] **7.4 SuperChat / Stars / Bits / bKash-Nagad Donation Alert Overlay:** Animated On-Air celebration overlay card + SFX trigger inside `@kawsar/overlay` (`.kawsar-donation-alert`).
- [x] **7.5 Studio UI Multi-Platform Hub Tab (`MultiPlatformTab.tsx`), Tests, Live QA & Docs:** Built dedicated 13th tab, passed 23/23 Vitest tests & live browser QA, and updated `docs/modules/multi-platform-hub.md`, `UPGRADE_NOTES.md`, `WORKLOG.md`, `CHANGELOG.md`.

---

## Phase 8 (`v1.2.0`) — AI Auto-Director, Local Whisper Translation, Viral Captioned Reels, MoJo Bot & 1-Click Tunnel
**Goal:** Give solo operators and field newsrooms hands-free AI directing, offline bilingual subtitles, auto-captioned viral Reels, Telegram/WhatsApp field ingest, and 1-click public HTTPS tunneling.

### Features Covered
`F-AI-04..07`, `F-MOJO-01..02`

### Tasks
- [x] **8.1 AI Auto Camera / Speaker Director (`F-AI-04`):** Hysteresis & cooldown voice-activity director auto-switching OBS scenes & Guest Stage spotlight.
- [x] **8.2 AI News Script, Ticker & SEO Generator (`F-AI-05`):** URL/text -> Bangla/English ticker, lower-third, teleprompter script & YouTube/FB SEO metadata (offline heuristic + pluggable Ollama/OpenAI adapter + 1-click Apply).
- [x] **8.3 Offline Whisper.cpp Bridge & Bilingual Dual-Line Subtitles (`F-AI-06`):** Local Whisper HTTP health/inference bridge + Bangla↔English live dual-line overlay subtitles (`.kawsar-caption-translated`).
- [x] **8.4 Viral Moment Auto-Detector & Burned-In Bangla Captioned 9:16 Reels (`F-AI-07`):** Chat/event spike detection + FFmpeg libass ASS bold Bangla subtitle burn-in using bundled `Noto Sans Bengali` font.
- [x] **8.5 Telegram/WhatsApp Field Reporter Bot & 1-Click Cloudflare/Tailscale Tunnel (`F-MOJO-01..02`):** Field ingest review queue (`Go Live` / `টিকার` / `PiP`) + cross-platform public HTTPS tunnel launcher detecting `cloudflared` & `tailscale`.
- [x] **8.6 Tests, Live QA & Docs:** Added DB migration v7 (`007_phase8_aidirector_mojo`), passed 24/24 Vitest tests & live browser QA, and wrote `docs/modules/ai-director-mojo.md`.

---

## Phase 9 (`v2.0.0`) — Data-Driven TV Graphics, 64-District Weather/Prayer, 24/7 Playout, Stingers, MIDI & Cloud Backup
**Goal:** Complete full TV-network-in-a-box capabilities with live data charts, Google Sheets sync, branded Stinger transitions, 24/7 playout, hardware foot-pedal/MIDI control, and 1-click full Studio backup/restore.

### Features Covered
`F-DATA-01..03`, `F-TV-01..02`, `F-HW-01`, `F-OPS-01`

### Tasks
- [x] **9.1 Live Election / Budget / Market Charts & 64-District Auto Weather/Prayer (`F-DATA-01..02`):** Election seat tally & bar-chart overlay, Open-Meteo 64-district auto weather, offline astronomical Prayer/Sahri/Iftar countdown badge, and live currency/gold strip (`TvDataOverlayLayer`).
- [x] **9.2 Google Sheets / CSV Live Data Sync (`F-DATA-03`):** RFC-4180 CSV & published Google Sheet sync into Election, Market, or Newsroom Ticker modules.
- [x] **9.3 Custom Logo Stinger Generator & 24/7 Virtual TV Playout (`F-TV-01..02`):** FFmpeg transparent VP9 Alpha `.webm` branded wipe stinger builder + unattended 24/7 scheduled broadcast playout loop scheduler.
- [x] **9.4 WebMIDI / USB Foot-Pedal / Stream Deck & Full Studio Backup/Restore (`F-HW-01`, `F-OPS-01`):** Browser WebMIDI action mapper + Stream Deck HTTP webhook triggers + 1-click Full Studio Snapshot `.zip` Backup/Verify & cloud folder sync.
- [x] **9.5 Final v2.0.0 Release Packaging, Soak QA & Docs:** Added DB migration v8 (`008_phase9_tvdata_playout_ops`), passed 25/25 Vitest tests + 250-cycle Soak QA + live browser QA, built & verified `easyobs_2.0.0_amd64.deb` + Windows scripts, and updated `docs/modules/tv-data-playout-hardware.md`, `USER_GUIDE_BN.md`, `USER_GUIDE_EN.md`, `CHANGELOG.md` v2.0.0, `UPGRADE_NOTES.md`, `WORKLOG.md`, and `README.md`.
