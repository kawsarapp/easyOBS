# System Architecture & Technical Blueprint (`ARCHITECTURE.md`)

This document defines the technical architecture of **easyOBS** (`bd.kawsar.easyobs`, npm scope `@kawsar/*`, internal ID prefix `kawsar_easyobs_`) to guarantee:
1. **100% Windows PC & Linux cross-platform parity**
2. **Broadcast-grade stability** (zero-flicker, offline-first, low CPU/GPU usage)
3. **Clean, fresh, future-upgradeable modular code** (pluggable features & future SaaS-ready interfaces)

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph OBS["OBS Studio (Windows & Linux)"]
        DOCK["In-OBS Custom Browser Dock"]
        BS16["Browser Source 16:9 (1920x1080)"]
        BS9["Browser Source 9:16 (1080x1920)"]
        BS_SPT["Sports Browser Source"]
        OBS_WS["OBS WebSocket v5 API"]
        OBS_RPL["OBS Replay Buffer & Audio Filters"]
    end

    subgraph DESKTOP["Desktop App / Tray & Watchdog (Tauri v2 - Win/Linux)"]
        SERVER["Core Broadcast Engine (Node.js / TypeScript + Fastify + WS)"]
        DB[("Local SQLite DB + Asset Cache")]
        FFMPEG["Media Worker (FFmpeg: 9:16 Clips, SRT, Audio)"]
        WEBRTC["WebRTC Hub (LAN P2P / LiveKit / Coturn)"]
    end

    subgraph REMOTE["Remote Clients (LAN Wi-Fi / Tunnel)"]
        PROD["Producer / Graphics Control"]
        SCORER["Sports Scorer (QR Link)"]
        GUEST["Podcast / Guest & Mobile Cams (2-8+)"]
        PROMPTER["Anchor Teleprompter"]
    end

    DOCK <-->|"WebSocket (Live Sync)"| SERVER
    PROD <-->|"Tokenized WS/HTTP"| SERVER
    SCORER <-->|"Tokenized WS"| SERVER
    PROMPTER <-->|"WS"| SERVER
    SERVER -->|"Push On-Air State (<50ms)"| BS16
    SERVER -->|"Push On-Air State (<50ms)"| BS9
    SERVER -->|"Push Score & Stingers"| BS_SPT
    SERVER <-->|"Auto Scenes, Replay, Telemetry"| OBS_WS
    OBS_WS --- OBS_RPL
    SERVER <--> DB
    SERVER <--> FFMPEG
    GUEST <--> WEBRTC
    WEBRTC <--> OBS
```

---

## 2. Technology Stack (Chosen for Windows + Linux Stability & Maintainability)

| Layer | Technology | Why |
| :--- | :--- | :--- |
| **Language** | **TypeScript (strict mode)** across shared/server/UI/overlay | Single strongly-typed language, zero drift between backend state and overlay UI |
| **Backend Engine** | **Node.js 24 LTS + Fastify + `ws` + built-in `node:sqlite`** | Fast, zero native `node-gyp` build friction on Windows & Linux, low memory, embedded SQLite |
| **Schema & Validation** | **Zod** (`packages/shared`) | Runtime input validation, strict schema versioning (`schemaVersion`), XSS defense |
| **Overlay Renderer** | **React 19 + Vite + GPU CSS (`transform3d`)** | Perfect Bangla conjunct (`যুক্তবর্ণ`) rendering in OBS CEF, 60fps jank-free tickers, tiny bundle |
| **Control Dashboard & Dock** | **React 19 + Vite + TypeScript** | Responsive split Preview/On-Air workspace usable inside an OBS Custom Dock and mobile browsers |
| **OBS Integration** | **`obs-websocket-js` (OBS WS v5) + OS Config Injector** | Built into OBS 28+; auto-creates scenes, controls Replay Buffer, reads live FPS/bitrate/audio telemetry |
| **Media Processing** | **FFmpeg** (`packages/media-worker`) | Cross-platform 9:16 Reels clip cutter, SRT fallback relay, audio processing |
| **Multi-Guest / Multi-Cam** | **WebRTC** (LAN P2P + optional Coturn / LiveKit adapter) | No-app browser joining for 2–8+ guests and mobile cameras, works across CGNAT 4G with TURN |
| **Desktop Packaging & Watchdog** | **Tauri v2 (Rust)** (`apps/desktop`) | Ultra-lightweight (<15MB wrapper vs Electron's 150MB+), native Windows `.exe`/`.msi` & Linux `.deb`/`.AppImage`, system tray & process watchdog |

---

## 3. Cross-Platform Strategy (Windows PC & Linux)

All OS-dependent behavior is isolated behind `packages/shared/src/platform/osAdapter.ts`:

| Concern | Windows 10/11 (`win32`) | Linux (`linux`) |
| :--- | :--- | :--- |
| **OBS Config Path** | `%APPDATA%\obs-studio\basic\` | `~/.config/obs-studio/basic/` AND Flatpak `~/.var/app/com.obsproject.Studio/config/obs-studio/basic/` |
| **App Data & SQLite Path** | `%LOCALAPPDATA%\kawsar-easyobs\` | `$XDG_DATA_HOME/kawsar-easyobs/` (fallback `~/.local/share/kawsar-easyobs/`) |
| **Hardware Encoders** | `NVENC`, `QSV`, `AMF`, `x264` | `NVENC`, `VAAPI`, `QSV`, `x264` |
| **FFmpeg Resolution** | Bundled `ffmpeg.exe` or `PATH` | Bundled static `ffmpeg` or system `/usr/bin/ffmpeg` |
| **Process / Watchdog** | Tauri sidecar + Windows Job Object cleanup | Tauri sidecar + POSIX `SIGTERM`/`SIGKILL` process group cleanup |
| **Installer Artifacts** | `.exe` (NSIS) & `.msi` | `.deb` & `.AppImage` |
| **File Paths & Line Endings** | Strict `path.join` / `path.resolve`, `.gitattributes` enforcing LF for code & CRLF only for `.bat` scripts | Strict `path.join` / `path.resolve`, LF everywhere |

---

## 4. State Machine: Preview -> On-Air, Undo & Panic

To guarantee broadcast safety, every overlay module follows an immutable dual-buffer state model:

```text
[Draft / Preview State]  --(Ctrl+Enter: Push Live)-->  [On-Air State]  --(Broadcast via WS)-->  [OBS Browser Sources]
                                                             │
                                               (Pushes previous snapshot)
                                                             ▼
                                                    [Undo Stack (Last 20)]
