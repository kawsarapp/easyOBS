# Module Note: Core Foundation & Cross-Platform Layer (`@kawsar/shared`)

- **Package:** `@kawsar/shared` (`packages/shared`)
- **App Identity:** `easyOBS` (`bd.kawsar.easyobs`), author/namespace: `kawsar`, prefix: `kawsar_easyobs_`
- **Schema Version:** `1`
- **Target Platforms:** Windows 10/11 (`win32`) & Linux (`linux` — native, Flatpak, Snap)

---

## Responsibilities
1. **Identity & Catalog Constants (`src/constants.ts`):**
   - Centralized `EASYOBS_META`, `OBS_SCENE_IDS`, `OBS_SOURCE_IDS`, `BROADCAST_DESIGN_CATALOG` (8 TV designs), and `BUNDLED_FONT_FAMILIES`.
2. **Strict Sanitization & Redaction (`src/security/sanitize.ts`):**
   - `sanitizeText` / `sanitizeMultilineText`: strips HTML/script tags and control characters while strictly preserving Bengali Unicode (`\u0980-\u09FF`), ZWJ (`\u200D`), and ZWNJ (`\u200C`) required for Bangla conjuncts (`যুক্তবর্ণ`, e.g., `র‍্যাব`).
   - `sanitizeUrl`: allows only `http:`, `https:`, `/uploads/*`, and `/assets/*` (blocks `javascript:`, `data:`, `vbscript:`, and path traversal `..`).
   - `sanitizeFilename`: removes cross-platform unsafe Windows/Linux characters (`<>:"/\|?*`).
   - `redactSecrets`: strips RTMP stream keys, OBS WebSocket passwords, and `x-kawsar-easyobs-token` values for safe diagnostics.
3. **Windows & Linux OS Adapter (`src/platform/osAdapter.ts`):**
   - `getEasyObsDataDir`: `%LOCALAPPDATA%\kawsar-easyobs` (Windows) vs `$XDG_DATA_HOME/kawsar-easyobs` / `~/.local/share/kawsar-easyobs` (Linux).
   - `getObsConfigCandidates`: detects Windows `%APPDATA%\obs-studio\basic`, Linux native `~/.config/obs-studio/basic`, Flatpak `~/.var/app/com.obsproject.Studio/config/obs-studio/basic`, and Snap OBS paths.
   - `getRecommendedEncoders`: OS-specific hardware encoder priority (`NVENC`, `QSV`, `AMF`, `x264` on Windows; `NVENC`, `VAAPI`, `QSV`, `x264` on Linux).
4. **Versioned Schemas & WS Protocol (`src/schemas/`):**
   - `NewsroomPayloadSchema`, `BroadcastStateSchema`, `ObsConnectionConfigSchema`, `ObsTelemetrySchema`, `WsClientMessageSchema`, `WsServerMessageSchema`.

## Bundled Offline Fonts (`assets/fonts/`)
- `NotoSansBengali` (Regular, Medium, SemiBold, Bold, ExtraBold)
- `NotoSerifBengali` (Regular, Bold)
- `NotoSans` (Regular, SemiBold, Bold)
- Licensed under SIL Open Font License 1.1 (`assets/fonts/OFL-NOTICE.txt`).

## How to Extend in Future Phases
- Add new domain schemas under `packages/shared/src/schemas/<domain>.ts` (e.g., `sports.ts`, `rundown.ts`, `webrtc.ts`) and re-export from `src/index.ts`.
- Whenever modifying persisted fields, bump `EASYOBS_META.schemaVersion`, add a SQLite migration in `apps/server/src/db/database.ts`, and log it in `docs/UPGRADE_NOTES.md`.
