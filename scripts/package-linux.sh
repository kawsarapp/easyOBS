#!/usr/bin/env bash
set -euo pipefail

# easyOBS v1.0.0 — Linux .deb & Portable .tar.gz Packager (by Kawsar)
# Works on Ubuntu / Debian / Mint / Pop!_OS / Kali (x64)

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="2.0.0"
PKG_NAME="easyobs"
ARCH="amd64"
OUT_DIR="${ROOT_DIR}/dist-packages"
STAGE_DIR="${OUT_DIR}/deb-root"
OPT_DIR="${STAGE_DIR}/opt/kawsar-easyobs"

echo "[easyOBS Linux Packager] Cleaning output directory..."
rm -rf "${STAGE_DIR}"
mkdir -p "${OUT_DIR}" "${OPT_DIR}" \
  "${STAGE_DIR}/DEBIAN" \
  "${STAGE_DIR}/usr/bin" \
  "${STAGE_DIR}/usr/share/applications" \
  "${STAGE_DIR}/usr/lib/systemd/user"

echo "[easyOBS Linux Packager] Copying compiled production artifacts..."
cp "${ROOT_DIR}/package.json" "${OPT_DIR}/"
cp -r "${ROOT_DIR}/assets" "${OPT_DIR}/assets"

for pkg in shared obs-bridge media-worker; do
  mkdir -p "${OPT_DIR}/packages/${pkg}"
  cp "${ROOT_DIR}/packages/${pkg}/package.json" "${OPT_DIR}/packages/${pkg}/"
  cp -r "${ROOT_DIR}/packages/${pkg}/dist" "${OPT_DIR}/packages/${pkg}/dist"
done

for app in server overlay studio-ui; do
  mkdir -p "${OPT_DIR}/apps/${app}"
  cp "${ROOT_DIR}/apps/${app}/package.json" "${OPT_DIR}/apps/${app}/"
  cp -r "${ROOT_DIR}/apps/${app}/dist" "${OPT_DIR}/apps/${app}/dist"
done

# Copy runtime node_modules (excluding dev-only heavy toolchains when possible)
cp -a "${ROOT_DIR}/node_modules" "${OPT_DIR}/node_modules"

# Create /usr/bin/easyobs Watchdog launcher
cat <<'EOF' > "${STAGE_DIR}/usr/bin/easyobs"
#!/usr/bin/env bash
set -euo pipefail
cd /opt/kawsar-easyobs
export EASYOBS_PORT="${EASYOBS_PORT:-4780}"
echo "Starting easyOBS v1.0.0 (bd.kawsar.easyobs) with Watchdog supervisor..."
exec node /opt/kawsar-easyobs/apps/server/dist/watchdog.js "$@"
EOF
chmod 0755 "${STAGE_DIR}/usr/bin/easyobs"

# Create XDG .desktop launcher
cat <<'EOF' > "${STAGE_DIR}/usr/share/applications/bd.kawsar.easyobs.desktop"
[Desktop Entry]
Name=easyOBS Studio
Comment=Cross-Platform OBS Broadcast Studio Suite by Kawsar
Exec=/usr/bin/easyobs
Terminal=true
Type=Application
Categories=AudioVideo;Video;
Keywords=OBS;Broadcast;News;Sports;Streaming;Kawsar;
EOF

# Create systemd user service for automatic background Watchdog
cat <<'EOF' > "${STAGE_DIR}/usr/lib/systemd/user/kawsar-easyobs.service"
[Unit]
Description=easyOBS Broadcast Studio Engine (by Kawsar)
After=network-online.target

[Service]
Type=simple
ExecStart=/usr/bin/easyobs
Restart=always
RestartSec=2

[Install]
WantedBy=default.target
EOF

# Debian control metadata
INSTALLED_KB="$(du -sk "${OPT_DIR}" | awk '{print $1}')"
cat <<EOF > "${STAGE_DIR}/DEBIAN/control"
Package: ${PKG_NAME}
Version: ${VERSION}
Section: video
Priority: optional
Architecture: ${ARCH}
Installed-Size: ${INSTALLED_KB}
Maintainer: Kawsar <kawsar@easyobs.local>
Depends: nodejs (>= 22.13.0) | node, ffmpeg
Recommends: obs-studio
Description: easyOBS — Production OBS Broadcast Studio Suite (by Kawsar)
 Cross-platform Bangla & English OBS newsroom graphics, 60fps ticker,
 L-Band ads with Proof-of-Play, multi-sport scoreboard & instant replay,
 WebRTC multi-guest/8-camera studio, AI subtitles, 9:16 Reels clip maker,
 mirrored teleprompter, and Watchdog crash recovery.
EOF

DEB_FILE="${OUT_DIR}/${PKG_NAME}_${VERSION}_${ARCH}.deb"
chmod 0755 "${STAGE_DIR}" "${STAGE_DIR}/DEBIAN" "${STAGE_DIR}/usr" "${STAGE_DIR}/usr/bin"
chmod 0644 "${STAGE_DIR}/DEBIAN/control"
echo "[easyOBS Linux Packager] Building ${DEB_FILE}..."
dpkg-deb --build --root-owner-group "${STAGE_DIR}" "${DEB_FILE}"

# Also build portable .tar.gz archive for Arch / Fedora / non-Debian distros
TAR_FILE="${OUT_DIR}/${PKG_NAME}-${VERSION}-linux-x64-portable.tar.gz"
echo "[easyOBS Linux Packager] Building portable archive ${TAR_FILE}..."
tar -czf "${TAR_FILE}" -C "${STAGE_DIR}/opt" kawsar-easyobs

rm -rf "${STAGE_DIR}"
echo "[easyOBS Linux Packager] Done!"
ls -lh "${DEB_FILE}" "${TAR_FILE}"
