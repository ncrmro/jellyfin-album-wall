# GNOME Jellyfin Album Wall (Experiment)

![Jellyfin Album Wall on GNOME Shell](docs/screenshots/desktop.jpg)

A TypeScript/GJS GNOME Shell extension (`49`–`51`) that renders a rotating, clickable Jellyfin album cover wall as an **idle screensaver** and on the **lock screen** (`unlock-dialog` session mode) — keeping your normal desktop wallpaper untouched by default, with an optional **desktop wall** mode — using [Gelly](https://github.com/Fingel/gelly) to start album playback and **MPRIS** to synchronize playback state and transport controls.

### Native GNOME Settings Integration

Out of the box, the extension hooks into native GNOME settings instead of duplicating them:

- **Screen Blank delay (`org.gnome.desktop.session idle-delay`):** When **Screensaver Idle Delay** is set to `0` (the default), the idle screensaver automatically follows GNOME's *Power → Screen Blank* timer.
- **Idle activation (`org.gnome.desktop.screensaver idle-activation-enabled`):** Respects GNOME's screensaver idle-activation toggle when following GNOME's timer.
- **Reduce Motion / Animations (`org.gnome.desktop.interface enable-animations`):** Automatically disables tile flip animations when GNOME animations are turned off.

## Architecture

```mermaid
flowchart TD
    J["Jellyfin API (/Users/{id}/Items)"] -->|"Album catalog + cover art cache"| E["GNOME Shell Extension (TypeScript/GJS)"]
    E --> D["Desktop Album Wall (_backgroundGroup)"]
    E --> L["Lock-Screen Album Wall (unlock-dialog)"]
    D -->|"Click cover → --play-album=ID"| G["Running Gelly Player"]
    L -->|"Click cover → --play-album=ID"| G
    G -->|"MPRIS D-Bus (status, metadata, PlayPause/Next/Prev)"| E
```

### Key components

- **`src/core/`** — Pure, GI-free TypeScript modules (unit tested with Vitest):
  - `jellyfinProtocol.ts`: Jellyfin `MediaBrowser` auth headers, `MusicAlbum` query builder, image URL builder, and cache filename sanitizer.
  - `gellyCommand.ts`: Safe argv builder for native `gelly --play-album=<id>`, Flatpak `flatpak run io.m51.Gelly --play-album=<id>`, or custom command templates.
  - `mprisParser.ts`: MPRIS bus prioritization (prefers Gelly), metadata normalization, and playing-album catalog matching.
  - `wallLayout.ts`: Centered square-tile grid geometry and tile rotation selector (pauses hovered tiles, preserves the currently playing album tile, prefers off-screen albums).
  - `idlePolicy.ts`: Pure idle timeout and reduced-motion resolver combining extension preferences with native GNOME settings.
- **`src/services/`** — GJS runtime integrations:
  - `jellyfinClient.ts`: `Soup 3.0` HTTP client + local disk cache under `~/.cache/gnome-jellyfin-album-wall/` (including `catalog.json` so lock-screen startup is instant).
  - `gellyLauncher.ts`: Non-blocking `Gio.Subprocess` invocation of Gelly (`playAlbumWithGelly`).
  - `mprisController.ts`: `Gio.DBus` session watcher for `org.mpris.MediaPlayer2.*` with `PlayPause`, `Next`, and `Previous` controls.
  - `gnomeSettings.ts`: Reactive listener for native `org.gnome.desktop.session`, `org.gnome.desktop.screensaver`, and `org.gnome.desktop.interface` keys.
- **`src/ui/`** — St/Clutter actors:
  - `albumTile.ts`: Interactive cover tile with jittered 3D flip transitions, hover play overlay (hovered tiles are skipped by rotation), and active playing border/badge.
  - `albumWall.ts`: Per-monitor rotating album grid plus an optional MPRIS transport bar on screensaver and lock-screen surfaces.
  - `surfaceController.ts`: Mounts optional desktop walls onto `Main.layoutManager._backgroundGroup`, idle screensaver walls onto `Main.layoutManager.uiGroup` (triggered via `Meta.IdleMonitor` and dismissed on keypress), and lock-screen walls into `Main.screenShield._lockDialogGroup` behind the authentication prompt.
- **`src/prefs.ts`** — GTK4 / libadwaita preferences window backed by `schemas/org.gnome.shell.extensions.jellyfin-album-wall.gschema.xml`.

## Prerequisites

1. **GNOME Shell 49+** (verified against `@girs/gnome-shell@51.0.1` on GNOME Shell 51.0).
2. **Gelly** installed (native binary or Flatpak `io.m51.Gelly`) and **kept running & signed into Jellyfin** so `--play-album=<id>` starts playback without raising the window.
3. A **Jellyfin** server URL, user UUID, and API key.

## Build, Test, and Install

```bash
pnpm install
pnpm check
pnpm typecheck
pnpm test
pnpm build
pnpm pack:ext
```

For fast local iteration **without touching your real desktop or logging out**, run the isolated nested GNOME Shell devkit:

```bash
pnpm dev
```

`pnpm dev` builds into `.dev-home/` (isolated `XDG_DATA_HOME`, `XDG_CONFIG_HOME`, and `XDG_CACHE_HOME`), seeds 48 demo album covers so the grid renders immediately, and leaves your real `~/.local/share/gnome-shell/extensions` and dconf untouched.

To install into your real GNOME Shell user session once ready:

```bash
pnpm install:local
```

Then restart your GNOME session (log out/in on Wayland), enable the extension, and open preferences:

```bash
gnome-extensions enable jellyfin-album-wall@ncrmro.com
gnome-extensions prefs jellyfin-album-wall@ncrmro.com
```

## License

Licensed under the [GNU General Public License v3.0 or later](LICENSE) (`GPL-3.0-or-later`), compatible with GNOME Shell's `GPL-2.0-or-later` license.

## Notes & Limitations

- Lock-screen support applies to a **logged-in session while locked** (`unlock-dialog`), not the initial GDM login screen before login.
- Desktop tile clickability depends on no desktop-icon extension intercepting pointer events above `_backgroundGroup`.
- Server credentials and layout settings are configured while unlocked via `gnome-extensions prefs`.
