// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import type {AlbumItem, ExtensionConfig, PlaybackState, WallSurfaceMode} from '../core/types.js';
import {
    computeGridGeometry,
    pickInitialTileAlbums,
    pickNextTileRotation,
} from '../core/wallLayout.js';
import {AlbumTile, type AlbumTileInstance} from './albumTile.js';

export interface AlbumWallCallbacks {
    onSelectAlbum: (album: AlbumItem) => void;
    onRequestCover: (album: AlbumItem) => Promise<string | null>;
    onPlayPause: () => void;
    onPrevious: () => void;
    onNext: () => void;
}

const IDLE_TITLE = 'Select an album to play with Gelly';
const START_ICON = 'media-playback-start-symbolic';

interface NowPlayingBar {
    title: St.Label;
    subtitle: St.Label;
    playPauseIcon: St.Icon;
}

function transportButton(iconName: string, iconSize: number, onClick: () => void, primary = false) {
    const icon = new St.Icon({icon_name: iconName, icon_size: iconSize});
    const button = new St.Button({
        style_class: primary ? 'jaw-transport-btn jaw-transport-btn-primary' : 'jaw-transport-btn',
        reactive: true,
        can_focus: true,
        child: icon,
    });
    button.connect('clicked', onClick);
    return {button, icon};
}

