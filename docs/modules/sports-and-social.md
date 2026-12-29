# Module Note: Phase 3 — Sports Broadcast Engine, Instant Replay & Social Engagement

- **Version:** `v0.3.0` (`schemaVersion: 3`, DB Migration `003_phase3_sports_social`)
- **Packages Updated:** `@kawsar/shared`, `@kawsar/obs-bridge`, `@kawsar/server`, `@kawsar/overlay`, `@kawsar/studio-ui`
- **Features Delivered:** `F-SPT-01`, `F-SPT-02`, `F-SPT-03`, `F-SPT-04`, `F-SPT-05`, `F-SOC-01`, `F-SOC-02`, `F-SOC-04`, `F-PROD-09`

---

## Architecture Highlights

### 1. Multi-Sport Scoreboard & Tournament Engine (`SportsEngine`)
- **6 Supported Sports:** Cricket, Football, Badminton, Volleyball, Kabaddi, Basketball across **8 TV Sports Designs (`sports-1`..`sports-8`)** with 1-click **Bangla (`bn`) / English (`en`)** toggle.
- **Automated Cricket Math:** Records runs, wides/no-balls/byes/leg-byes, wickets, automatic strike rotation on odd runs & over completion, live CRR / RRR, partnership runs/balls, over-by-over ball chips, live batting & bowling scorecards, 30-step SQLite Undo (`sports_undo`), and automatic celebratory stingers (`4!`, `6!`, `OUT!`, `GOAL!`, `SUPER RAID!`, `3-POINTER!`).
- **Tournament & Stats Overlay Cards:** Batting Card, Bowling Card, Playing XI, Match Summary, Auto-Sorted Points Table (`points_table`), Fixtures, and Man of the Match.
- **Dedicated Sports Browser Source URL:** `/overlay/?view=sports&aspect=16x9&mode=live`

### 2. Zero-Install QR Remote Scorer
- `GET /api/v1/sports/scorer-qr` issues/reuses a scoped 24-hour `scorer` role token (`kawsar_tok_*`) and generates a scannable QR code pointing to `/?view=scorer&token=<token>`.
- Enforces strict RBAC isolation: `scorer` tokens can operate sports scoring & replay endpoints (`200`) but are blocked (`403`) from modifying News On-Air or studio security settings.

### 3. Instant Slow-Motion Replay (`OBS Replay Buffer`)
- `POST /api/v1/sports/replay` triggers OBS WebSocket `SaveReplayBuffer` -> loads the clip into `kawsar_easyobs_replay_player` (`ffmpeg_source`) at selectable `0.25x` / `0.5x` / `0.75x` slow-motion speed, optionally archives a highlight copy in `uploads/highlights/`, and displays the live `REPLAY` badge + stinger on the overlay.

### 4. Social Live Engagement (`SocialLiveService`)
- **Live Comments On-Screen Pinning:** Ingests YouTube Live Chat API v3, Facebook Live Graph API, or manual/simulator comments with strict XSS sanitization; 1-click Pin/Unpin renders a TV-style viewer comment card with platform badge & avatar.
- **Auto Comment-Driven Polls:** Automatically tallies poll keyword matches (`#A`, `#B`, `হ্যাঁ`, `না`) from incoming comments (deduplicated per author) and renders animated percentage bars summing cleanly to 100%.
- **Unified Viewer Count:** Tracks combined Facebook + YouTube live viewers with optional on-screen counter pill.

### 5. Auto Audio Ducking & A/V Sync Calibrator
- **Auto Audio Ducking (`POST /api/v1/obs/audio-duck`):** Smoothly ducks any OBS BGM/audio input via `SetInputVolume` and restores original gain automatically.
- **A/V Sync Calibrator (`POST /api/v1/obs/sync-offset`):** Built-in 1-second visual flash + 1kHz Web Audio clap pulse paired with millisecond OBS `SetInputAudioSyncOffset` control (`-500ms` to `+1000ms`).
