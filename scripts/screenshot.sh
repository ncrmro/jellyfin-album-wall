#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

OUT_FILE="${1:-$ROOT_DIR/dist-pack/desktop.png}"
OUT_FILE="$(realpath -m "$OUT_FILE")"
mkdir -p "$(dirname "$OUT_FILE")"

UUID="jellyfin-album-wall@ncrmro.com"
SANDBOX="$(mktemp -d "${TMPDIR:-/tmp}/jaw-screenshot.XXXXXX")"
trap 'rm -rf "$SANDBOX"' EXIT

EXT_DIR="$SANDBOX/share/gnome-shell/extensions/$UUID"
HARNESS_DIR="$SANDBOX/share/gnome-shell/extensions/screenshot-harness@local"
CACHE_DIR="$SANDBOX/cache/gnome-jellyfin-album-wall"
mkdir -p "$EXT_DIR" "$HARNESS_DIR" "$SANDBOX/config" "$CACHE_DIR"

node scripts/build.mjs >/dev/null
cp -r dist/. "$EXT_DIR/"

# Reuse local .dev-home demo covers when present; otherwise fetch demo covers.
if [[ -f "$ROOT_DIR/.dev-home/cache/gnome-jellyfin-album-wall/catalog.json" ]]; then
  cp -r "$ROOT_DIR/.dev-home/cache/gnome-jellyfin-album-wall/." "$CACHE_DIR/"
  node -e '
    const fs = require("node:fs");
    const path = require("node:path");
    const cacheDir = process.argv[1];
    const catalogPath = path.join(cacheDir, "catalog.json");
    const items = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
    for (const item of items) {
      if (item.cachedCoverPath) {
        item.cachedCoverPath = path.join(cacheDir, path.basename(item.cachedCoverPath));
      }
    }
    fs.writeFileSync(catalogPath, JSON.stringify(items, null, 2));
  ' "$CACHE_DIR"
else
  node scripts/seed-demo.mjs "$CACHE_DIR"
fi

cat > "$HARNESS_DIR/metadata.json" <<'EOF'
{
  "uuid": "screenshot-harness@local",
  "name": "CI Screenshot Harness",
  "description": "Test-only headless screenshot capture",
  "shell-version": ["49", "50", "51"]
}
EOF

cat > "$HARNESS_DIR/extension.js" <<'EOF'
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export default class ScreenshotHarness extends Extension {
    enable() {
        const out = GLib.getenv('CI_SCREENSHOT_OUT');
        if (!out) return;
        this._id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1800, () => {
            if (Main.overview.visible) Main.overview.hide();
            this._id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 900, () => {
                this._id = 0;
                const file = Gio.File.new_for_path(out);
                const stream = file.replace(null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
                const shooter = new Shell.Screenshot();
                shooter.screenshot(false, stream, (src, res) => {
                    try {
                        src.screenshot_finish(res);
                        stream.close(null);
                    } finally {
                        Meta.exit(Meta.ExitCode.SUCCESS);
                    }
                });
                return GLib.SOURCE_REMOVE;
            });
            return GLib.SOURCE_REMOVE;
        });
    }

    disable() {
        if (this._id) {
            GLib.Source.remove(this._id);
            this._id = 0;
        }
    }
}
EOF

(
  unset DISPLAY WAYLAND_DISPLAY
  export XDG_DATA_HOME="$SANDBOX/share"
  export XDG_CONFIG_HOME="$SANDBOX/config"
  export XDG_CACHE_HOME="$SANDBOX/cache"
  export LIBGL_ALWAYS_SOFTWARE=1
  export CI_SCREENSHOT_OUT="$OUT_FILE"

  timeout 20s dbus-run-session -- bash -c "
    gsettings set org.gnome.shell welcome-dialog-last-shown-version '99.0' 2>/dev/null || true
    gsettings --schemadir '$EXT_DIR/schemas' set org.gnome.shell.extensions.jellyfin-album-wall enable-desktop-wall true 2>/dev/null || true
    gsettings set org.gnome.shell disable-user-extensions false
    gsettings set org.gnome.shell enabled-extensions \"['$UUID', 'screenshot-harness@local']\"
    gnome-shell --headless --no-x11 --virtual-monitor 1920x1080
  " >/dev/null 2>&1 || true
)

if [[ ! -s "$OUT_FILE" ]]; then
  echo "Failed to capture screenshot at $OUT_FILE" >&2
  exit 1
fi

echo "Captured release evidence screenshot: $OUT_FILE"
