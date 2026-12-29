# Changelog

All notable changes to this project will be documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/).

Detailed migration and upgrade notes are maintained in [docs/UPGRADE_NOTES.md](./docs/UPGRADE_NOTES.md).

## [2.0.0] - 2026-12-28 — Phase 9: Data-Driven TV Graphics, 64-District Auto Weather/Prayer, CSV Sync, WebM Stingers, 24/7 Playout, WebMIDI & Full Studio Backup (`easyOBS` by Kawsar)

### Added
- **Live Election, Budget & Market Data Chart Overlay (`F-DATA-01`):** Real-time Election seat tally, animated party bars, live Market/Currency/Gold cards (`TvDataOverlayLayer`), and `+1`/`-1` seat controls.
- **64-District Bangladesh Auto Weather & Prayer/Iftar Countdown (`F-DATA-02`):** Complete 64-district catalog with zero-API-key Open-Meteo live weather + 100% offline astronomical Prayer/Sahri/Iftar calculator & On-Air countdown badge.
- **Google Sheets & CSV Live Data Sync (`F-DATA-03`):** Sync published Google Sheet CSV URLs or raw CSV data directly into Election tables, Market boards, or Newsroom Tickers.
- **Custom Branded Logo Stinger Transition Generator (`F-TV-01`):** FFmpeg VP9 Alpha (`yuva420p`) `.webm` wipe transition builder using channel branding & bundled `Noto Sans Bengali` font.
- **24/7 Virtual TV Channel Playout Scheduler (`F-TV-02`):** Unattended loop playlist scheduler driving OBS Media Source for 24/7 automated broadcasting.
- **WebMIDI / USB Foot-Pedal & Stream Deck Controller (`F-HW-01`):** Browser WebMIDI note mapper + `/api/v1/hardware/trigger/:action` HTTP endpoints for physical controllers & Elgato Stream Deck.
- **1-Click Full Studio Snapshot Backup ZIP & Cloud Sync (`F-OPS-01`):** `/api/v1/backup/full.zip` bundling WAL-checkpointed SQLite DB, manifest, logos, ads, fonts, audio & stingers with optional cloud folder sync & restore archive verification.
- **SQLite Migration v8 (`008_phase9_tvdata_playout_ops`)** with automatic `kawsar_easyobs.db.bak-v7` backup, plus updated `v2.0.0` Linux `.deb` (`easyobs_2.0.0_amd64.deb`) & Windows packaging scripts.

## [1.2.0] - 2026-12-28 — Phase 8: AI Auto-Director, News Script/SEO, Bilingual Subtitles, Burned-In Bangla Viral Reels, MoJo Bot & HTTPS Tunnel (`easyOBS` by Kawsar)

### Added
- **AI Auto Camera / Active-Speaker Director (`F-AI-04`):** Cooldown-guarded active-speaker director auto-switching Guest Stage spotlight and mapped OBS scenes hands-free.
- **AI Instant News Script, Ticker & SEO Generator (`F-AI-05`):** Turns Bangla/English notes or article URLs into TV headlines, tickers, anchor teleprompter scripts, and YouTube/Facebook SEO titles/descriptions with 1-click Apply.
- **Offline Whisper.cpp Bridge & Bilingual Subtitles (`F-AI-06`):** Local Whisper server check + live dual-line Bangla↔English translated subtitle overlay (`.kawsar-caption-translated`).
- **Burned-In Bangla Captioned 9:16 Viral Reels (`F-AI-07`):** FFmpeg libass UTF-8 ASS subtitle burn-in with bundled `Noto Sans Bengali` font producing upload-ready `1080×1920` MP4 Reels/Shorts.
- **Telegram & WhatsApp Field Reporter Ingest Bot (`F-MOJO-01`):** Telegram Bot poller + universal MoJo webhook feeding a studio review queue with 1-click `Go Live`, `টিকার`, and `PiP` approval.
- **1-Click Zero-Config Public HTTPS Tunnel (`F-MOJO-02`):** Cross-platform `cloudflared` / `tailscale` detector & quick tunnel launcher for remote 4G guests, cameras, and scorers.
- **SQLite Migration v7 (`007_phase8_aidirector_mojo`)** with automatic `kawsar_easyobs.db.bak-v6` backup.

