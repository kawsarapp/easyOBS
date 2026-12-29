#!/usr/bin/env bash
set -euo pipefail

# easyOBS v2.0.0 — Linux 1-Click Auto-Dependency Setup & Launcher (by Kawsar)
# Supports Ubuntu/Debian (apt), Fedora (dnf), and Arch (pacman).

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPS_ONLY=0
if [[ "${1:-}" == "--deps-only" ]]; then
  DEPS_ONLY=1
fi

echo "====================================================="
echo "  easyOBS v2.0.0 — Linux Auto-Setup (by Kawsar)"
echo "====================================================="

MISSING_PKGS=()
command -v git >/dev/null 2>&1 || MISSING_PKGS+=("git")
command -v ffmpeg >/dev/null 2>&1 || MISSING_PKGS+=("ffmpeg")
command -v node >/dev/null 2>&1 || MISSING_PKGS+=("nodejs")
if ! command -v obs >/dev/null 2>&1 && ! flatpak info com.obsproject.Studio >/dev/null 2>&1; then
  MISSING_PKGS+=("obs-studio")
fi

if [[ ${#MISSING_PKGS[@]} -gt 0 ]]; then
  echo "[easyOBS] Missing system dependencies: ${MISSING_PKGS[*]}"
  if command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update && sudo apt-get install -y "${MISSING_PKGS[@]}"
  elif command -v dnf >/dev/null 2>&1; then
    sudo dnf install -y "${MISSING_PKGS[@]}"
  elif command -v pacman >/dev/null 2>&1; then
    sudo pacman -S --noconfirm "${MISSING_PKGS[@]}"
  else
    echo "[WARN] Unsupported package manager. Please install manually: ${MISSING_PKGS[*]}"
  fi
else
  echo "  [OK] Core dependencies (git, node, ffmpeg, obs) are already installed."
fi

# Install cloudflared into ~/.local/bin if missing (zero sudo!)
if ! command -v cloudflared >/dev/null 2>&1 && [[ ! -x "${HOME}/.local/bin/cloudflared" ]]; then
  echo "  [INSTALLING] cloudflared -> ~/.local/bin/cloudflared ..."
  mkdir -p "${HOME}/.local/bin"
  ARCH_SLUG="amd64"
  [[ "$(uname -m)" == "aarch64" ]] && ARCH_SLUG="arm64"
  curl -fsSL "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH_SLUG}" \
    -o "${HOME}/.local/bin/cloudflared" && chmod +x "${HOME}/.local/bin/cloudflared" || true
else
  echo "  [OK] cloudflared is already installed."
fi

if [[ "${DEPS_ONLY}" == "1" ]]; then
  echo "[easyOBS] Dependency check complete!"
  exit 0
fi

cd "${ROOT_DIR}"
npm install
npm run build
echo "[easyOBS] Starting Watchdog supervisor on http://127.0.0.1:4780/ ..."
exec npm run start:watchdog
