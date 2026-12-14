#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

UUID="jellyfin-album-wall@ncrmro.com"
DEV_HOME="$ROOT_DIR/.dev-home"
SANDBOX_DATA="$DEV_HOME/share"
SANDBOX_CONFIG="$DEV_HOME/config"
SANDBOX_CACHE="$DEV_HOME/cache"
EXT_DIR="$SANDBOX_DATA/gnome-shell/extensions/$UUID"
CACHE_DIR="$SANDBOX_CACHE/gnome-jellyfin-album-wall"

# Build extension into dist/
node scripts/build.mjs

# Install ONLY into isolated .dev-home/ (never touches ~/.local/share or real dconf)
rm -rf "$EXT_DIR"
mkdir -p "$EXT_DIR" "$SANDBOX_CONFIG" "$CACHE_DIR"
cp -r dist/. "$EXT_DIR/"

# Seed demo covers if no catalog.json exists yet (or if --demo is passed)
if [[ ! -f "$CACHE_DIR/catalog.json" || "${1:-}" == "--demo" ]]; then
  node scripts/seed-demo.mjs "$CACHE_DIR"
fi

echo ""
echo "Launching ISOLATED nested GNOME Shell (--devkit)"
echo "  Sandbox data:   $SANDBOX_DATA"
echo "  Sandbox config: $SANDBOX_CONFIG (real desktop dconf is untouched)"
echo "  Sandbox cache:  $CACHE_DIR"
echo "Close the nested window or press Ctrl+C to exit."
echo ""

export XDG_DATA_HOME="$SANDBOX_DATA"
export XDG_CONFIG_HOME="$SANDBOX_CONFIG"
export XDG_CACHE_HOME="$SANDBOX_CACHE"
export JAW_DEV_HIDE_OVERVIEW=1

dbus-run-session -- bash -c '
  gsettings set org.gnome.shell welcome-dialog-last-shown-version "99.0" 2>/dev/null || true
  gsettings --schemadir "'"$EXT_DIR/schemas"'" set org.gnome.shell.extensions.jellyfin-album-wall enable-desktop-wall true 2>/dev/null || true
  gnome-shell --devkit --wayland &
  SHELL_PID=$!

  for _ in $(seq 1 40); do
    if gnome-extensions info "'"$UUID"'" >/dev/null 2>&1; then
      gnome-extensions enable "'"$UUID"'" || true
      break
    fi
    sleep 0.25
  done

  wait "$SHELL_PID"
'