## [1.1.0] - 2026-12-28 — Phase 7: Real Multi-Platform Connect Hub, Active Dual-Canvas Relay, Unified Chat & Donation Alerts (`easyOBS` by Kawsar)

### Added
- **All 9 Platforms Connect & Unified Broadcast Creator (`F-MP-01`):** Connect Facebook, YouTube, TikTok (`9:16`), Instagram (`9:16`), Twitch, LinkedIn, Kick, X (Twitter) & Custom RTMP/SRT with isolated `platform_secrets` storage and masked keys.
- **Active Dual-Canvas FFmpeg Multi-RTMP Relay (`F-MP-02`):** Upgraded `@kawsar/media-worker` for simultaneous `16:9` + `9:16` multi-output streaming with live bitrate/fps parsing and auto-reconnect.
- **Unified Multi-Platform Live Chat & Cross-Post Reply (`F-MP-03`):** Real-time Twitch IRC WebSocket, YouTube Live Chat API poller, Facebook Live Comments API poller, webhook ingest, 1-click On-Air Pin bridge, and Cross-Post Reply.
- **Bangla + English Auto-Moderation & Quarantine (`F-MP-04`):** Profanity/scam blocklist, spam URL blocker, repeated-spam throttle, and Quarantine Approve/Reject/Ban queue.
- **Live SuperChat, Facebook Stars, Twitch Bits & bKash/Nagad Donation Alert Overlay (`F-MP-05`):** Animated On-Air celebration overlay (`.kawsar-donation-alert`) with broadcast chime SFX and auto-hide timer.
- **SQLite Migration v6 (`006_phase7_multiplatform`)** with automatic `kawsar_easyobs.db.bak-v5` backup.

### Fixed
- Split Stream Key/API Token and Live Chat ID onto wider separate rows in `MultiPlatformTab.tsx` to avoid placeholder truncation at `1280×800`.

## [1.0.0] - 2026-12-28 — Phase 6: Production Release — Watchdog, Safe Updater, Diagnostic ZIP & Win/Linux Installers (`easyOBS` by Kawsar)

### Added
- **Cross-Platform Watchdog Supervisor & Tauri v2 Desktop Wrapper (`F-PROD-04`):** Health-polling auto-restart Watchdog (`apps/server/src/watchdog.ts`, `npm run start:watchdog`) with `watchdog_events.jsonl` recovery log + Rust Tauri v2 system tray shell (`apps/desktop/`).
- **Performance Telemetry, 30fps Lite Toggle & Broadcast Soak Harness (`F-PROD-06`):** Live RSS/Heap/event-loop telemetry (`GET /api/v1/system/health`), 1-click `60fps GPU` <-> `30fps Lite` switcher (`PUT /api/v1/system/fps-mode`), and automated memory-leak/SQLite-integrity soak test harness (`scripts/soak-test.mjs`, `npm run test:soak`).
- **Safe Idle Auto-Updater (`F-PROD-19`):** Update checker (`SafeIdleUpdateService`) strictly blocking updates/restarts (`HTTP 409`) whenever OBS is streaming or recording.
- **1-Click Redacted Diagnostic Support Bundle ZIP (`F-PROD-20`):** Zero-dependency pure-TypeScript PKZIP archive generator (`GET /api/v1/system/diagnostics.zip`) bundling system info, HW encoders, OBS log tail, audit logs, and config summary with automatic redaction of all stream keys, OBS passwords, and `kawsar_tok_*` tokens.
- **Windows & Linux Installers + CI Release Workflow (`F-PROD-18`):** Real Linux `.deb` + portable `.tar.gz` packager (`scripts/package-linux.sh`), Windows 10/11 Inno Setup `.exe` + portable `.zip` packager (`scripts/package-windows.ps1`, `installer/windows/easyobs.iss`), and Win+Linux `.github/workflows/release.yml`.
- **12th Studio UI Tab (`SystemAndDiagnosticsTab.tsx`)** & **Bilingual User Manuals** (`docs/USER_GUIDE_BN.md`, `docs/USER_GUIDE_EN.md`).

