# Feature Upgrade & Migration Notes (`UPGRADE_NOTES.md`)

This file tracks **every architectural evolution, schema migration, config change, dependency upgrade, and feature rollout note** so the project can be safely upgraded across versions without breaking existing user setups on Windows or Linux.

---

## Versioning & Compatibility Policy
1. **Application Version:** SemVer (`MAJOR.MINOR.PATCH`).
2. **Database Schema Version:** Sequential SQLite migrations (`migrations/001_*.sql`, `002_*.sql`, ...) applied automatically on startup with pre-migration SQLite backup (`kawsar_easyobs.db.bak-<version>`).
3. **Overlay Theme & Profile Export Version:** Every exported JSON includes `"schemaVersion": N` with automatic forward migration on import.
4. **Backward Compatibility Rule:** Never remove or rename persisted fields without a migration step and an entry in this document.

---

## Future Upgrade Hooks (Architectural Reservations)
To support future upgrades without refactoring core code:
- **Future Commercial / SaaS Layer (Deferred):**
  - Swap `LocalTokenAuthAdapter` -> Cloud JWT/OAuth/Subscription `AuthAdapter`.
  - Swap `LocalStorageAdapter` -> Cloud S3/R2 + Multi-Tenant DB sync `StorageAdapter`.
  - Add Billing/Quota middleware at Fastify route/WebRTC room creation hooks only.
- **Future Native C++ OBS Plugin Wrapper (Optional):**
  - Core server + overlay + dock already operate via HTTP/WS + OBS WebSocket v5.
  - A thin C++ `libobs` + Qt6 plugin can later load the exact same Dock URL natively inside OBS's `Docks` menu with zero changes to the overlay or server engine.
- **Future Additional Sports / Languages / AI Providers:**
  - Sports engine registers sport rules via `SportPluginRegistry` (`cricket`, `football`, etc.).
  - Captions register STT providers via `STTAdapterRegistry` (`whisper-local`, `vosk`, cloud APIs).

---

## Upgrade Log

### v2.0.0 — Phase 9: Data-Driven TV Graphics, 64-District Auto Weather/Prayer, CSV Sync, WebM Stingers, 24/7 Playout, WebMIDI & Full Studio Backup (2026-12-28)
- **Schema Version:** `8` (`008_phase9_tvdata_playout_ops` via Node 24 `node:sqlite`)
- **Pre-Migration Backup:** Automatically creates `kawsar_easyobs.db.bak-v7` before upgrading any existing v7 database.
- **New SQLite Table:** `tvdata_ops_state`.
- **New Capabilities:** Live Election/Market/Chart On-Air overlays (`TvDataOverlayLayer`), complete 64-district Bangladesh Open-Meteo live weather & offline astronomical Prayer/Sahri/Iftar countdown, Google Sheets/CSV live sync, FFmpeg transparent VP9 Alpha `.webm` Stinger generator, 24/7 Virtual TV Playout scheduler, Browser WebMIDI / USB Foot-Pedal + Stream Deck HTTP triggers (`/api/v1/hardware/trigger/:action`), and 1-click Full Studio Snapshot Backup `.zip` (`/api/v1/backup/full.zip`) with cloud sync folder copy.
- **Release Packages:** Updated Linux `.deb` (`easyobs_2.0.0_amd64.deb`), Linux portable `.tar.gz`, Windows Inno Setup/PowerShell scripts, and Tauri v2 config to `v2.0.0`.

### v1.2.0 — Phase 8: AI Auto-Director, News Script/SEO Generator, Offline Whisper Translation, Burned-In Bangla Viral Reels, MoJo Bot & 1-Click Tunnel (2026-12-28)
- **Schema Version:** `7` (`007_phase8_aidirector_mojo` via Node 24 `node:sqlite`)
- **Pre-Migration Backup:** Automatically creates `kawsar_easyobs.db.bak-v6` before upgrading any existing v6 database.
- **New SQLite Tables:** `aidirector_mojo_state`, `mojo_secrets` (isolating Telegram Bot Token, WhatsApp secret & LLM API keys).
- **New Media Pipeline:** FFmpeg libass UTF-8 `.ass` subtitle burn-in with bundled `assets/fonts/NotoSansBengali-Bold.ttf` for `1080×1920` vertical Reels MP4s.
- **New Capabilities:** Hands-free WebRTC/OBS Active-Speaker Auto-Director, 1-click AI News Script/Ticker/SEO -> Preview & Teleprompter apply, dual-line Bangla↔English live subtitles, Telegram/WhatsApp MoJo review queue, and cross-platform `cloudflared`/`tailscale` public HTTPS tunnel controller.

