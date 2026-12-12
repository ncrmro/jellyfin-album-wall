#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v glib-compile-schemas >/dev/null 2>&1; then
  GLIB_DEV_BIN="$(ls -d /nix/store/*glib*-dev/bin 2>/dev/null | sort -r | head -n 1 || true)"
  if [[ -n "$GLIB_DEV_BIN" ]]; then
    export PATH="$GLIB_DEV_BIN:$PATH"
  fi
fi

node scripts/build.mjs
mkdir -p dist-pack

gnome-extensions pack dist \
  --force \
  --out-dir=dist-pack \
  --extra-source=core \
  --extra-source=services \
  --extra-source=ui \
  --schema=schemas/org.gnome.shell.extensions.jellyfin-album-wall.gschema.xml

echo "Packed extension bundle into: $ROOT_DIR/dist-pack/"
ls -la dist-pack/
