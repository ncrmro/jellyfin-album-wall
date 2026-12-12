// SPDX-License-Identifier: GPL-3.0-or-later

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import type {AlbumItem, ExtensionConfig, PlaybackState, WallSurfaceMode} from '../core/types.js';
import {AlbumWall, type AlbumWallCallbacks, type AlbumWallInstance} from './albumWall.js';

export class SurfaceController {
    private _config: ExtensionConfig;
    private readonly _callbacks: AlbumWallCallbacks;
    private _catalog: AlbumItem[] = [];
    private _playback: PlaybackState | null = null;
    private _playingAlbumId: string | null = null;
    private _mode: WallSurfaceMode = 'desktop';
    private _walls: AlbumWallInstance[] = [];
    private _monitorsChangedId = 0;

    constructor(config: ExtensionConfig, callbacks: AlbumWallCallbacks) {
        this._config = config;
        this._callbacks = callbacks;

        this._monitorsChangedId = (
            Main.layoutManager as unknown as {
                connect(signal: 'monitors-changed', cb: () => void): number;
            }
        ).connect('monitors-changed', () => {
            this.syncMode(this._mode);
        });
    }

    syncMode(mode: WallSurfaceMode): void {
        this._mode = mode;
        this._clearWalls();

        if (mode === 'desktop' && !this._config.enableDesktopWall) {
            return;
        }
        if (mode === 'unlock-dialog' && !this._config.enableLockScreenWall) {
            return;
        }

        if (mode === 'desktop') {
            this._mountDesktopWalls();
        } else {
            this._mountLockScreenWalls();
        }

        if (this._catalog.length > 0) {
            for (const wall of this._walls) {
                wall.setCatalog(this._catalog);
            }
        }
        if (this._playback) {
            for (const wall of this._walls) {
                wall.setPlayingState(this._playback, this._playingAlbumId);
            }
        }
    }

    updateConfig(config: ExtensionConfig): void {
        this._config = config;
        this.syncMode(this._mode);
    }

    setCatalog(albums: AlbumItem[]): void {
        this._catalog = albums;
        for (const wall of this._walls) {
            wall.setCatalog(albums);
        }
    }

    setPlayingState(playback: PlaybackState, playingAlbumId: string | null): void {
        this._playback = playback;
        this._playingAlbumId = playingAlbumId;
        for (const wall of this._walls) {
            wall.setPlayingState(playback, playingAlbumId);
        }
    }

    private _mountDesktopWalls(): void {
        const bgGroup = Main.layoutManager._backgroundGroup;
        if (!bgGroup) {
            console.warn('[jellyfin-album-wall] Desktop _backgroundGroup unavailable');
            return;
        }

        for (const monitor of Main.layoutManager.monitors) {
            const wall = new AlbumWall(
                'desktop',
                monitor.width,
                monitor.height,
                this._config,
                this._callbacks,
            );
            wall.set_position(monitor.x, monitor.y);
            bgGroup.add_child(wall);
            this._walls.push(wall);
        }
    }

    private _mountLockScreenWalls(): void {
        const container =
            Main.screenShield?._lockDialogGroup ?? Main.layoutManager.screenShieldGroup;
        if (!container) {
            console.warn('[jellyfin-album-wall] Lock screen container unavailable');
            return;
        }

        for (const monitor of Main.layoutManager.monitors) {
            const wall = new AlbumWall(
                'unlock-dialog',
                monitor.width,
                monitor.height,
                this._config,
                this._callbacks,
            );
            wall.set_position(monitor.x, monitor.y);
            // Insert at index 0 so GNOME's unlock dialog auth controls remain above the wall.
            container.insert_child_at_index(wall, 0);
            this._walls.push(wall);
        }
    }

    private _clearWalls(): void {
        for (const wall of this._walls) {
            const parent = wall.get_parent();
            if (parent) {
                parent.remove_child(wall);
            }
            wall.destroy();
        }
        this._walls = [];
    }

    destroy(): void {
        if (this._monitorsChangedId) {
            Main.layoutManager.disconnect(this._monitorsChangedId);
            this._monitorsChangedId = 0;
        }
        this._clearWalls();
    }
}
