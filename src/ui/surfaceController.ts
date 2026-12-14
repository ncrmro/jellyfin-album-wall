// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import type {AlbumItem, ExtensionConfig, PlaybackState, WallSurfaceMode} from '../core/types.js';
import {AlbumWall, type AlbumWallCallbacks, type AlbumWallInstance} from './albumWall.js';

/** Mounts album walls for desktop, idle screensaver, or lock screen and fans out state. */
export class SurfaceController {
    private _config: ExtensionConfig;
    private readonly _callbacks: AlbumWallCallbacks;
    private _catalog: AlbumItem[] = [];
    private _playback: [PlaybackState, string | null] | null = null;
    private _sessionLocked = false;
    private _screensaverActive = false;
    private _idleDelayMs: number | null = null;
    private _idleWatchId = 0;
    private _dismissSignalId = 0;
    private _walls: AlbumWallInstance[] = [];
    private _monitorsChangedId: number;

    constructor(
        config: ExtensionConfig,
        idleDelayMs: number | null,
        callbacks: AlbumWallCallbacks,
    ) {
        this._config = config;
        this._idleDelayMs = idleDelayMs;
        this._callbacks = callbacks;
        this._monitorsChangedId = (
            Main.layoutManager as unknown as {
                connect(signal: 'monitors-changed', cb: () => void): number;
            }
        ).connect('monitors-changed', () => this._remount());
    }

    syncSessionMode(locked: boolean): void {
        this._sessionLocked = locked;
        if (locked) {
            this._exitScreensaver();
        }
        this._syncIdleWatch();
        this._remount();
    }

    updateConfig(config: ExtensionConfig, idleDelayMs: number | null): void {
        this._config = config;
        this._idleDelayMs = idleDelayMs;
        if (idleDelayMs === null) {
            this._exitScreensaver();
        }
        this._syncIdleWatch();
        this._remount();
    }

    setCatalog(albums: AlbumItem[]): void {
        this._catalog = albums;
        for (const wall of this._walls) {
            wall.setCatalog(albums);
        }
    }

    setPlayingState(playback: PlaybackState, playingAlbumId: string | null): void {
        this._playback = [playback, playingAlbumId];
        for (const wall of this._walls) {
            wall.setPlayingState(playback, playingAlbumId);
        }
    }

    destroy(): void {
        this._clearIdleWatch();
        this._exitScreensaver();
        if (this._monitorsChangedId) {
            Main.layoutManager.disconnect(this._monitorsChangedId);
            this._monitorsChangedId = 0;
        }
        this._clearWalls();
    }

    private _activeMode(): WallSurfaceMode {
        if (this._sessionLocked) {
            return 'unlock-dialog';
        }
        return this._screensaverActive ? 'screensaver' : 'desktop';
    }

    private _shouldMount(mode: WallSurfaceMode): boolean {
        if (mode === 'unlock-dialog') {
            return this._config.enableLockScreenWall;
        }
        if (mode === 'screensaver') {
            return this._config.enableIdleScreensaver;
        }
        return this._config.enableDesktopWall;
    }

    private _containerFor(mode: WallSurfaceMode): Clutter.Actor | null | undefined {
        if (mode === 'unlock-dialog') {
            return Main.screenShield?._lockDialogGroup ?? Main.layoutManager.screenShieldGroup;
        }
        if (mode === 'screensaver') {
            return Main.layoutManager.uiGroup;
        }
        return Main.layoutManager._backgroundGroup;
    }

    private _remount(): void {
        this._clearWalls();
        const mode = this._activeMode();
        if (!this._shouldMount(mode)) {
            return;
        }
        const container = this._containerFor(mode);
        if (!container) {
            console.warn(`[jellyfin-album-wall] ${mode} wall container unavailable`);
            return;
        }

        for (const monitor of Main.layoutManager.monitors) {
            const wall = new AlbumWall(
                mode,
                monitor.width,
                monitor.height,
                this._config,
                this._callbacks,
            );
            wall.set_position(monitor.x, monitor.y);
            if (mode === 'unlock-dialog') {
                // Index 0 keeps GNOME's unlock dialog auth controls above the wall.
                container.insert_child_at_index(wall, 0);
            } else {
                container.add_child(wall);
            }
            this._walls.push(wall);
        }

        // An empty catalog would show the "configure" pill while the first fetch is pending.
        if (this._catalog.length > 0) {
            this.setCatalog(this._catalog);
        }
        if (this._playback) {
            this.setPlayingState(...this._playback);
        }
    }

    private _syncIdleWatch(): void {
        this._clearIdleWatch();
        if (this._sessionLocked || this._idleDelayMs === null || this._screensaverActive) {
            return;
        }
        const monitor = global.backend.get_core_idle_monitor();
        this._idleWatchId = monitor.add_idle_watch(this._idleDelayMs, () => {
            this._enterScreensaver();
        });
    }

    private _clearIdleWatch(): void {
        if (this._idleWatchId) {
            global.backend.get_core_idle_monitor().remove_watch(this._idleWatchId);
            this._idleWatchId = 0;
        }
    }

    private _enterScreensaver(): void {
        if (this._sessionLocked || this._screensaverActive || !this._config.enableIdleScreensaver) {
            return;
        }
        this._screensaverActive = true;
        this._clearIdleWatch();
        this._remount();
        // Only active while unlocked in screensaver mode; disconnected before unlock-dialog.
        this._dismissSignalId = global.stage.connect('captured-event', (_actor, event) => {
            if (event.type() === Clutter.EventType.KEY_PRESS) {
                this._exitScreensaver();
                this._syncIdleWatch();
                this._remount();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }

    private _exitScreensaver(): void {
        if (this._dismissSignalId) {
            global.stage.disconnect(this._dismissSignalId);
            this._dismissSignalId = 0;
        }
        this._screensaverActive = false;
    }

    private _clearWalls(): void {
        for (const wall of this._walls) {
            wall.destroy();
        }
        this._walls = [];
    }
}
