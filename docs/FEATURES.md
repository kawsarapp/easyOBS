# Feature Checklist (`FEATURES.md`)

Tracked features for **easyOBS** (`@kawsar/easyobs`) targeting **Windows 10/11** and **Linux**.

### Status Legend
- `[ ]` Planned
- `[~]` In Progress
- `[x]` Completed & Verified (Windows + Linux)

---

## 1. Newsroom & Broadcast Graphics Engine (`F-NEWS`)

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-NEWS-01` | **Multi-Design Broadcast Templates** | 8+ TV-style news templates supporting both `16:9` (1920×1080) and `9:16` (1080×1920), instant mid-live switching | P1 | `[x]` |
| `F-NEWS-02` | **Channel Logo & Animated Badges** | PNG/SVG/Animated WebM channel logo, animated `LIVE` badge, flashing `JUST IN` & `BREAKING NEWS` alerts | P1 | `[x]` |
| `F-NEWS-03` | **Live Clock, Date & Location/Weather Badge** | Real-time Bangla/English clock & date, city/location tag, optional weather/temperature badge | P1 | `[x]` |
| `F-NEWS-04` | **Lower-Third & Reporter Cards** | Reporter/guest name, designation, location, dual-line lower-third with smooth GPU enter/exit animations | P1 | `[x]` |
| `F-NEWS-05` | **60fps Bangla Scrolling Ticker** | Jank-free GPU-accelerated scrolling headlines, complex Bangla conjunct (`যুক্তবর্ণ`) rendering, logo separator, speed & direction controls | P1 | `[x]` |
| `F-NEWS-06` | **Auto News Feed (RSS / WordPress)** | Fetch & queue latest 10–20 headlines automatically from RSS/Atom/WordPress feeds with source attribution & manual filter | P1 | `[x]` |
| `F-NEWS-07` | **Visual Custom Theme Editor** | Customize colors, typography, sizes, safe margins, drag-and-drop element offsets, and Export/Import themes as JSON | P2 | `[x]` |
| `F-NEWS-08` | **Info Cards, Quote Cards & PiP Inset** | Full/side quote cards, key-highlight bullet lists, and Picture-in-Picture photo/video news inset | P2 | `[x]` |

---

## 2. Live Broadcast Control & Production Workflow (`F-CTRL`)

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-CTRL-01` | **Preview -> On-Air Split Workflow** | Left Preview canvas, right live On-Air monitor; `Ctrl+Enter` to push live + 1-click Undo/Revert to previous On-Air state | P1 | `[x]` |
| `F-CTRL-02` | **In-OBS Custom Dock + Remote Web Control** | Native-feeling OBS Custom Browser Dock inside OBS Studio + LAN/tunnel remote web UI for producers & mobile devices | P1 | `[x]` |
| `F-CTRL-03` | **News Rundown / Script Playlist** | Pre-build show sequence (headlines, lower-thirds, insets, ads, scenes) and step through live with `Next` / `Cue` | P2 | `[x]` |
| `F-CTRL-04` | **Role-Based Multi-Operator Control** | Distinct operator roles (`Admin`, `Producer`, `Graphics`, `Scorer`, `Host`) so multiple people control specific panels safely | P2 | `[x]` |
| `F-CTRL-05` | **Keyboard Hotkeys & Mobile Touch Control Pad** | Global/in-panel hotkeys + responsive Stream-Deck-style mobile/tablet touch pad for 1-tap `BREAKING`, `Ad`, `Replay`, `Lower Third` | P2 | `[x]` |
| `F-CTRL-06` | **Auto-Hide Timers** | Configurable auto-dismiss durations for lower-thirds, breaking alerts, and popups | P1 | `[x]` |
| `F-CTRL-07` | **Offline-First Persistence & Crash Recovery** | Local SQLite state storage + local asset cache so overlays survive internet dropouts and restore exact On-Air state after restarts | P1 | `[x]` |

---