### v1.1.0 — Phase 7: Real Multi-Platform Connect Hub, Active Dual-Canvas Relay, Unified Chat & Alerts (2026-12-28)
- **Schema Version:** `6` (`006_phase7_multiplatform` via Node 24 `node:sqlite`)
- **Pre-Migration Backup:** Automatically creates `kawsar_easyobs.db.bak-v5` before upgrading any existing v5 database.
- **New SQLite Tables:** `multiplatform_state`, `platform_secrets` (isolating stream keys & OAuth/API tokens from HTTP/WS responses).
- **New Capabilities:** 9-platform connect catalog (Facebook, YouTube, TikTok, Instagram, Twitch, LinkedIn, Kick, X, Custom RTMP), dual-canvas `16:9` + `9:16` active FFmpeg Multi-RTMP relay with stderr bitrate/fps telemetry & auto-reconnect, live Twitch IRC WS + YouTube/Facebook chat pollers, Bangla+English Auto-Moderation + Quarantine queue, Cross-Post Reply, and On-Air SuperChat/Stars/Bits/bKash-Nagad Donation Alert overlay.

### v1.0.0 — Phase 6: Production Packaging (Windows & Linux), Watchdog, Safe Idle Updater, Diagnostic ZIP & Soak QA (2026-12-28)
- **Schema Version:** `5` (fully backward-compatible with all `v0.5.0` SQLite databases; zero breaking schema changes).
- **Watchdog Supervisor (`F-PROD-04`):** Launch via `npm run start:watchdog` (or `/usr/bin/easyobs` / `Start-easyOBS.bat` / `apps/desktop` Tauri tray). Logs crash recoveries to `<dataDir>/watchdog_events.jsonl`.
- **Performance & Soak QA (`F-PROD-06`):** Live `GET /api/v1/system/health` + `PUT /api/v1/system/fps-mode` (`60fps GPU` / `30fps Lite`) + `npm run test:soak` (`scripts/soak-test.mjs`).
- **Safe Idle Auto-Updater (`F-PROD-19`):** `POST /api/v1/system/update/apply` strictly enforces `HTTP 409 Conflict` when OBS is streaming or recording.
- **1-Click Diagnostic ZIP (`F-PROD-20`):** `GET /api/v1/system/diagnostics.zip` exports pure-TS PKZIP bundle with strengthened `redactSecrets()` redacting stream keys, passwords, and `kawsar_tok_*` tokens.
- **Installers & CI (`F-PROD-18`):** Real Linux `.deb` + `.tar.gz` (`scripts/package-linux.sh`), Windows Inno Setup `.exe` + portable `.zip` (`scripts/package-windows.ps1`, `installer/windows/easyobs.iss`), Tauri v2 desktop wrapper (`apps/desktop`), and `.github/workflows/release.yml`.

### v0.5.0 — Phase 5: AI Auto Captions, 9:16 Reels Clip Maker, Mirrored Teleprompter & Multi-RTMP / SRT (2026-12-28)
- **Schema Version:** `5` (`005_phase5_ai_media_streaming` via built-in Node 24 `node:sqlite`)
- **Pre-Migration Backup:** Automatically creates `kawsar_easyobs.db.bak-v4` before upgrading any existing v4 database.
- **New Workspace Package:** `@kawsar/media-worker` (`packages/media-worker`) — cross-platform FFmpeg 9:16 Reels/Shorts transcoder (`center_crop` & `blur_pad`) + fault-tolerant Multi-RTMP `tee` muxer controller.
- **New SQLite Tables:** `production_tools_state`, `rtmp_secrets` (isolating raw RTMP stream keys from API/WebSocket state).
- **New Views & Endpoints:**
  - Synchronized Mirrored Teleprompter: `/?view=prompter`
  - Captions API (`/api/v1/captions/*`), Teleprompter API (`/api/v1/teleprompter`), 9:16 Clips API (`/api/v1/clips/*`), Multi-RTMP & SRT API (`/api/v1/streaming/*`).

### v0.4.0 — Phase 4: WebRTC Multi-Guest Studio, Podcast, Green Room & 8-Camera Ingest (2026-12-28)
- **Schema Version:** `4` (`004_phase4_webrtc_studio` via built-in Node 24 `node:sqlite`)
- **Pre-Migration Backup:** Automatically creates `kawsar_easyobs.db.bak-v3` before upgrading any existing v3 database.
- **New SQLite Tables:** `studio_rooms`, `iso_recordings`.
- **New RBAC Role:** Added `guest` role (`kawsar_tok_*`) permitting Green Room join, backstage chat, and ISO upload while strictly denying studio layout changes (`403`) and News On-Air controls.
- **New Views & OBS Sources:**
  - Guest Stage OBS Source: `/overlay/?view=guest-stage&aspect=16x9&mode=live`
  - Multi-Camera Program OBS Source: `/overlay/?view=multicam&aspect=16x9&mode=live`
  - Zero-App Guest Portal: `/?view=guest&room=...&token=...`
  - Mobile Camera Publisher: `/?view=cam&room=...&slot=1..8&token=...`

