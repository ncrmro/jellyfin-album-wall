#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

UUID="jellyfin-album-wall@ncrmro.dev"

bash scripts/install-local.sh

echo ""
echo "Launching nested GNOME Shell (--devkit) with $UUID enabled..."
echo "Close the nested window or press Ctrl+C to exit."
echo ""

dbus-run-session -- bash -c '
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