## 3. Ad & Sponsor Management (`F-AD`)

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-AD-01` | **4 Dedicated Ad Slots** | Corner (Logo Bug), Side, Bottom Banner, and Full-Screen Commercial slots supporting PNG, GIF, MP4, WebM | P1 | `[x]` |
| `F-AD-02` | **TV-Style L-Band (L-Shape) Ad Mode** | Smoothly shrinks main video/camera frame into corner while displaying right + bottom L-shaped sponsor graphics | P2 | `[x]` |
| `F-AD-03` | **Auto Ad Rotation & Scheduler** | Automated timer rules (e.g., show for 15s every 5 minutes) with playlist rotation and instant manual override | P2 | `[x]` |
| `F-AD-04` | **Proof-of-Play Sponsor Impression Log** | Automatic air-time tracking (timestamps, play count, exact on-air seconds) with CSV & printable PDF report export | P2 | `[x]` |

---

## 4. Sports Live & Broadcast Engine (`F-SPT`)

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-SPT-01` | **Multi-Sport Scoreboard Engine** | Cricket, Football, Badminton, Volleyball, Kabaddi & Basketball templates (8+ visual designs, 1-click Bangla/English toggle) | P3 | `[x]` |
| `F-SPT-02` | **Remote Scorer via QR / Browser Link** | Zero-install, login-free tokenized browser link/QR for scorer phones/laptops (runs, wickets, overs, goals, cards, timer, Undo) | P3 | `[x]` |
| `F-SPT-03` | **Tournament & Stats Graphics** | Team logos, player photos, Playing XI, Batting/Bowling cards, Match Summary, Man of the Match, Fixtures & auto Points Table | P3 | `[x]` |
| `F-SPT-04` | **Smart Sports Event Stingers & Auto Math** | Auto Run Rate / Required Run Rate, partnership cards, over-by-over timeline, and `4!`, `6!`, `OUT!`, `GOAL!` stinger animations | P3 | `[x]` |
| `F-SPT-05` | **Instant Slow-Motion Replay (OBS Replay Buffer)** | 1-click OBS Replay Buffer capture & `0.25x`/`0.5x` slow-motion playback with custom transition stinger, `REPLAY` badge & auto highlight clip save | P3 | `[x]` |
| `F-SPT-06` | **Multi-Camera Ingest (Up to 8 Cameras)** | Connect mobile phones (WebRTC/SRT) and DSLR/HDMI capture cards with manual audio/video sync delay (ms) & multiview preview grid | P4 | `[x]` |

---

## 5. Podcast, Talk-Show & Guest Live (`F-GST`)

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-GST-01` | **Browser-Link Guest Joining (2 to 8+)** | Podcast (2 people) & Guest Talk-Show (up to 8+ participants) via browser link (Chrome/Safari/Firefox, no app install) | P4 | `[x]` |
| `F-GST-02` | **Dynamic Layout Switcher & Per-Box Lower Thirds** | 1-click layouts (Side-by-Side, 1 Main + Small, PiP, Grid) with per-participant name, designation & location tags | P4 | `[x]` |
| `F-GST-03` | **Active-Speaker Focus & Screen-Share Layout** | Audio-level active-speaker border/focus + dedicated screen-share layout for presenting news pages/documents | P4 | `[x]` |
| `F-GST-04` | **Green Room (Backstage) & Private Producer Chat** | Pre-air A/V check waiting room, producer bring-on-screen toggle, private text chat / IFB cue channel | P4 | `[x]` |
| `F-GST-05` | **ISO Multi-Track Recording** | Record separate local/per-participant audio & video tracks for clean post-production editing | P4 | `[x]` |
| `F-GST-06` | **Broadcast Soundboard (SFX)** | 1-click audio triggers (intro music, breaking news sting, transition SFX, applause) with volume sliders & OBS routing | P2 | `[x]` |

---

## 6. Social Media & Audience Engagement (`F-SOC`)

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-SOC-01` | **Live Comment On-Screen Pinning** | Ingest Facebook Live & YouTube Live comments into control panel; 1-click to display viewer avatar, name & comment on-air | P3 | `[x]` |
| `F-SOC-02` | **Live Comment-Driven Polls & Voting** | Auto-tally viewer votes (`হ্যাঁ`/`না`, `#A`/`#B`) and display animated real-time progress bar overlay | P3 | `[x]` |
| `F-SOC-03` | **Dynamic QR Code Overlay Generator** | Instant on-screen corner QR code with custom caption (website, news article, subscribe, donation link) | P2 | `[x]` |
| `F-SOC-04` | **Unified Live Viewer Dashboard** | Combined live viewer count & stream stats from Facebook + YouTube inside control panel (optional on-screen counter) | P3 | `[x]` |

