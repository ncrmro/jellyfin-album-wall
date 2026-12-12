#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

UUID="jellyfin-album-wall@ncrmro.dev"
EXT_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$UUID"

node scripts/build.mjs

rm -rf "$EXT_DIR"
mkdir -p "$EXT_DIR"
cp -r dist/. "$EXT_DIR/"

echo ""
echo "Installed $UUID into: $EXT_DIR"
echo "If GNOME Shell has not discovered the new extension yet, log out and back in (Wayland), then run:"
echo "  gnome-extensions enable $UUID"
echo "  gnome-extensions prefs $UUID"
