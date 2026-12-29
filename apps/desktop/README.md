# easyOBS Desktop Wrapper (`apps/desktop` — Tauri v2)

Cross-platform desktop tray launcher & Watchdog shell for **easyOBS** (`bd.kawsar.easyobs`, author: **Kawsar**) targeting **Windows 10/11 (`.exe` NSIS / `.msi`)** and **Linux (`.deb` / `.AppImage`)**.

## Features
- System tray icon (`Open easyOBS Studio`, `Launch OBS Studio`, `Quit easyOBS`).
- Automatically launches and supervises `apps/server/dist/watchdog.js` with auto-restart on unexpected crash.
- Cross-platform OBS Studio launcher (Windows `obs64.exe` & Linux native `obs` / Flatpak `com.obsproject.Studio`).

## Building Desktop Installers
1. Build web & server bundles first:
   ```bash
   npm ci && npm run build
   ```
2. Install Tauri v2 CLI and build platform bundles:
   ```bash
   cargo install tauri-cli --version "^2"
   cd apps/desktop
   cargo tauri build
   ```
   - **Windows outputs:** `apps/desktop/target/release/bundle/nsis/easyOBS_1.0.0_x64-setup.exe` & `msi/easyOBS_1.0.0_x64_en-US.msi`
   - **Linux outputs:** `apps/desktop/target/release/bundle/deb/easyobs_1.0.0_amd64.deb` & `appimage/easyOBS_1.0.0_amd64.AppImage`

## Fast Zero-Tauri Packaging (Alternative)
You can also build standalone installers directly without GTK/WebView build headers:
- **Linux `.deb` + Portable `.tar.gz`:** `npm run package:linux` (`scripts/package-linux.sh`)
- **Windows `.exe` Installer (Inno Setup) + Portable `.zip`:** `powershell -ExecutionPolicy Bypass -File scripts/package-windows.ps1`