---

## 7. AI & Smart Newsroom Tools (`F-AI`)

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-AI-01` | **Real-Time Bangla/English Auto Captions** | Live speech-to-text subtitle overlay using pluggable STT providers (local Whisper/Vosk or cloud API) | P5 | `[x]` |
| `F-AI-02` | **1-Click Reels/Shorts Clip Maker** | Press `Bookmark` during live -> FFmpeg automatically cuts last 30–60s into a cropped/formatted `9:16` vertical clip | P5 | `[x]` |
| `F-AI-03` | **Teleprompter Mode** | Dedicated mirrored scrolling script view on a second monitor/tablet with producer-controlled speed, font size & jump cues | P5 | `[x]` |

---

## 8. OBS Integration, Streaming & Multi-Channel (`F-OBS`)

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-OBS-01` | **1-Click Auto OBS Setup (Windows & Linux)** | Auto-configure OBS via OBS WebSocket v5 + OS-native Profile/Scene JSON injector (`লাইভ`, `শুধু ক্যামেরা`, `শুধু লেখা`, `স্পোর্টস`, `টক-শো`) | P1 | `[x]` |
| `F-OBS-02` | **Multi-Destination Streaming & Clean/Dirty Recording** | Stream simultaneously to Facebook, YouTube & custom RTMP (via FFmpeg/RTMP relay or OBS multi-output) + separate clean/overlaid recording | P5 | `[x]` |
| `F-OBS-03` | **Dual Canvas Output (16:9 + 9:16 Simultaneously)** | Simultaneous landscape (`16:9`) and portrait (`9:16`) overlay URLs & scene routing for multi-platform streaming | P2 | `[x]` |
| `F-OBS-04` | **Multi-Channel Brand Profile Switcher** | 1-click switch between multiple channel brands (logo, colors, templates, tickers, ad libraries) inside a single OBS installation | P2 | `[x]` |
| `F-OBS-05` | **Stream Health, Dropped Frames & Audio Alert Monitor** | Live OBS WebSocket telemetry for FPS, CPU, bitrate drop, dropped frames, and mic mute/clipping visual + audio warnings | P2 | `[x]` |

---

