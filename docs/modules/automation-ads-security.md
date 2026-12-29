# Module Note: Phase 2 — Studio Automation, L-Band Ads, Multi-Brand, Audio & Security

- **Version:** `v0.2.0` (`schemaVersion: 2`, DB Migration `002_phase2_automation_security`)
- **Packages Updated:** `@kawsar/shared`, `@kawsar/obs-bridge`, `@kawsar/server`, `@kawsar/overlay`, `@kawsar/studio-ui`
- **Features Delivered:** `F-NEWS-07`, `F-NEWS-08`, `F-CTRL-03`, `F-CTRL-04`, `F-CTRL-05`, `F-AD-02`, `F-AD-03`, `F-AD-04`, `F-GST-06`, `F-SOC-03`, `F-OBS-03`, `F-OBS-04`, `F-OBS-05`, `F-PROD-07`, `F-PROD-08`, `F-PROD-13`, `F-PROD-14`, `F-PROD-16`

---

## Architecture Highlights

### 1. Visual Custom Theme Editor & Multi-Channel Brand Switcher
- **Theme Overrides (`ThemeOverridesSchema`):** Real-time sliders for `fontScale`, `borderRadiusPx`, `safeMarginPx`, `lowerThirdOffsetX/Y`, `tickerHeightPx`, and `surfaceOpacity`.
- **Theme Export/Import (`GET /api/v1/theme/export`, `POST /api/v1/theme/import`):** Versioned JSON (`schemaVersion: 2`, `appId: "bd.kawsar.easyobs"`, `author: "kawsar"`).
- **Multi-Brand Switcher (`brands` table):** Create, activate, and delete independent channel brands. Switching active brand swaps Preview, On-Air, Undo history, Rundown cues, and Soundboard clips live across all Browser Sources.

### 2. Editorial Info Cards & Dynamic QR Code Overlay
- **Info Cards (`InfoCardSchema`):** Switch between `Quote Card`, `Key Highlights` (up to 6 bullets), and `Side Picture-in-Picture` (image/video upload) on left or right side.
- **Dynamic Corner QR (`QrOverlaySchema`):** Backend generates crisp inline PNG QR data URLs whenever the URL changes and places the card clear of the lower-third and alert ribbon (`bottom: 325px`).

### 3. Rundown Playlist, Hotkeys & Mobile Touch Control Pad
- **Rundown (`RundownService`, `rundown_cues` table):** Pre-build cue playlists (`headline`, `subheadline`, `breaking`, `infoCard`, `adSlot`, `obsScene`), load into Preview or execute **`Next & Go Live`** (`POST /api/v1/rundown/next-live`).
- **Mobile Touch Pad (`/?view=touch`):** Full-screen Stream-Deck-style 1-tap control grid for phones/tablets alongside global hotkeys (`Ctrl+Enter` Go Live, `Alt+Z` Undo, `Alt+B` Breaking, `Alt+L` L-Band, `Alt+H` Panic Hide).

### 4. TV-Style L-Band Ads, Auto Scheduler & Proof-of-Play
- **L-Band Mode (`LBandAdSchema`):** Displays right vertical + bottom horizontal sponsor panels while shifting the top broadcast brand bar clear of the right L-Band panel.
- **Proof-of-Play (`AdProofAndSchedulerService`, `ad_impressions` table):** Automatically tracks exact on-air durations for all 4 slots + L-Band, exporting both RFC-4180 **CSV** (`/api/v1/ads/proof-of-play.csv`) and printable **PDF/HTML** (`/api/v1/ads/proof-of-play.html`), plus automated periodic ad rotation timers.

### 5. Broadcast Soundboard SFX, OBS Audio Preset & HW Encoder Detector
- **Soundboard (`SoundboardService` + `sfxPlayer.ts`):** 4 built-in offline Web Audio synthesized TV stings (`breaking_sting`, `intro_whoosh`, `news_chime`, `applause_soft`) plus custom `.mp3/.wav/.ogg/.webm` uploads triggered via WebSocket `sfx:play` directly inside the live OBS Browser Source (`reroute_audio: true`).
- **1-Click OBS Broadcast Audio Cleanup (`POST /api/v1/obs/audio-preset`):** Applies `kawsar_easyobs_rnnoise` + `kawsar_easyobs_compressor` + `kawsar_easyobs_limiter` (`-1dB`) to any OBS mic input.
- **Cross-Platform HW Encoder Detection (`GET /api/v1/obs/encoders`):** Probes FFmpeg safely (`shell: false`) on Windows (`NVENC`, `QSV`, `AMF`, `x264`) and Linux (`NVENC`, `VAAPI`, `QSV`, `x264`).
- **Stream Health Telemetry:** Monitors live OBS FPS, CPU %, dropped frames, and surfaces visual alerts in the header.

### 6. RBAC Expiring Tokens, Connected Devices & 3-Step Onboarding Wizard
- **Security (`SecurityAndSessionService`, `access_tokens` table):** Creates scoped expiring tokens (`kawsar_tok_*`) for roles (`admin`, `producer`, `graphics`, `scorer`, `host`, `overlay`), enforces role capabilities on HTTP & WebSocket actions, tracks live WS sessions with **1-click Kick**, and immediately disconnects sessions when a token is **Revoked**.
- **3-Step Setup Wizard (`OnboardingWizardModal`):** Guided setup for OBS Profile install, 1-click Audio Cleanup, and channel brand test.
