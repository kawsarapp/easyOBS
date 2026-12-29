# easyOBS

Cross-platform (**Windows 10/11 & Linux**) broadcast graphics, live studio control, sports scoreboard, WebRTC multi-guest/multi-camera hub, multi-platform streaming, and OBS Studio automation suite — built with full **Bengali (বাংলা) & English** typography support.

Created by **Kawsar** (`bd.kawsar.easyobs`).

---

## Highlights
- **Newsroom Graphics & 60fps Bangla Ticker:** 8 TV-style templates (`16:9` & `9:16`), bundled offline Noto Bangla/Latin fonts, GPU-accelerated scrolling ticker, RSS/WordPress headline feed, custom visual theme editor, Quote/Highlights/PiP cards, dynamic QR codes, and safe-zone guides.
- **Live Broadcast Control:** Split Preview & On-Air monitors (`Ctrl+Enter` push live, 20-step Undo, Panic Hide / BRB slate), In-OBS Custom Browser Dock (`/?dock=1`), Rundown cue playlist, mobile Touch Deck (`/?view=touch`), Soundboard SFX, and role-based expiring access tokens (`kawsar_tok_*`).
- **Sponsor & Ad Engine:** 4 ad slots (PNG/GIF/MP4/WebM), TV-style L-Band mode, automated ad rotation scheduler, and SQLite Proof-of-Play reporting (CSV & printable PDF/HTML).
- **Sports Live & Slow-Mo Replay:** Cricket, Football, Badminton, Volleyball, Kabaddi, and Basketball across 8 themes with BN/EN toggle, zero-login QR Remote Scorer (`/?view=scorer`), auto CRR/RRR & Points Table, event stingers, and OBS Replay Buffer slow-motion playback (`0.25x`/`0.5x`/`0.75x`).
- **WebRTC Podcast, Multi-Guest & 8-Cam Switcher:** Browser-link guest joining (`/?view=guest`), Green Room, 6 dynamic layouts, backstage producer chat/IFB, Mix-Minus AEC, ISO WebM track upload, configurable STUN/TURN, and 8-slot mobile camera ingest (`/?view=cam&slot=1..8`).
- **Multi-Platform Hub & Unified Chat:** Connect Facebook, YouTube, TikTok (`9:16`), Instagram (`9:16`), Twitch, LinkedIn, Kick, X & Custom RTMP with dual-canvas FFmpeg Multi-RTMP relay, live chat connectors (Twitch IRC WS, YouTube/Facebook API), Bangla/English auto-moderation & quarantine, cross-post reply, and animated SuperChat / Stars / Bits / bKash-Nagad donation alerts.
- **AI Tools, MoJo Bot & Data Graphics:** Live Bangla/English subtitles + bilingual translation, Whisper.cpp bridge, AI auto active-speaker director, news script/ticker/SEO generator, FFmpeg `9:16` Reels clip maker with burned-in Bangla ASS captions, mirrored anchor teleprompter (`/?view=prompter`), Telegram/WhatsApp MoJo ingest queue, 1-click Cloudflare/Tailscale HTTPS tunnel, Election/Market charts, 64-district Bangladesh auto weather & prayer/iftar countdown, Google Sheets/CSV sync, VP9 Alpha WebM stinger generator, and 24/7 playout scheduler.
- **Operations & Packaging:** Cross-platform Watchdog supervisor, `60fps GPU` vs `30fps Lite` mode, safe idle auto-updater (blocked while OBS is streaming/recording), 1-click redacted diagnostic ZIP, full studio backup/restore ZIP, WebMIDI/Stream Deck triggers, Linux `.deb` & `.tar.gz`, Windows Inno Setup `.exe` & `.zip`, and Tauri v2 desktop wrapper.

---

## Repository Layout