## 9. Production Reliability, Performance, Audio, UX, Security & Packaging (`F-PROD`)

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-PROD-01` | **Zero-Flicker Preloader & Local Asset Cache** | Preload fonts/images/videos before transitions; cache all assets locally so overlays never stall or flash white | P1 | `[x]` |
| `F-PROD-02` | **Auto-Reconnect & On-Air State Sync** | WebSocket exponential backoff reconnect + immediate full-state reconciliation without clearing active graphics | P1 | `[x]` |
| `F-PROD-03` | **Emergency Panic / Kill Switch** | Instant hotkey (`ESC` / Panic button) to hide all overlays or cut to a customizable "Technical Difficulties / BRB" slate | P1 | `[x]` |
| `F-PROD-04` | **Watchdog Process & Crash Recovery** | Desktop watchdog monitors server health, auto-restarts on failure, and restores exact On-Air state from SQLite | P6 | `[x]` |
| `F-PROD-05` | **SRT Ingest & Fallback Slate** | SRT media relay support for unstable 4G field streams with automatic "Reconnecting..." fallback slate | P5 | `[x]` |
| `F-PROD-06` | **CPU/GPU Budget Modes & 24h Soak Stability** | Toggle between `60fps GPU Mode` and `30fps Lite Mode` (<8% CPU target); automated memory-leak soak test verification | P6 | `[x]` |
| `F-PROD-07` | **Hardware Encoder Auto-Detection** | Detect NVIDIA `NVENC`, Intel `QSV`, AMD `AMF`, VAAPI (Linux), or `x264` during OBS setup and recommend optimal bitrates | P2 | `[x]` |
| `F-PROD-08` | **1-Click Broadcast Audio Preset** | Auto-apply OBS audio filter chain: Noise Suppression (RNNoise), Compressor, `-1dB` Limiter (`-14/-16 LUFS` target) | P2 | `[x]` |
| `F-PROD-09` | **Auto Audio Ducking & A/V Sync Calibrator** | Automatic background/SFX ducking when host speaks + built-in clap/meter tool for ms A/V sync offset adjustment | P3 | `[x]` |
| `F-PROD-10` | **Mix-Minus (Echo Cancellation) for Guests** | WebRTC AEC + OBS audio routing blueprint so remote guests never hear their own echo | P4 | `[x]` |
| `F-PROD-11` | **Platform Safe-Zone Guides (Preview)** | Toggleable Title-Safe, Action-Safe, Facebook Live, YouTube & Reels/TikTok UI safe-area overlays inside Preview | P1 | `[x]` |
| `F-PROD-12` | **Bundled Offline Bangla Font Pack + Custom Upload** | Offline open-source Bangla fonts (Hind Siliguri, Noto Sans Bengali, Tiro Bangla, Baloo Da 2) + custom `.ttf/.woff2` uploader | P1 | `[x]` |
| `F-PROD-13` | **3-Step Onboarding Setup Wizard** | Guided first-run setup: (1) OBS WebSocket/Profile connect, (2) Camera & Mic selection, (3) Brand logo & test preview | P2 | `[x]` |
| `F-PROD-14` | **Tokenized Expiring Links & Revoke Control** | Signed/tokenized Overlay, Remote Control, Scorer QR & Guest links with expiration & 1-click Revoke/Regenerate | P2 | `[x]` |
| `F-PROD-15` | **Strict XSS / HTML Sanitization** | DOMPurify + Zod schema validation on every ticker, caption, scorer, and live social comment field | P1 | `[x]` |
| `F-PROD-16` | **Audit Trail & Connected Device Manager** | Timestamped audit log of all On-Air actions + view & kick connected remote sessions/devices | P2 | `[x]` |
| `F-PROD-17` | **STUN/TURN & Secure Remote Relay** | Configurable Coturn / LiveKit STUN+TURN for 4G/CGNAT mobile networks + optional secure remote control tunnel | P4 | `[x]` |
| `F-PROD-18` | **Cross-Platform Installers (Windows & Linux)** | Windows `.exe`/`.msi` installer (code-signing ready) + Linux `.deb` & `.AppImage` builds via CI matrix | P6 | `[x]` |
| `F-PROD-19` | **Safe Idle Auto-Updater** | Version check & update prompt that strictly blocks restarts while OBS is streaming or recording | P6 | `[x]` |
| `F-PROD-20` | **1-Click Diagnostic Support Bundle** | Export ZIP of app logs, OBS logs, hardware specs & network diagnostics with automatic redaction of stream keys & tokens | P6 | `[x]` |

---

## 10. Multi-Platform Connect Hub, Live Relay & Unified Engagement (`F-MP`) — v2.0 Expansion

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-MP-01` | **All-Platform Account Connect & Unified Broadcast Creator** | Connect Facebook, YouTube, TikTok, Instagram, Twitch, LinkedIn, Kick, X (Twitter) & Custom RTMP/SRT with encrypted/isolated secrets + 1-form unified Title/Description/Thumbnail/Privacy Go-Live manager | P7 | `[x]` |
| `F-MP-02` | **Active FFmpeg Multi-RTMP Relay Engine (Dual 16:9 + 9:16)** | Real process-managed FFmpeg multi-output relay with per-platform live status (`live`/`reconnecting`/`error`), bitrate/uptime tracking, and simultaneous 16:9 (YouTube/FB) + 9:16 (TikTok/Reels) routing | P7 | `[x]` |
| `F-MP-03` | **Unified Multi-Platform Live Chat & Cross-Post Reply** | Real-time Twitch IRC WebSocket, YouTube Live Chat API, Facebook Live Comments API, plus Kick/TikTok/IG/X webhook ingestion into one unified inbox with 1-click On-Air Pin & Cross-Platform Reply | P7 | `[x]` |
| `F-MP-04` | **Bangla + English Auto-Moderation & Spam Filter** | Configurable Bangla/English profanity blocklist, phishing/URL blocker, duplicate spam throttle, and Quarantine Review queue so abusive comments never reach On-Air | P7 | `[x]` |
| `F-MP-05` | **Live SuperChat, Stars, Bits & Donation Alert Overlay** | Animated On-Air celebration overlay + chime SFX for YouTube SuperChat, Facebook Stars, Twitch Bits & bKash/Nagad/Custom donation webhooks with configurable threshold & auto-hide | P7 | `[x]` |