### Fixed
- Hardened `scripts/package-linux.sh` `DEBIAN/` control permissions (`0755`/`0644`) for consistent `dpkg-deb` builds across Linux umasks.
- Replaced raw Markdown markers in Tab 12 descriptions with styled `<code>`/`<strong>` elements, aligned grid rows to prevent status card stretching, and prevented mid-number RAM wrapping.

## [0.5.0] - 2026-12-28 — Phase 5: AI Subtitles, 9:16 Reels Clip Maker, Teleprompter & Multi-RTMP / SRT (`easyOBS` by Kawsar)

### Added
- **Real-Time Bangla/English Auto Captions (`F-AI-01`):** Pluggable Speech-to-Text config (`browser_speech` `bn-BD`/`en-US`, `whisper_local`, `vosk_local`, `cloud_webhook`), live XSS-sanitized caption push API, and crisp `.kawsar-caption-box` On-Air overlay with auto-clear timer.
- **1-Click 9:16 Reels / Shorts Clip Maker (`F-AI-02`, `@kawsar/media-worker`):** Live Bookmark -> cross-platform FFmpeg (`shell: false`) `1080×1920` vertical MP4 exporter (`center_crop` & `blur_pad`) with instant MP4 download.
- **Synchronized Mirrored Teleprompter (`F-AI-03`):** Pure-black anchor teleprompter (`/?view=prompter`) with reading eye-line guide, producer speed/font/jump sync, horizontal/vertical glass mirroring, and Spacebar pause/resume.
- **Multi-Destination RTMP & Clean/Dirty Recording (`F-OBS-02`):** Facebook + YouTube + Custom RTMP destination manager with masked stream keys stored in SQLite `rtmp_secrets`, FFmpeg `tee` relay spec builder, and Clean/Dirty recording preset switcher.
- **SRT Field Ingest & Auto Fallback Slate (`F-PROD-05`):** SRT listener config + automatic On-Air `"ফিল্ড সংযোগ পুনঃস্থাপন হচ্ছে..."` fallback slate (`.kawsar-srt-fallback`) when field signal drops.
- **SQLite Migration v5 (`005_phase5_ai_media_streaming`)** with automatic `kawsar_easyobs.db.bak-v4` backup.

### Fixed
- Widened Tab 11 STT provider & crop mode `<select>` controls, split Multi-RTMP Server URL onto its own full-width row, and applied Teleprompter mirror transform to inner script text so scrollbars remain right-aligned.

## [0.4.0] - 2026-12-28 — Phase 4: WebRTC Multi-Guest, Podcast & 8-Camera Studio (`easyOBS` by Kawsar)

### Added
- **WebRTC Multi-Guest & Podcast Studio (`F-GST-01..04`, `F-PROD-10`, `F-PROD-17`):** Zero-app browser guest joining (`/?view=guest`), Green Room -> On-Stage control, 6 dynamic layouts (`side_by_side`, `main_plus_side`, `pip`, `grid`, `solo`, `screen_focus`), active-speaker border, screen-share layout, private Backstage Producer Chat / IFB, Mix-Minus AEC, configurable STUN/TURN (Coturn/LiveKit), and scoped `guest` RBAC role.
- **ISO Multi-Track Recording (`F-GST-05`):** Browser-side per-participant WebM `MediaRecorder` uploading directly to `/api/v1/studio/iso-upload` -> `uploads/iso/`.
- **8-Camera Multi-Cam Ingest (`F-SPT-06`):** Dedicated mobile camera publisher (`/?view=cam&slot=1..8`) with live `ON PROGRAM` tally, 8-slot program cut switcher, per-camera ms sync delay, and `/overlay/?view=multicam` OBS Browser Source.
- **SQLite Migration v4 (`004_phase4_webrtc_studio`)** with automatic `kawsar_easyobs.db.bak-v3` backup.

