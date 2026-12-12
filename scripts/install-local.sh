#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

bash scripts/pack.sh
ZIP_FILE="$ROOT_DIR/dist-pack/jellyfin-album-wall@ncrmro.dev.shell-extension.zip"

gnome-extensions install --force "$ZIP_FILE"
echo ""
echo "Installed jellyfin-album-wall@ncrmro.dev."
echo "Restart your GNOME session (or log out/in on Wayland), then run:"
echo "  gnome-extensions enable jellyfin-album-wall@ncrmro.dev"
echo "  gnome-extensions prefs jellyfin-album-wall@ncrmro.dev"
