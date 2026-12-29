# Module Note: Watchdog, Performance Soak QA, Safe Auto-Updater, Diagnostic ZIP & Win/Linux Installers (`v1.0.0`)

**Package/App Scope:** `@kawsar/server` (`watchdog.ts`, `systemHealthService.ts`, `updateService.ts`, `diagnosticService.ts`, `zipBuilder.ts`), `@kawsar/studio-ui` (`SystemAndDiagnosticsTab.tsx`), `apps/desktop` (Tauri v2 Rust shell), `scripts/` (`soak-test.mjs`, `package-linux.sh`, `package-windows.ps1`), `installer/windows/easyobs.iss`, `.github/workflows/release.yml`
**Owner / Namespace:** `kawsar` (`bd.kawsar.easyobs`, `kawsar_easyobs_diagnostics_*.zip`, `kawsar-easyobs.service`)
**Implemented In:** Phase 6 (`v1.0.0`, `schemaVersion: 5`)
**Cross-Platform Parity:** Windows 10/11 (`x64`) & Linux (`x64` — Debian/Ubuntu `.deb`, portable `.tar.gz`, Tauri `.AppImage`)

---

## 1. Watchdog Process Supervisor & Crash Recovery (`F-PROD-04`)
- **Node.js Supervisor (`apps/server/src/watchdog.ts`, `npm run start:watchdog`):**
  - Spawns `apps/server/dist/main.js` with `shell: false` and `KAWSAR_EASYOBS_WATCHDOG=1`.
  - Polls `GET /api/v1/health` every 5 seconds; kills & auto-restarts if 3 consecutive health probes fail or if the child exits unexpectedly.
  - Exponential restart backoff (`1s -> 2s -> 4s -> ... -> 10s`), recording every start/restart/unresponsive event to `<dataDir>/watchdog_events.jsonl`.
  - Because every broadcast state change persists immediately to SQLite (`kawsar_easyobs.db`), OBS Browser Sources reconnect automatically via WebSocket backoff and restore exact On-Air graphics within seconds.
- **Tauri v2 Desktop Tray Wrapper (`apps/desktop/`):**
  - Rust tray shell (`bd.kawsar.easyobs`) supervising the Node Watchdog process, providing 1-click `Open easyOBS Studio`, `Launch OBS Studio` (`obs64.exe` on Windows, native `obs` or Flatpak `com.obsproject.Studio` on Linux), and clean shutdown.

## 2. Performance Modes & Automated Soak Harness (`F-PROD-06`)
- **`SystemHealthService` (`GET /api/v1/system/health`):** Samples process RSS/Heap MB, event-loop lag (ms), OS free/total RAM, SQLite DB size, active WebSocket connections, FFmpeg availability, and Watchdog restart logs.
- **1-Click Render Budget Toggle (`PUT /api/v1/system/fps-mode`):** Switches live Preview & On-Air between **`60fps GPU Mode`** (studio fidelity) and **`30fps Lite Mode`** (reduced CPU/GPU budget for older laptops & field PCs).
- **Automated Soak & Memory-Leak Harness (`scripts/soak-test.mjs`, `npm run test:soak`):**
  - Runs continuous high-frequency newsroom Preview -> On-Air pushes, Undo cycles, Cricket scoring, Social comment/poll votes, and AI caption pushes.
  - Supports fast CI soak (`--cycles=250`) as well as long-duration 24-hour soak testing (`--hours=24 --interval-ms=250`).
  - Verified baseline (`250` cycles): `p50: 18.55 ms`, `p95: 38.45 ms`, `sqliteIntegrity: "ok"`, `passed: true`.

## 3. Safe Idle Auto-Updater (`F-PROD-19`)
- **`SafeIdleUpdateService` (`apps/server/src/services/updateService.ts`):**
  - SemVer comparison (`compareSemver`) against configurable update manifests (`EASYOBS_UPDATE_MANIFEST_URL`) with offline-safe fallback.
  - **Strict On-Air Safety Gate:** Whenever OBS telemetry reports `streaming === true` OR `recording === true` (or simulated live lock is active), `POST /api/v1/system/update/apply` strictly returns **`HTTP 409 Conflict`** (`blockedByLive: true`, `deferredUntilIdle: true`) — guaranteeing a live show is NEVER restarted mid-broadcast.

## 4. 1-Click Diagnostic Support Bundle ZIP (`F-PROD-20`)
- **Pure-TypeScript PKZIP Builder (`zipBuilder.ts`):** Zero external CLI dependencies — uses `node:zlib.deflateRawSync` + CRC32 to generate standard `.zip` files readable natively on Windows Explorer and Linux `unzip`.
- **Included Files (`GET /api/v1/system/diagnostics.zip`):**
  - `README.txt`, `system_info.json` (OS, CPU, RAM, HW encoders, OBS candidate paths), `health_snapshot.json`, `config_summary.json`, `audit_logs.json`, and `obs_logs_tail.txt` (newest local OBS Studio log tail).
- **Mandatory Redaction:** Every single file passes through `redactSecrets()` in `@kawsar/shared` — redacting RTMP stream keys, OBS passwords, and all `kawsar_tok_*` access tokens to `[REDACTED_KAWSAR_EASYOBS]`.

## 5. Cross-Platform Packaging (`F-PROD-18`)
- **Linux (`npm run package:linux` -> `scripts/package-linux.sh`):**
  - Builds real Debian/Ubuntu package `dist-packages/easyobs_1.0.0_amd64.deb` (installs `/opt/kawsar-easyobs`, `/usr/bin/easyobs`, XDG `.desktop` entry, and systemd user unit `kawsar-easyobs.service`) plus portable `dist-packages/easyobs-1.0.0-linux-x64-portable.tar.gz`.
- **Windows (`scripts/package-windows.ps1` + `installer/windows/easyobs.iss`):**
  - Builds portable `easyOBS-1.0.0-win64-portable.zip` with 1-click `Start-easyOBS.bat` Watchdog launcher and compiles native Inno Setup installer `easyOBS-1.0.0-win64-setup.exe`.
- **Automated Release CI (`.github/workflows/release.yml`):** Full `ubuntu-latest` + `windows-latest` verification, soak testing, and installer artifact publishing on `v*` tags.
