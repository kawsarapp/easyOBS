# Module Note: Real Multi-Platform Connect Hub, Active Dual-Canvas Relay, Unified Chat & Donation Alerts (`v1.1.0`)

**Package/App Scope:** `@kawsar/shared` (`schemas/multiplatform.ts`), `@kawsar/media-worker` (`MultiRtmpRelayController` Dual-Canvas), `@kawsar/server` (`MultiPlatformService`, Migration `006_phase7_multiplatform`), `@kawsar/overlay` (`.kawsar-donation-alert`), `@kawsar/studio-ui` (`MultiPlatformTab.tsx`)
**Owner / Namespace:** `kawsar` (`bd.kawsar.easyobs`, `kawsar_easyobs_mp_*`, `kawsar_easyobs_chat_*`, `kawsar_easyobs_alert_*`)
**Implemented In:** Phase 7 (`v1.1.0`, `schemaVersion: 6`)
**Cross-Platform Parity:** Windows 10/11 & Linux (`spawn("ffmpeg", args, { shell: false })`, native Node 24 WebSocket/fetch connectors)

---

## 1. Architecture & Components

### A. All 9 Platforms Account Connect & Secret Isolation (`F-MP-01`)
- Built-in catalog (`STREAM_PLATFORM_CATALOG`) pre-configures default RTMP/RTMPS servers and optimal default canvases (`16:9` vs `9:16`) for:
  - **Facebook Live (`16:9`)**, **YouTube Live (`16:9`)**, **TikTok Live (`9:16`)**, **Instagram Live (`9:16`)**, **Twitch (`16:9`)**, **LinkedIn Live (`16:9`)**, **Kick (`16:9`)**, **X / Twitter (`16:9`)**, and **Custom RTMP/SRT**.
- Raw `stream_key` and `api_token` values are persisted strictly in SQLite `platform_secrets` and never returned over HTTP or WebSocket (`streamKeyMasked` shows `abc••••••xyz`).

### B. Dual-Canvas Active FFmpeg Multi-RTMP Relay (`F-MP-02`)
- Upgraded `MultiRtmpRelayController` in `@kawsar/media-worker` to supervise independent **`16x9` (landscape)** and **`9x16` (portrait)** FFmpeg `tee` muxer processes simultaneously (`[f=flv:onfail=ignore]`).
- Automatically parses FFmpeg stderr telemetry (`bitrateKbps`, `fps`), retries up to 5 times with 3s cooldown on unexpected stream drop, and supports automatic `16:9 -> 1080×1920` vertical crop transcoding when no separate `9:16` OBS ingest URL is supplied.

### C. Unified Live Chat Connectors & Cross-Post Reply (`F-MP-03`)
- **Twitch IRC WebSocket (`wss://irc-ws.chat.twitch.tv:443`):** Real-time anonymous `justinfan` read-only chat listener built on native Node 24 `WebSocket` (zero external dependencies).
- **YouTube Live Chat API Poller:** Polls `youtube/v3/liveChat/messages` with automatic `superChatDetails` detection -> auto-triggers On-Air SuperChat alert!
- **Facebook Live Video Comments Poller:** Polls `graph.facebook.com/v21.0/{liveVideoId}/comments`.
- **Universal Ingest & Bridge:** Unified webhook/API (`POST /api/v1/multiplatform/chat/ingest`) for TikTok, Instagram, Kick, LinkedIn, X, plus 1-click **Pin On-Air** (`POST /api/v1/multiplatform/chat/:id/pin-on-air`) and **Cross-Post Reply** (`POST /api/v1/multiplatform/chat/reply`).

### D. Bangla + English Auto-Moderation & Quarantine (`F-MP-04`)
- Filters incoming chat across ALL platforms before anything reaches the clean inbox or On-Air overlay:
  - Configurable Bangla + English blocked words list (`জুয়া`, `বাজি`, `ফেক লিংক`, `scam`, `phishing`, etc.).
  - Automatic phishing/spam URL blocker (`https://`, `www.`, `.xyz`, `.ru`, etc.).
  - 15-second duplicate spam throttle per author and permanent author banlist.
  - Flagged messages go into `quarantineQueue` with 1-click `Approve`, `Reject`, or `Ban Author`.

### E. Live SuperChat / Stars / Bits / bKash & Nagad Donation Alert Overlay (`F-MP-05`)
- Animated top-center On-Air celebration banner (`.kawsar-donation-alert`) with platform-branded gradients (`youtube_superchat`, `facebook_stars`, `twitch_bits`, `bkash_donation`, `nagad_donation`, `custom_donation`), auto-played broadcast chime SFX (`applause_soft`), threshold filter, and automatic expiration timer.

---

## 2. Database Migration (`schemaVersion: 6`)
- Migration `006_phase7_multiplatform` creates `multiplatform_state` and `platform_secrets` tables, automatically saving `kawsar_easyobs.db.bak-v5` before migrating any v5 DB.
