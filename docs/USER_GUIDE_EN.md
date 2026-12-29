# easyOBS v2.0.0 — User & Broadcast Operator Guide (`by Kawsar`)

**easyOBS** (`bd.kawsar.easyobs`) is a cross-platform (**Windows 10/11 & Linux**) production broadcast suite for OBS Studio featuring TV-grade Bangla & English newsroom graphics, 60fps tickers, L-Band ads with Proof-of-Play, 6-sport scoreboards with slow-motion replay, WebRTC multi-guest & 8-camera studio, real-time AI subtitles, 1-click 9:16 Reels clip maker, mirrored teleprompter, Watchdog crash recovery, and safe-idle updates.

---

## 1. Installation (Windows & Linux)

### Linux (Debian / Ubuntu / Mint / Pop!_OS)
```bash
sudo apt install ./easyobs_2.0.0_amd64.deb
easyobs
```
- Optional background auto-start: `systemctl --user enable --now kawsar-easyobs`
- Non-Debian distros (Arch / Fedora): extract `easyobs-2.0.0-linux-x64-portable.tar.gz` and run `node apps/server/dist/watchdog.js`.

### Windows 10 / 11 (x64)
- Run `easyOBS-2.0.0-win64-setup.exe` (or unzip `easyOBS-2.0.0-win64-portable.zip` and double-click `Start-easyOBS.bat`).
- Your browser automatically opens `http://127.0.0.1:4780/` while the Watchdog supervises the local broadcast server.

### From Source (Any OS with Node >= 22.13 / 24 & FFmpeg)
```bash
npm install
npm run build
npm run start:watchdog
```

---

## 2. Connecting OBS Studio
1. In OBS Studio, open `Tools` -> `WebSocket Server Settings` -> enable WebSocket Server on port `4455`.
2. Open the **Onboarding Wizard** (`উইজার্ড`) or **Soundboard, OBS & Audio** tab in easyOBS and click Connect.
3. Click **1-Click Auto OBS Setup** (or install offline Profile/Scene JSON for Windows/Linux) to create scenes and Browser Sources automatically.
4. **In-OBS Dock:** `Docks` -> `Custom Browser Docks` -> add `http://127.0.0.1:4780/?dock=1`.

---

## 3. Broadcast URLs Reference

| Endpoint | Purpose |
| :--- | :--- |
| `http://127.0.0.1:4780/` | Full Studio Control Console (15 Tabs: News, Ads, Sports, Guests, Multi-Platform Hub, AI Director/MoJo, Data Charts/24x7 Playout/MIDI/Backup, System) |
| `http://127.0.0.1:4780/?dock=1` | Compact In-OBS Custom Browser Dock |
| `http://127.0.0.1:4780/?view=touch` | Full-Screen Mobile/Tablet Stream-Deck Touch Pad |
| `http://127.0.0.1:4780/?view=prompter` | Pure-Black Mirrored Anchor Teleprompter |
| `http://127.0.0.1:4780/?view=scorer&token=...` | Zero-Login QR Mobile Sports Scorer |
| `http://127.0.0.1:4780/?view=guest&room=...&token=...` | Zero-App WebRTC Guest / Podcast Portal |
| `http://127.0.0.1:4780/?view=cam&room=...&slot=1..8&token=...` | Mobile Multi-Camera Publisher (up to 8 slots) |
| `http://127.0.0.1:4780/overlay/?aspect=16x9&mode=live` | OBS Browser Source — Newsroom 16:9 (`1920×1080`) |
| `http://127.0.0.1:4780/overlay/?aspect=9x16&mode=live` | OBS Browser Source — Reels/Vertical 9:16 (`1080×1920`) |
| `http://127.0.0.1:4780/overlay/?view=sports&aspect=16x9&mode=live` | OBS Browser Source — Multi-Sport Scoreboard & Stingers |
| `http://127.0.0.1:4780/overlay/?view=guest-stage&aspect=16x9&mode=live` | OBS Browser Source — Multi-Guest / Podcast Stage |
| `http://127.0.0.1:4780/overlay/?view=multicam&aspect=16x9&mode=live` | OBS Browser Source — 8-Camera Program Switcher |

---

## 4. Production Safety & Maintenance
- **Keyboard Hotkeys:** `Ctrl+Enter` (Push Preview -> On-Air), `Alt+Z` (Undo), `Alt+B` (Toggle Breaking), `Alt+L` (Toggle L-Band Ad), `Alt+H` (Panic Hide All).
- **30fps Lite Mode:** Switch from `60fps GPU` to `30fps Lite` inside **Tab 12 (`System, Update & Diagnostics`)** on modest hardware.
- **Safe Idle Auto-Updater:** Updates and restarts are hard-blocked (`HTTP 409`) whenever OBS is streaming or recording.
- **1-Click Diagnostic ZIP:** Download from Tab 12 to collect logs and system info with automatic redaction of all stream keys, OBS passwords, and `kawsar_tok_*` tokens.
- **Soak Verification:** Run `npm run test:soak` (or `node scripts/soak-test.mjs --hours=24 --interval-ms=250`) to verify continuous stability and SQLite integrity.
