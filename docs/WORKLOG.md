# Development Log (`WORKLOG.md`)

Milestone notes, technical decisions, and verification records for **easyOBS**.

---

## v0.1.0 — Monorepo Foundation & Core Newsroom MVP
- Set up npm workspaces monorepo (`packages/shared`, `packages/obs-bridge`, `apps/server`, `apps/overlay`, `apps/studio-ui`) with strict TypeScript and Vitest.
- Bundled offline SIL-OFL Noto Bangla/Latin fonts under `assets/fonts/` so Bangla conjuncts (`যুক্তবর্ণ`) render identically on Windows and Linux without system font dependencies.
- Built Fastify + WebSocket broadcast engine using Node 24 built-in `node:sqlite` (zero `node-gyp` native compile issues), dual-buffer Preview/On-Air state machine, 20-step Undo stack, Panic/BRB slate, RSS/Atom XML parser, and OBS WebSocket v5 + Windows/Linux profile/scene JSON injector.
- Verified `.kawsar-canvas` flex sizing (`flex: 0 0 auto; flex-shrink: 0;`), Design 5 dark-accent contrast, and 9:16 safe-zone vertical clearance.

## v0.2.0 — Studio Automation, L-Band Ads, Multi-Brand & Security
- Added SQLite migration v2 (`002_phase2_automation_security`) with automatic pre-migration backup (`kawsar_easyobs.db.bak-v1`).
- Built Visual Custom Theme Editor with JSON Export/Import, Quote/Highlights/PiP Info Cards, Dynamic Corner QR overlay, News Rundown cue playlist, global hotkeys, and Mobile Touch Deck (`/?view=touch`).
- Added TV-style L-Band ad mode, automated ad scheduler, SQLite Proof-of-Play (CSV & printable HTML/PDF), Broadcast Soundboard, 1-click OBS Audio Cleanup preset (`RNNoise` + Compressor + `-1dB` Limiter), cross-platform HW encoder detection, and RBAC expiring tokens (`kawsar_tok_*`) with live session kick.

## v0.3.0 — Multi-Sport Engine, Instant Slow-Mo Replay & Social Engagement
- Added SQLite migration v3 (`003_phase3_sports_social`).
- Built 6-sport scoring engine (`Cricket`, `Football`, `Badminton`, `Volleyball`, `Kabaddi`, `Basketball`) across 8 themes with BN/EN toggle, auto CRR/RRR, partnership & over chips, auto Points Table, animated stingers, OBS Replay Buffer slow-motion (`0.25x`/`0.5x`/`0.75x`), and QR Remote Scorer (`/?view=scorer`).
- Added sanitized Facebook/YouTube live comment pinning, deduplicated comment-driven live polls, unified viewer count, OBS auto audio ducking, and clap/flash A/V sync calibrator.

## v0.4.0 — WebRTC Multi-Guest Studio, Green Room, ISO & 8-Camera Switcher
- Added SQLite migration v4 (`004_phase4_webrtc_studio`) and `guest` RBAC role.
- Built WebRTC signaling over `/ws` with configurable STUN/TURN (Coturn/LiveKit), Mix-Minus AEC, zero-app Guest Portal (`/?view=guest`), Green Room -> On-Stage promotion, 6 dynamic stage layouts, backstage producer chat/IFB, per-participant ISO WebM upload, and 8-slot Mobile Camera Publisher (`/?view=cam&slot=1..8`).

## v0.5.0 — Live Subtitles, 9:16 FFmpeg Clip Maker, Teleprompter & SRT Fallback
- Added `@kawsar/media-worker` and SQLite migration v5 (`005_phase5_ai_media_streaming`).
- Built real-time Bangla/English subtitles (Web Speech API + pluggable STT push), 1-click FFmpeg `1080×1920` vertical Reels clip exporter (`center_crop` & `blur_pad`), pure-black mirrored anchor Teleprompter (`/?view=prompter`), masked Multi-RTMP destination storage, Clean/Dirty recording preset, and SRT signal drop auto-fallback slate.

## v1.0.0 — Watchdog Supervisor, Safe Idle Updater, Diagnostic ZIP & Win/Linux Installers
- Built cross-platform Node Watchdog (`apps/server/src/watchdog.ts`) + Tauri v2 Rust tray wrapper (`apps/desktop/`).
- Added live system performance telemetry, `60fps GPU` <-> `30fps Lite` budget toggle, automated soak/memory-leak test harness (`scripts/soak-test.mjs`), Safe Idle Auto-Updater (`HTTP 409` hard lock while OBS is streaming or recording), and pure-TS PKZIP redacted Diagnostic Support Bundle (`/api/v1/system/diagnostics.zip`).
- Built Linux `.deb` & portable `.tar.gz` packager (`scripts/package-linux.sh`), Windows Inno Setup/PowerShell scripts, GitHub Actions release workflow, and BN/EN user manuals.

## v1.1.0 — Multi-Platform Connect Hub, Dual-Canvas Relay, Auto-Moderation & Donation Alerts
- Added SQLite migration v6 (`006_phase7_multiplatform`) with isolated `platform_secrets`.
- Built 9-platform account connect catalog (Facebook, YouTube, TikTok, Instagram, Twitch, LinkedIn, Kick, X, Custom RTMP), dual-canvas `16:9` + `9:16` active FFmpeg Multi-RTMP relay with live bitrate/fps parsing & auto-reconnect, live Twitch IRC WS + YouTube/Facebook chat pollers, Bangla/English auto-moderation + quarantine queue, cross-post reply, and animated SuperChat/Stars/Bits/bKash-Nagad donation alert overlay.

## v1.2.0 — AI Auto-Director, Bilingual Subtitles, Captioned Viral Reels, MoJo Bot & HTTPS Tunnel
- Added SQLite migration v7 (`007_phase8_aidirector_mojo`).
- Built voice-activity Auto Camera/Speaker Director with cooldown hysteresis, AI news script/ticker/SEO generator with 1-click Apply, offline `whisper.cpp` bridge + dual-line bilingual subtitles, FFmpeg libass UTF-8 ASS bold Bangla caption burn-in for `9:16` viral Reels, Telegram/WhatsApp MoJo field ingest review queue, and cross-platform `cloudflared`/`tailscale` quick HTTPS tunnel controller.

## v2.0.0 — Data-Driven TV Graphics, 64-District Weather/Prayer, Stingers, 24/7 Playout, WebMIDI & Backup
- Added SQLite migration v8 (`008_phase9_tvdata_playout_ops`).
- Built live Election/Budget/Market data overlays, 64-district Bangladesh Open-Meteo auto weather + offline astronomical Prayer/Sahri/Iftar countdown, Google Sheets/CSV live sync, FFmpeg VP9 Alpha `.webm` branded stinger generator, 24/7 virtual TV channel playout loop scheduler, Browser WebMIDI / USB foot-pedal + Stream Deck HTTP triggers, and 1-click Full Studio Snapshot Backup `.zip` with cloud folder sync.
- Verified full build (`0` errors), 25/25 Vitest tests, 250-cycle soak test (`p95: 47.2ms`, `sqliteIntegrity: ok`), and `easyobs_2.0.0_amd64.deb` packaging.
