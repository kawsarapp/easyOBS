# Module Note: Newsroom Core, OBS Bridge, Overlay Engine & Studio Dock

- **Packages:** `@kawsar/obs-bridge`, `@kawsar/server`, `@kawsar/overlay`, `@kawsar/studio-ui`
- **Phase:** Phase 1 (MVP)
- **OBS Sources Created:** `kawsar_easyobs_overlay_16x9`, `kawsar_easyobs_overlay_9x16`, `kawsar_easyobs_camera_main`
- **OBS Scenes Created:** `লাইভ (easyOBS)`, `শুধু ক্যামেরা (easyOBS)`, `শুধু লেখা (easyOBS)`

---

## Architecture Breakdown

### 1. OBS Bridge (`@kawsar/obs-bridge`)
- **OBS WebSocket v5 (`obsClient.ts`):** Connects to running OBS Studio (`ws://127.0.0.1:4455`), polls live FPS/CPU/dropped frames/active scene every 3 seconds, switches scenes, and creates all scenes + Browser Source + OS-appropriate camera input (`dshow_input` on Windows, `v4l2_input` on Linux) in 1 click.
- **Offline Profile & Scene Generator (`profileGenerator.ts`):** Generates `basic.ini`, OBS Scene Collection JSON, `Install-Windows.bat` (CRLF), and `install-linux.sh` (LF, auto-detects native/Flatpak/Snap OBS). Also supports 1-click direct local install onto the host PC.

### 2. Core Broadcast Engine (`@kawsar/server`)
- **Storage:** Built-in Node 24 `node:sqlite` (`kawsar_easyobs.db`) with WAL mode and forward-only migrations (`001_init_kawsar_easyobs`). Zero native `node-gyp` build issues on Windows or Linux.
- **Dual-Buffer State Machine (`broadcastEngine.ts`):**
  - Edits go only to `preview` (`PUT /api/v1/state/preview` or WS `state:replace_preview`).
  - `POST /api/v1/state/push-live` (`Ctrl+Enter`) atomically snapshots current `onAir` into `undo_history` (depth 20), stamps `shownAt`/`triggeredAt` for auto-hide timers, copies `preview` -> `onAir`, writes to `audit_logs`, persists to SQLite, and broadcasts over `/ws` in <50ms.
  - `POST /api/v1/state/undo` pops the previous snapshot instantaneously.
  - `POST /api/v1/state/panic` switches `none` / `hide_all` / `brb_slate` without erasing Preview/On-Air work.
- **RSS / WordPress Poller (`rssFetcher.ts`):** Zero-bloat RSS 2.0 & Atom XML parser with strict XSS sanitization and automatic 5-minute refresh + manual `POST /api/v1/rss/refresh`.
- **Future Upgrade Adapters (`adapters/interfaces.ts`):** `AuthAdapter` (`LocalTokenAuthAdapter`) and `StorageAdapter` (`LocalStorageAdapter`).

### 3. Zero-Flicker Overlay Engine (`@kawsar/overlay`)
- Served at `/overlay/` (`?aspect=16x9|9x16&mode=live|preview&fps=60|30&safezone=...`).
- **8 TV Designs (`design-1` .. `design-8`)** with GPU-composited `translate3d` Bangla scrolling ticker, bundled offline Noto fonts + custom `.ttf/.woff2` injection, Bengali/English live clock & date, location/weather, `LIVE`/`JUST IN`/`BREAKING`, lower-thirds with auto-hide timer, 4 ad slots (PNG/GIF/MP4/WebM), asset preloader, exponential-backoff WebSocket reconnect (never clears active graphics on momentary drop), and Panic BRB slate.

### 4. In-OBS Custom Dock & Remote Studio UI (`@kawsar/studio-ui`)
- Served at `/` (full desktop/LAN control) and `/?dock=1` (compact In-OBS Custom Browser Dock).
- Dual live monitors (**Preview** left with Platform Safe-Zone guides + **On-Air** right), `Ctrl+Enter` push live, Undo, Panic buttons, 6 modular control tabs, file uploads (logo, ads, fonts), OBS 1-click setup, and LAN QR code for phone/tablet remote control.

---

## Running Locally (Windows & Linux)
```bash
npm install
npm run build
npm start
```
Then open:
- **Studio Control UI:** `http://127.0.0.1:4780/`
- **OBS Custom Browser Dock:** `http://127.0.0.1:4780/?dock=1`
- **OBS Browser Source (16:9):** `http://127.0.0.1:4780/overlay/?aspect=16x9&mode=live`
- **OBS Browser Source (9:16):** `http://127.0.0.1:4780/overlay/?aspect=9x16&mode=live`