### Fixed
- Adjusted compact corner PiP avatar sizing to prevent standby label overlap with lower-thirds and fixed single-line centering for Multi-Cam `CAM N` standby badges.

## [0.3.0] - 2026-12-28 — Phase 3: Sports Live Engine, Replay & Social Engagement (`easyOBS` by Kawsar)

### Added
- **Multi-Sport Scoreboard & Tournament Engine (`F-SPT-01`, `F-SPT-03`, `F-SPT-04`):** Cricket, Football, Badminton, Volleyball, Kabaddi & Basketball across 8 broadcast themes (`sports-1`..`sports-8`), 1-click Bangla/English toggle, automated Cricket scoring math (CRR/RRR, partnership, over chips, batting/bowling cards), 7 stats/tournament cards (Playing XI, Auto Points Table, Fixtures, Man of the Match), 30-step Undo, and animated event stingers (`4!`, `6!`, `OUT!`, `GOAL!`).
- **Zero-Install QR Remote Scorer (`F-SPT-02`):** Scannable QR link (`/?view=scorer&token=...`) with strict `scorer`-role RBAC isolation for mobile scoring without login.
- **Instant Slow-Motion Replay (`F-SPT-05`):** 1-click OBS Replay Buffer capture & `0.25x`/`0.5x`/`0.75x` playback in `kawsar_easyobs_replay_player`, animated `REPLAY` badge, and optional highlight archiving.
- **Social Live Engagement (`F-SOC-01`, `F-SOC-02`, `F-SOC-04`):** Facebook Live & YouTube Live comment ingestion (XSS-sanitized), 1-click On-Screen Comment Pin, live comment-driven Poll progress bars (author-deduplicated), and unified live viewer dashboard.
- **Auto Audio Ducking & A/V Sync Calibrator (`F-PROD-09`):** Automated OBS audio ducking + 1-second clap/flash visual-audio sync calibrator with millisecond OBS `SetInputAudioSyncOffset`.
- **SQLite Migration v3 (`003_phase3_sports_social`)** with automatic `kawsar_easyobs.db.bak-v2` backup.

### Fixed
- Widened Points Table broadcast card (`1240px`) for clean 7-column fit, guaranteed Poll percentage totals sum to exactly 100%, and widened mobile scorer & audio ducking input fields.

## [0.2.0] - 2026-12-28 — Phase 2: Studio Automation, L-Band, Soundboard & RBAC (`easyOBS` by Kawsar)

### Added
- **Visual Custom Theme Editor & Multi-Brand Switcher (`F-NEWS-07`, `F-OBS-04`):** Live sliders for font scale, corner radius, safe margins, lower-third X/Y offset, ticker height, opacity + JSON theme Export/Import + 1-click multi-channel brand profile switching.
- **Editorial Info Cards & Dynamic QR (`F-NEWS-08`, `F-SOC-03`):** Quote Card, Key Highlights bullet list, Side Picture-in-Picture photo/video inset, and auto-generated corner QR code overlay.
- **News Rundown, Hotkeys & Mobile Touch Deck (`F-CTRL-03`, `F-CTRL-05`):** Pre-show rundown playlist (`Cue` / `Next & Go Live`), global hotkeys, and full-screen Stream-Deck-style Touch Control Pad (`/?view=touch`).
- **L-Band Ads, Scheduler & Proof-of-Play (`F-AD-02..04`):** TV-style L-Shape sponsor overlay, automated periodic ad rotation scheduler, and SQLite Proof-of-Play tracker exporting CSV & printable PDF/HTML reports.
- **Soundboard, OBS Audio Preset, HW Encoder Detector & Stream Health (`F-GST-06`, `F-OBS-03`, `F-OBS-05`, `F-PROD-07..08`):** 4 built-in offline Web Audio TV stings + custom audio upload routed through OBS Browser Source, 1-click OBS Mic Cleanup (`RNNoise` + Compressor + `-1dB` Limiter), Windows/Linux hardware encoder auto-detection, Dual `16:9`+`9:16` OBS auto-setup, and live Stream Health alert bar.
- **RBAC Security, Device Manager & Setup Wizard (`F-CTRL-04`, `F-PROD-13..14`, `F-PROD-16`):** Scoped expiring operator tokens (`kawsar_tok_*`) with 1-click Revoke, live WS Connected Devices + Kick, filterable Audit Log, and 3-Step Onboarding Wizard.
- **SQLite Migration v2 (`002_phase2_automation_security`)** with automatic `kawsar_easyobs.db.bak-v1` backup.