### v0.3.0 — Phase 3: Sports Live Engine, Instant Replay & Social Engagement (2026-12-28)
- **Schema Version:** `3` (`003_phase3_sports_social` via built-in Node 24 `node:sqlite`)
- **Pre-Migration Backup:** Automatically creates `kawsar_easyobs.db.bak-v2` before upgrading any existing v2 database.
- **New SQLite Tables:** `sports_state`, `sports_undo`, `social_state`.
- **New Endpoints & Views:**
  - Dedicated Sports Browser Source: `/overlay/?view=sports&aspect=16x9&mode=live`
  - Zero-Install Remote Scorer App: `/?view=scorer&token=<scorer_token>` (strictly scoped to `scorer` role)
  - Sports API (`/api/v1/sports/*`), Social API (`/api/v1/social/*`), Auto Audio Ducking (`/api/v1/obs/audio-duck`), A/V Sync Offset (`/api/v1/obs/sync-offset`).
- **OBS Replay Buffer Integration:** Uses OBS WebSocket v5 `SaveReplayBuffer` + `GetLastReplayBufferReplay` -> `kawsar_easyobs_replay_player` (`ffmpeg_source`) at `25%`/`50%`/`75%` slow-mo speed with optional highlight archive under `uploads/highlights/`.

### v0.2.0 — Phase 2: Studio Automation, L-Band Ads, Multi-Brand, Audio & Security (2026-12-28)
- **Schema Version:** `2` (`002_phase2_automation_security` via built-in Node 24 `node:sqlite`)
- **Pre-Migration Backup:** Automatically creates `kawsar_easyobs.db.bak-v1` before upgrading any existing v1 database.
- **New SQLite Tables:** `brands`, `rundown_cues`, `ad_impressions`, `access_tokens`, `soundboard_clips`.
- **Backward Compatibility:** All v1 `NewsroomPayload` snapshots auto-hydrate new optional fields (`themeOverrides`, `infoCard`, `qrOverlay`, `ads.lband`, `ads.schedules`) cleanly via Zod defaults.
- **New Endpoints:** Multi-Brand (`/api/v1/brands`), Theme Export/Import (`/api/v1/theme/*`), Rundown (`/api/v1/rundown/*`), Proof-of-Play (`/api/v1/ads/proof-of-play`, `.csv`, `.html`), Soundboard (`/api/v1/soundboard/*`), Audio Preset & Encoders (`/api/v1/obs/audio-preset`, `/api/v1/obs/encoders`), Security RBAC Tokens & Sessions (`/api/v1/security/*`).
- **Studio UI Refactor:** Split monolithic `App.tsx` into modular tab components under `apps/studio-ui/src/components/` plus dedicated full-screen Mobile Touch Deck (`/?view=touch`) and 3-Step Onboarding Wizard.

### v0.1.0 — Phase 0 (Foundation) & Phase 1 (Newsroom Core MVP) (2026-12-28)
- **Schema Version:** `1` (`001_init_kawsar_easyobs` via built-in Node 24 `node:sqlite`)
- **Database Tables Added:** `kawsar_easyobs_meta`, `broadcast_state`, `undo_history`, `assets`, `audit_logs`, `obs_settings`
- **Package Exports Split:** Separated `@kawsar/shared` (browser-safe) and `@kawsar/shared/node` (Windows/Linux OS path & encoder adapters) so browser bundles remain free of Node built-ins.
- **OBS Compatibility:** Uses OBS WebSocket v5 (`obs-websocket-js`) plus offline Profile/Scene Collection JSON (`kawsar_easyobs_16x9`, `kawsar_easyobs_9x16`, `kawsar_easyobs_*_60fps`) with Windows (`dshow_input`) and Linux (`v4l2_input`, native/Flatpak/Snap) support.
- **Known Fix Included:** Added `flex: 0 0 auto; flex-shrink: 0;` to `.kawsar-canvas` in `@kawsar/overlay` to guarantee exact 16:9 / 9:16 aspect scaling in narrow Preview iframes and standard 1280×800 viewports.
- **Migration Action:** Automatic on first startup (creates `kawsar_easyobs.db` in OS app data directory).

### v0.0.0 — Pre-Alpha Documentation & Architecture Baseline (2026-12-28)
- **Schema Version:** `0` (not yet initialized; `001_init.sql` planned for Phase 0).
- **Changes:** Established documentation structure, project naming (`easyOBS`, `@kawsar/*`, `bd.kawsar.easyobs`, `kawsar_easyobs_*`), feature registry (`docs/FEATURES.md`), and cross-platform architecture blueprint (`docs/ARCHITECTURE.md`).
- **Migration Action:** None (fresh project).