---

## 11. AI Auto-Director, Offline Whisper Translation, Viral Reels & MoJo Field Kit (`F-AI`, `F-MOJO`) — v2.0 Expansion

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-AI-04` | **AI Auto Camera / Active-Speaker Director** | Real-time voice/speaker activity director with hysteresis & cooldown that automatically switches OBS scenes & Guest Stage spotlight hands-free | P8 | `[x]` |
| `F-AI-05` | **AI Instant News Script, Ticker & SEO Generator** | Turn any Bangla/English news URL or raw bullet points into TV tickers, lower-thirds, anchor teleprompter scripts, and YouTube/Facebook SEO titles & descriptions (offline + pluggable LLM) | P8 | `[x]` |
| `F-AI-06` | **Local Offline Whisper.cpp Bridge + Live Bangla↔English Translation** | Direct local `whisper.cpp` HTTP adapter + dual-line bilingual On-Air subtitle overlay (Bangla original + English translation or vice-versa) | P8 | `[x]` |
| `F-AI-07` | **AI Viral Moment Detector & Burned-In Bangla Captioned 9:16 Reels** | Auto-detects chat velocity / sports spikes and uses FFmpeg bundled Noto Bangla subtitle burn-in (`drawtext`/ASS) to export ready-to-post captioned 9:16 Reels/Shorts | P8 | `[x]` |
| `F-MOJO-01` | **Telegram & WhatsApp Field Reporter Ingest Bot** | Field reporters send breaking text, photos, or clips via Telegram Bot / WhatsApp webhook -> Studio Review Queue -> 1-click Approve to Ticker, Lower-Third, or PiP Inset | P8 | `[x]` |
| `F-MOJO-02` | **1-Click Zero-Config Public HTTPS Tunnel (Cloudflare / Tailscale)** | Built-in `cloudflared` / Tailscale tunnel controller generating instant public HTTPS QR links for remote 4G guests, mobile cameras, and scorers without port-forwarding | P8 | `[x]` |

---

## 12. Data-Driven TV Graphics, 24/7 Playout, Studio Hardware & Cloud Backup (`F-DATA`, `F-TV`, `F-HW`, `F-OPS`) — v2.0 Expansion

| ID | Feature | Details | Phase | Status |
| :--- | :--- | :--- | :---: | :---: |
| `F-DATA-01` | **Live Election, Budget & Market Data Chart Overlay** | Seat-by-seat election tally, party leadboard bars, live currency/gold/market ticker, and animated broadcast bar-chart overlays | P9 | `[x]` |
| `F-DATA-02` | **64-District Auto Weather, Prayer/Iftar Countdown & Currency Feed** | Zero-API-key Open-Meteo weather across all 64 Bangladesh districts + offline astronomical Prayer/Sahri/Iftar countdown badge + live exchange rate ticker | P9 | `[x]` |
| `F-DATA-03` | **Google Sheets & CSV Live Data Sync** | Auto-sync any public Google Sheet CSV URL or local CSV into Election tables, News Tickers, Sports rosters, or Market prices | P9 | `[x]` |
| `F-TV-01` | **Custom Branded Logo Stinger Transition Generator** | FFmpeg alpha-channel `WebM` TV wipe stinger generator using the channel's own logo & brand palette for instant OBS Stinger import | P9 | `[x]` |
| `F-TV-02` | **24/7 Virtual TV Channel Playout Scheduler** | Unattended scheduled loop playlist of recorded bulletins, shows, and ads driving OBS Media Source / FFmpeg for 24/7 broadcasting | P9 | `[x]` |
| `F-HW-01` | **WebMIDI / USB Foot-Pedal & Stream Deck Controller** | Browser WebMIDI mapping (MIDI pads/pedals -> Go Live, Cam 1–8, Mute, Replay, Panic, SFX) + ready-to-import Elgato Stream Deck webhook actions | P9 | `[x]` |
| `F-OPS-01` | **Automated Studio Snapshot Backup & Cloud Sync** | 1-click full Studio Backup `.zip` (SQLite DB + uploads + themes + brands) + 1-click Restore on any Windows/Linux PC + scheduled cloud folder/S3 sync | P9 | `[x]` |
