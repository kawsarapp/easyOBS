# Module Note: Live Election/Market Data Overlays, 64-District Auto Weather & Prayer, CSV Sync, Branded WebM Stingers, 24/7 Playout, WebMIDI & Full Studio Backup (`v2.0.0`)

**Package/App Scope:** `@kawsar/shared` (`schemas/tvDataOps.ts` + `BANGLADESH_64_DISTRICTS`), `@kawsar/media-worker` (`generateBrandedStingerWebm`), `@kawsar/server` (`TvDataOpsService`, Migration `008_phase9_tvdata_playout_ops`), `@kawsar/overlay` (`TvDataOverlayLayer.tsx`), `@kawsar/studio-ui` (`TvDataAndOpsTab.tsx`)
**Owner / Namespace:** `kawsar` (`bd.kawsar.easyobs`, `kawsar_easyobs_stinger_*`, `kawsar_easyobs_full_backup_*`, `kawsar_easyobs_playout_247`)
**Implemented In:** Phase 9 (`v2.0.0`, `schemaVersion: 8`)
**Cross-Platform Parity:** Windows 10/11 & Linux (`spawn("ffmpeg", args, { shell: false })`, pure-TS PKZIP backup builder, browser WebMIDI + OS-agnostic Stream Deck HTTP triggers)

---

## 1. Architecture & Components

### A. Live Election / Budget / Market Data Board (`F-DATA-01`)
- Broadcast overlay (`TvDataOverlayLayer.tsx`) supporting three modes: **`election_tally`** (seat tally + animated party bars + vote share), **`bar_chart`**, and **`market_board`** (2×2 currency/gold/index cards).
- Live `+1` / `-1` seat controls via `POST /api/v1/tvdata/election/seat` with sub-50ms WebSocket `tvdata:sync` updates.

### B. 64-District Bangladesh Auto Weather & Offline Prayer/Iftar Countdown (`F-DATA-02`)
- Full catalog of all **64 districts of Bangladesh** (`BANGLADESH_64_DISTRICTS`) with Bengali/English names and exact lat/lon coordinates.
- Pure astronomical solar-declination & hour-angle calculator (`calculateBangladeshPrayerTimes`, BST UTC+6, Karachi/Islamic Foundation 18° Fajr/Isha, Hanafi Asr) computes Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha, Sahri End, Iftar & next prayer **100% offline**.
- Zero-API-key live weather sync via Open-Meteo (`api.open-meteo.com`) translating WMO weather codes into natural Bengali and optionally pushing live city + temperature straight into the broadcast top bar.
- Renders `.kawsar-prayer-badge` (top-right) and `.kawsar-market-strip` (top-left) cleanly without colliding with `.kawsar-election-board` or lower-thirds.

### C. Google Sheets & CSV Live Data Sync (`F-DATA-03`)
- RFC-4180 CSV parser (`parseCsvTable`) fetching any published Google Sheet CSV URL OR pasted CSV text -> populates **Election Parties**, **Market Board**, or **Newsroom Ticker** (`POST /api/v1/tvdata/sheets/sync`).

### D. Custom Branded Logo Stinger Transition Generator (`F-TV-01`)
- `generateBrandedStingerWebm` in `@kawsar/media-worker` runs FFmpeg `libvpx-vp9` (`yuva420p` alpha channel) to render a 1.4s transparent TV wipe transition with the channel's own brand colors and bundled `Noto Sans Bengali` channel name, downloadable under `/uploads/stingers/kawsar_easyobs_stinger_*.webm` for instant OBS `Scene Transitions -> Stinger` import.

### E. 24/7 Virtual TV Channel Playout Scheduler (`F-TV-02`)
- Unattended scheduled loop playlist (`bulletin`, `program`, `ad`, `bumper`) advancing automatically on item duration timers (`start`, `next`, `stop`) and pushing each item to OBS Media Source (`kawsar_easyobs_playout_247`).

### F. WebMIDI / USB Foot-Pedal & Stream Deck Controller (`F-HW-01`)
- Browser `navigator.requestMIDIAccess()` listener maps physical MIDI pads or USB foot-pedals directly to studio actions (`push_live`, `undo`, `panic_hide`, `toggle_breaking`, `toggle_lband`, `cam_1..4`, `sfx_breaking`).
- Every action is also callable via `POST /api/v1/hardware/trigger/:action` for 1-click Elgato Stream Deck HTTP webhooks.

### G. 1-Click Full Studio Snapshot Backup ZIP & Cloud Sync (`F-OPS-01`)
- `GET /api/v1/backup/full.zip` checkpoints SQLite WAL, bundles `manifest.json` + `kawsar_easyobs.db` + all uploaded logos, ads, custom fonts, audio & stingers into a portable `.zip`, optionally mirrors it to any local Google Drive / Dropbox / Syncthing folder (`cloudSyncFolderPath`), and includes `POST /api/v1/backup/verify` to validate restore archives cleanly.

---

## 2. Database Migration (`schemaVersion: 8`)
- Migration `008_phase9_tvdata_playout_ops` creates `tvdata_ops_state` with automatic `kawsar_easyobs.db.bak-v7` pre-migration backup.