export const AlbumWall = GObject.registerClass(
    class AlbumWall extends St.Widget {
        private readonly _config: ExtensionConfig;
        private readonly _callbacks: AlbumWallCallbacks;
        private _catalog: AlbumItem[] = [];
        private _tiles: AlbumTileInstance[] = [];
        private _playingAlbumId: string | null = null;
        private _rotationSourceId = 0;
        private _destroyed = false;
        private readonly _statusLabel = new St.Label({
            style_class: 'jaw-status-pill',
            visible: false,
        });
        private _nowPlaying: NowPlayingBar | null = null;

        constructor(
            mode: WallSurfaceMode,
            width: number,
            height: number,
            config: ExtensionConfig,
            callbacks: AlbumWallCallbacks,
        ) {
            super({
                style_class: 'jaw-wall',
                reactive: false,
                clip_to_allocation: true,
                width,
                height,
                opacity: Math.round(Math.max(0.2, Math.min(1, config.wallOpacity)) * 255),
            });
            this._config = config;
            this._callbacks = callbacks;

            this._buildGrid(width, height);
            this.add_child(this._statusLabel);
            if (mode === 'unlock-dialog' && config.showNowPlayingBarOnLockScreen) {
                this._buildNowPlayingBar(width, height);
            }
            this._scheduleRotation();
        }

        setCatalog(albums: AlbumItem[]): void {
            this._catalog = albums;
            this._statusLabel.visible = albums.length === 0;
            if (albums.length === 0) {
                this._statusLabel.set_text(
                    'Configure Jellyfin server, user ID, and API key in preferences',
                );
                this._statusLabel.set_position(24, this.height - 48);
                return;
            }
            const chosen = pickInitialTileAlbums(albums, this._tiles.length);
            this._tiles.forEach((tile, i) => {
                const album = chosen[i];
                if (album) {
                    this._assignAlbumToTile(tile, album, 0);
                }
            });
        }

        setPlayingState(playback: PlaybackState, playingAlbumId: string | null): void {
            this._playingAlbumId = playingAlbumId;
            for (const tile of this._tiles) {
                tile.setPlaying(Boolean(playingAlbumId && tile.album?.id === playingAlbumId));
            }
            if (!this._nowPlaying) {
                return;
            }
            const {title, subtitle, playPauseIcon} = this._nowPlaying;
            if (playback.status === 'Stopped' || !playback.title) {
                title.set_text(IDLE_TITLE);
                subtitle.set_text(
                    playback.busName
                        ? 'Gelly ready (stopped)'
                        : 'Start Gelly to sync MPRIS controls',
                );
                playPauseIcon.icon_name = START_ICON;
                return;
            }
            title.set_text(playback.title);
            const meta = [playback.artist, playback.album].filter(Boolean).join(' — ');
            subtitle.set_text(meta || playback.status);
            playPauseIcon.icon_name =
                playback.status === 'Playing' ? 'media-playback-pause-symbolic' : START_ICON;
        }

        override destroy(): void {
            this._destroyed = true;
            if (this._rotationSourceId) {
                GLib.Source.remove(this._rotationSourceId);
                this._rotationSourceId = 0;
            }
            this._tiles = [];
            super.destroy();
        }

        private _buildGrid(width: number, height: number): void {
            const grid = new St.Widget({style_class: 'jaw-grid', width, height, reactive: false});
            this.add_child(grid);

            const {columns, rows, tileSize, gap, originX, originY} = computeGridGeometry(
                {width, height},
                this._config.columns,
                this._config.rows,
                this._config.tileGapPx,
            );
            for (let row = 0; row < rows; row++) {
                for (let col = 0; col < columns; col++) {
                    const tile = new AlbumTile(tileSize, (album: AlbumItem) =>
                        this._callbacks.onSelectAlbum(album),
                    );
                    tile.set_position(
                        originX + col * (tileSize + gap),
                        originY + row * (tileSize + gap),
                    );
                    grid.add_child(tile);
                    this._tiles.push(tile);
                }
            }
        }

        private _buildNowPlayingBar(width: number, height: number): void {
            const bar = new St.BoxLayout({
                style_class: 'jaw-lock-bar',
                orientation: Clutter.Orientation.HORIZONTAL,
                reactive: true,
                y_align: Clutter.ActorAlign.CENTER,
            });
            const cb = this._callbacks;
            const playPause = transportButton(START_ICON, 20, () => cb.onPlayPause(), true);
            bar.add_child(
                transportButton('media-skip-backward-symbolic', 18, () => cb.onPrevious()).button,
            );
            bar.add_child(playPause.button);
            bar.add_child(
                transportButton('media-skip-forward-symbolic', 18, () => cb.onNext()).button,
            );

            const textCol = new St.BoxLayout({
                style_class: 'jaw-lock-bar-meta',
                orientation: Clutter.Orientation.VERTICAL,
                x_expand: true,
            });
            const title = new St.Label({style_class: 'jaw-lock-bar-title', text: IDLE_TITLE});
            const subtitle = new St.Label({style_class: 'jaw-lock-bar-sub', text: 'MPRIS idle'});
            textCol.add_child(title);
            textCol.add_child(subtitle);
            bar.add_child(textCol);

            const barWidth = Math.min(540, Math.max(300, width - 64));
            bar.set_size(barWidth, 56);
            bar.set_position(Math.floor((width - barWidth) / 2), Math.max(16, height - 80));
            this.add_child(bar);
            this._nowPlaying = {title, subtitle, playPauseIcon: playPause.icon};
        }

        private _assignAlbumToTile(
            tile: AlbumTileInstance,
            album: AlbumItem,
            flipMs: number,
        ): void {
            tile.setAlbum(album, flipMs);
            tile.setPlaying(Boolean(this._playingAlbumId && album.id === this._playingAlbumId));
            if (album.cachedCoverPath || !album.coverUrl) {
                return;
            }
            void this._callbacks.onRequestCover(album).then(cachedPath => {
                if (!this._destroyed && cachedPath) {
                    tile.updateCoverPath(album.id, cachedPath);
                }
            });
        }

        /** Re-arms a one-shot timer with ±35% jitter so tiles flip at organic intervals. */
        private _scheduleRotation(): void {
            const baseMs = Math.max(1000, Math.floor(this._config.rotationIntervalSec * 1000));
            const delayMs = Math.max(750, Math.round(baseMs * (0.65 + Math.random() * 0.7)));
            this._rotationSourceId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delayMs, () => {
                this._rotationSourceId = 0;
                if (!this._destroyed) {
                    this._rotateOneTile();
                    this._scheduleRotation();
                }
                return GLib.SOURCE_REMOVE;
            });
        }

        private _rotateOneTile(): void {
            const hovered = new Set(this._tiles.flatMap((tile, i) => (tile.hover ? [i] : [])));
            const candidate = pickNextTileRotation(
                this._catalog,
                this._tiles.map(tile => tile.album),
                hovered,
                this._playingAlbumId,
            );
            const tile = candidate && this._tiles[candidate.slotIndex];
            if (candidate && tile) {
                this._assignAlbumToTile(
                    tile,
                    candidate.nextAlbum,
                    this._config.crossfadeDurationMs,
                );
            }
        }
    },
);

export type AlbumWallInstance = InstanceType<typeof AlbumWall>;
