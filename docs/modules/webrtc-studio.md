# Module Note: Phase 4 — WebRTC Multi-Guest Talk-Show, Podcast, Green Room & 8-Camera Studio

- **Version:** `v0.4.0` (`schemaVersion: 4`, DB Migration `004_phase4_webrtc_studio`)
- **Packages Updated:** `@kawsar/shared`, `@kawsar/server`, `@kawsar/overlay`, `@kawsar/studio-ui`
- **Features Delivered:** `F-GST-01`, `F-GST-02`, `F-GST-03`, `F-GST-04`, `F-GST-05`, `F-SPT-06`, `F-PROD-10`, `F-PROD-17`

---

## Architecture Highlights

### 1. Built-In WebRTC Signaling Hub & STUN/TURN Manager
- `/ws` routes peer-to-peer SDP `offer`, `answer`, `ice`, and `request_offer` signals between registered peers (`webrtc:register_peer`, `webrtc:signal`).
- Configurable ICE servers (`stun:` + custom `turn:` Coturn credentials for Bangladeshi 4G/CGNAT networks + optional LiveKit SFU URL) stored in `studio_rooms` and distributed automatically to every guest, mobile camera, and OBS stage receiver.

### 2. Podcast (2) & Multi-Guest Live (8+) Studio (`GuestStageOverlay` + `GuestAndCamTab`)
- **Zero-App Browser Joining (`/?view=guest&room=...&token=...`):** Scoped `guest` role token (`kawsar_tok_*`) issued via `GET /api/v1/studio/invite-qr`. Strict RBAC prevents guests from modifying room layouts (`403`) or pushing news On-Air.
- **Green Room & Backstage Producer Chat / IFB:** Guests enter `green_room` first, receive private producer messages (DM or broadcast to all guests, never rendered on-air), and are promoted via **পর্দায় আনুন (`on_stage`)** / **ব্যাকস্টেজ (`green_room`)**.
- **6 Dynamic Broadcast Layouts:** `side_by_side`, `main_plus_side`, `pip`, `grid` (auto up to 8 boxes), `solo`, and `screen_focus` — each box with animated name/designation/location lower-thirds and golden active-speaker glow border.
- **Mix-Minus & Echo Cancellation:** Browser capture enforces `echoCancellation: true`, `noiseSuppression: true`, `autoGainControl: true` with local self-mute so guests never hear their own echo.

### 3. ISO Multi-Track Recording (`iso_recordings` table)
- Guests/hosts record separate local WebM tracks via `MediaRecorder` and upload directly to `POST /api/v1/studio/iso-upload` -> `uploads/iso/`, downloadable from the Studio UI for clean post-production editing.

### 4. Multi-Camera Ingest & Switcher (Up to 8 Mobile/HDMI Cameras)
- Dedicated mobile camera publisher (`/?view=cam&slot=1..8&token=...`) with front/rear camera switching and live red **`ON PROGRAM`** tally border.
- Studio UI provides an 8-slot Multiview Program Switcher (`CAM 1`..`CAM 8`) with per-camera millisecond A/V sync delay (`syncDelayMs`) and dedicated OBS Browser Source `/overlay/?view=multicam&aspect=16x9&mode=live`.

---

## Self-Hosting Coturn (TURN Server) for Remote 4G Guests (Optional)
For guests joining from outside local Wi-Fi across mobile CGNAT networks, run `coturn` on any Linux VPS (`sudo apt install coturn`) and paste `turn:<vps-ip>:3478` + credentials inside **গেস্ট, পডকাস্ট ও ৮-ক্যাম -> STUN/TURN কনফিগ**.