```

- **Atomic Push:** Changes in Preview never affect On-Air until explicitly pushed (or quick-toggled for live sports scores).
- **Undo / Revert:** 1-click restores the previous On-Air snapshot immediately.
- **Panic / Kill Switch:** Overrides all overlay outputs at the highest priority layer (`panicMode: "hide_all" | "brb_slate"`) without erasing the underlying Preview/On-Air work.
- **Crash Recovery:** Every On-Air transition writes a lightweight JSON snapshot into SQLite (`broadcast_state` table) so a crash/restart resumes seamlessly.

---

## 5. Modular Plugin Architecture & Future Upgradeability

Every major feature lives in its own isolated module under `packages/plugins/<module-name>/`:

```text
packages/plugins/sports/
├── schema.ts          # Zod state & event schemas (versioned)
├── engine.ts          # Pure state reducer / scoring & math logic (100% unit-testable)
├── routes.ts          # Fastify HTTP + WS handlers
├── overlay/           # Overlay React components for OBS Browser Source
├── control/           # Control panel & mobile scorer React views
└── README.md          # Module-specific architecture & upgrade notes
```

### Extension Hooks Preserved for Future Upgrades (Without Core Refactor)
1. **`AuthAdapter` Interface:** Defaults to local tokenized RBAC (`LocalTokenAuthAdapter`). Future SaaS/SSO auth simply swaps this adapter.
2. **`StorageAdapter` Interface:** Defaults to local filesystem + SQLite (`LocalStorageAdapter`). Future cloud sync/S3 asset storage swaps cleanly.
3. **`STTAdapter` Interface:** Pluggable speech-to-text backend (`WhisperLocalAdapter`, `VoskAdapter`, or cloud STT).
4. **`SocialIngestAdapter` Interface:** Pluggable adapters per platform (`YouTubeLiveAdapter`, `FacebookLiveAdapter`, `MockTestAdapter`).
5. **Versioned Migrations:** Both SQLite tables (`migrations/NNN_*.sql`) and JSON theme/profile exports (`schemaVersion`) carry explicit version numbers with automated forward migrators documented in `docs/UPGRADE_NOTES.md`.

---

## 6. Security Model (Local + Remote LAN/Tunnel)
- **Strict Input Sanitization:** Every text field rendered in an overlay (tickers, captions, scorer inputs, Facebook/YouTube comments) is validated via Zod and escaped/sanitized (no raw `dangerouslySetInnerHTML`).
- **Scoped Expiring Tokens:** Separate tokens for:
  - `overlay` (read-only WebSocket subscription)
  - `scorer` (write access restricted strictly to active match scoring events)
  - `operator` (role-scoped control panel access)
  - `guest` (room-scoped WebRTC join token)
- **1-Click Token Revocation:** Rotating any token immediately disconnects active sockets using the old token.
- **Audit Logging:** All On-Air pushes, ad plays, score edits, and permission changes write to an append-only `audit_logs` SQLite table.
- **Secret Redaction:** Diagnostic bundle exporter automatically strips RTMP stream keys, OBS WebSocket passwords, OAuth tokens, and API keys before zipping.