### Fixed
- Raised bottom QR card clearance (`325px`) above alert ribbons and shifted top brand box clear of right L-Band panel when L-Band ads are active.
- Added accessible `aria-label` attributes to refresh controls and improved narrow-screen Security tab form wrapping.

## [0.1.0] - 2026-12-28 — Phase 0 & Phase 1 MVP (`easyOBS` by Kawsar)

### Added
- **Foundation (`@kawsar/shared`, `@kawsar/shared/node`):** `easyOBS` (`bd.kawsar.easyobs`, `@kawsar/*`, `kawsar_easyobs_*`) constants, 8 TV design catalog, versioned Zod schemas, XSS sanitization preserving Bangla ZWJ/ZWNJ conjuncts, secret redaction, Windows & Linux OS path/encoder adapters, bundled offline Noto Bangla/Latin fonts, and Win+Linux GitHub Actions CI.
- **OBS Bridge (`@kawsar/obs-bridge`):** OBS WebSocket v5 1-click scene/source setup + Windows (`Install-Windows.bat`) and Linux (`install-linux.sh`) Profile/Scene Collection generator & direct local installer.
- **Broadcast Engine (`@kawsar/server`):** Fastify + WebSocket hub, built-in Node 24 `node:sqlite` with forward-only migrations (`001_init_kawsar_easyobs`), dual-buffer Preview/On-Air/Undo/Panic state machine, crash recovery, RSS/Atom headline poller, asset uploads, audit log, and LAN QR generator.
- **Overlay Renderer (`@kawsar/overlay`):** Zero-flicker transparent `16:9` & `9:16` OBS Browser Source with 8 TV newsroom designs, 60fps/30fps GPU Bangla ticker, live Bengali clock/date/weather, lower-thirds with auto-hide, 4 ad slots, Panic BRB slate, and Preview Safe-Zone guides.
- **Studio Control & In-OBS Dock (`@kawsar/studio-ui`):** Split Preview/On-Air live monitors, `Ctrl+Enter` Go Live, 1-click Undo, Panic controls, compact OBS Dock mode (`/?dock=1`), and 6 broadcast control tabs.
- **Documentation:** Complete module notes (`docs/modules/core-foundation.md`, `docs/modules/newsroom-core.md`), updated `FEATURES.md`, `PLAN.md`, `WORKLOG.md`, and `UPGRADE_NOTES.md`.

### Fixed
- Prevented horizontal flex compression on `.kawsar-canvas` in small Preview iframes and standard browser viewports (`flex: 0 0 auto; flex-shrink: 0;`).
- Fixed `.kawsar-alert-tag` dark-on-dark contrast on Design 5 (`ক্লিন হোয়াইট স্টুডিও`) & Design 7 via `--eo-alert-tag-text`.
- Adjusted `9:16` portrait overlay top/bottom offsets (`top: 150px`, `bottom: 286px`) to clear Reels/TikTok UI safe zones cleanly.
- Improved narrow OBS Dock (`420px`) header pill wrapping, monitor grid top alignment (`align-items: start`), RSS/Audit Log wrapping, and Copy button `aria-label` accessibility.

## [Unreleased]

### Added
- Initialized complete project documentation suite (`README.md`, `docs/FEATURES.md`, `docs/PLAN.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT_RULES.md`, `docs/WORKLOG.md`, `docs/UPGRADE_NOTES.md`).
- Defined complete Master Feature Registry across 9 domains (News, Control, Ads, Sports, Podcast/Guest, Social, AI/Teleprompter, OBS Core, Production Hardening) for Windows & Linux, excluding Commercial/SaaS billing.
- Established phased implementation roadmap (Phase 0 through Phase 6).