```text
easyOBS/
├── apps/
│   ├── server/          # Fastify + WebSocket + SQLite broadcast engine & Watchdog supervisor
│   ├── studio-ui/       # 15-tab Studio Control Console, OBS Dock, Touch Deck, Scorer, Guest & Prompter
│   ├── overlay/         # Zero-flicker OBS Browser Source renderer (16:9 & 9:16)
│   └── desktop/         # Tauri v2 (Rust) cross-platform tray launcher & desktop bundle
├── packages/
│   ├── shared/          # Versioned Zod schemas, sanitization, 64-district catalog & OS adapters
│   ├── obs-bridge/      # OBS WebSocket v5 client, HW encoder detector & Win/Linux profile injector
│   └── media-worker/    # FFmpeg 9:16 Reels/ASS burn-in, VP9 Alpha Stingers & Dual-Canvas Multi-RTMP
├── assets/fonts/        # Bundled SIL-OFL Noto Sans Bengali, Noto Serif Bengali & Noto Sans
├── scripts/             # Linux .deb packager, Windows PowerShell packager & soak test harness
├── installer/windows/   # Inno Setup (.exe) installer definition
└── docs/                # User manuals (BN/EN), architecture, feature list, upgrade notes & module docs
```

---

### 1-Click Auto-Setup (Auto-Installs Missing Dependencies)
- **Windows 10/11:** Double-click `Setup-Windows.bat` (auto-installs missing `Git`, `Node.js LTS`, `FFmpeg`, `OBS Studio`, `cloudflared` via `winget`, opens LAN port `4780`, builds & launches).
- **Linux (Ubuntu/Debian/Fedora/Arch):** Run `bash scripts/setup-linux.sh` (or `sudo apt install ./easyobs_2.0.0_amd64.deb`).
- **In-App Health Installer:** Open **System, Update & Diagnostics** inside easyOBS anytime to inspect `Node.js`, `FFmpeg`, `OBS Studio`, `cloudflared`, `Tailscale`, and `Git` and install missing tools with 1 click.

### Manual Quick Start (Windows & Linux)

Requires **Node.js >= 22.13** (Node 24 LTS recommended) and **FFmpeg** in `PATH`.

```bash
git clone https://github.com/kawsarapp/easyOBS.git
cd easyOBS
npm install
npm run build
npm run start:watchdog
```

### Key Local Endpoints
- **Studio Control Console:** `http://127.0.0.1:4780/`
- **OBS Custom Browser Dock:** `http://127.0.0.1:4780/?dock=1`
- **Mobile Touch Deck:** `http://127.0.0.1:4780/?view=touch`
- **Mirrored Anchor Teleprompter:** `http://127.0.0.1:4780/?view=prompter`
- **Built-In Offline Help & Setup Guide:** `http://127.0.0.1:4780/?view=help` (or click **`হেল্প ও গাইড`** in the Studio top bar)
- **OBS Browser Source (News 16:9):** `http://127.0.0.1:4780/overlay/?aspect=16x9&mode=live`
- **OBS Browser Source (News 9:16):** `http://127.0.0.1:4780/overlay/?aspect=9x16&mode=live`
- **OBS Browser Source (Sports):** `http://127.0.0.1:4780/overlay/?view=sports&aspect=16x9&mode=live`
- **OBS Browser Source (Guest Stage):** `http://127.0.0.1:4780/overlay/?view=guest-stage&aspect=16x9&mode=live`
- **OBS Browser Source (8-Cam Program):** `http://127.0.0.1:4780/overlay/?view=multicam&aspect=16x9&mode=live`

### Testing & Packaging
```bash
npm run typecheck        # Strict TypeScript check across all 6 workspaces
npm test                 # Unit & integration test suite (Vitest)
npm run test:soak        # Automated stability & memory-leak soak test
npm run package:linux    # Build Debian/Ubuntu .deb & portable .tar.gz
```

On Windows 10/11:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\package-windows.ps1
```

---

## Documentation
- **[সম্পূর্ণ সেটআপ ও কানেকশন গাইড — Windows, Linux, OBS ও ৯ প্ল্যাটফর্ম (বাংলা)](./docs/SETUP_AND_CONNECT_BN.md)**
- [বাংলা ইউজার গাইড (Bengali Guide)](./docs/USER_GUIDE_BN.md)
- [English User Guide](./docs/USER_GUIDE_EN.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Feature Checklist](./docs/FEATURES.md)
- [Roadmap](./docs/PLAN.md)
- [Upgrade & Migration Notes](./docs/UPGRADE_NOTES.md)
- [Changelog](./CHANGELOG.md)
- [Development Guidelines](./docs/DEVELOPMENT_RULES.md)

---

## License
MIT — see [LICENSE](./LICENSE).
