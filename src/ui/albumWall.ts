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

export const AlbumWall = GObject.registerClass(
    class AlbumWall extends St.Widget {
        private readonly _mode: WallSurfaceMode;
        private _config: ExtensionConfig;
        private readonly _callbacks: AlbumWallCallbacks;
        private _catalog: AlbumItem[] = [];
        private _tiles: AlbumTileInstance[] = [];
        private readonly _hoveredSlots = new Set<number>();
        private _playingAlbumId: string | null = null;
        private _rotationSourceId = 0;
        private _destroyed = false;

        private readonly _gridContainer: St.Widget;
        private readonly _statusLabel: St.Label;
        private _nowPlayingBar: St.BoxLayout | null = null;
        private _nowPlayingTitle: St.Label | null = null;
        private _nowPlayingSub: St.Label | null = null;
        private _playPauseIcon: St.Icon | null = null;

        constructor(
            mode: WallSurfaceMode,
            width: number,
            height: number,
            config: ExtensionConfig,
            callbacks: AlbumWallCallbacks,
        ) {
            super({
                style_class:
                    mode === 'unlock-dialog'
                        ? 'jaw-wall jaw-wall-lock'
                        : 'jaw-wall jaw-wall-desktop',
                reactive: false,
                clip_to_allocation: true,
                width,
                height,
                opacity: Math.round(Math.max(0.2, Math.min(1, config.wallOpacity)) * 255),
            });

            this._mode = mode;
            this._config = config;
            this._callbacks = callbacks;

            this._gridContainer = new St.Widget({
                style_class: 'jaw-grid',
                width,
                height,
                reactive: false,
            });
            this.add_child(this._gridContainer);

            this._statusLabel = new St.Label({
                style_class: 'jaw-status-pill',
                text: '',
                visible: false,
            });
            this.add_child(this._statusLabel);

            if (mode === 'unlock-dialog' && config.showNowPlayingBarOnLockScreen) {
                this._buildNowPlayingBar(width, height);
            }

            this._rebuildGrid();
            this._restartRotationTimer();
        }

        private _buildNowPlayingBar(width: number, height: number): void {
            const bar = new St.BoxLayout({
                style_class: 'jaw-lock-bar',
                orientation: Clutter.Orientation.HORIZONTAL,
                reactive: true,
                y_align: Clutter.ActorAlign.CENTER,
            });

            const prevBtn = new St.Button({
                style_class: 'jaw-transport-btn',
                reactive: true,
                can_focus: true,
                child: new St.Icon({
                    icon_name: 'media-skip-backward-symbolic',
                    icon_size: 18,
                }),
            });
            prevBtn.connect('clicked', () => this._callbacks.onPrevious());

            this._playPauseIcon = new St.Icon({
                icon_name: 'media-playback-start-symbolic',
                icon_size: 20,
            });
            const playPauseBtn = new St.Button({
                style_class: 'jaw-transport-btn jaw-transport-btn-primary',
                reactive: true,
                can_focus: true,
                child: this._playPauseIcon,
            });
            playPauseBtn.connect('clicked', () => this._callbacks.onPlayPause());

            const nextBtn = new St.Button({
                style_class: 'jaw-transport-btn',
                reactive: true,
                can_focus: true,
                child: new St.Icon({
                    icon_name: 'media-skip-forward-symbolic',
                    icon_size: 18,
                }),
            });
            nextBtn.connect('clicked', () => this._callbacks.onNext());

            const textCol = new St.BoxLayout({
                style_class: 'jaw-lock-bar-meta',
                orientation: Clutter.Orientation.VERTICAL,
                x_expand: true,
            });
            this._nowPlayingTitle = new St.Label({
                style_class: 'jaw-lock-bar-title',
                text: 'Select an album to play with Gelly',
            });
            this._nowPlayingSub = new St.Label({
                style_class: 'jaw-lock-bar-sub',
                text: 'MPRIS idle',
            });
            textCol.add_child(this._nowPlayingTitle);
            textCol.add_child(this._nowPlayingSub);

            bar.add_child(prevBtn);
            bar.add_child(playPauseBtn);
            bar.add_child(nextBtn);
            bar.add_child(textCol);

            const barWidth = Math.min(540, Math.max(300, width - 64));
            bar.set_size(barWidth, 56);
            bar.set_position(Math.floor((width - barWidth) / 2), Math.max(16, height - 80));

            this._nowPlayingBar = bar;
            this.add_child(bar);
        }

        updateConfig(config: ExtensionConfig): void {
            this._config = config;
            this.opacity = Math.round(Math.max(0.15, Math.min(1, config.wallOpacity)) * 255);
            this._rebuildGrid();
            this._populateInitialAlbums();
            this._restartRotationTimer();
        }

        setCatalog(albums: AlbumItem[]): void {
            this._catalog = albums;
            if (albums.length === 0) {
                this._showStatus('Configure Jellyfin server, user ID, and API key in preferences');
            } else {
                this._hideStatus();
            }
            this._populateInitialAlbums();
        }

        setPlayingState(playback: PlaybackState, playingAlbumId: string | null): void {
            this._playingAlbumId = playingAlbumId;
            for (const tile of this._tiles) {
                const isMatch = Boolean(playingAlbumId && tile.album?.id === playingAlbumId);
                tile.setPlaying(isMatch);
            }

            if (this._nowPlayingTitle && this._nowPlayingSub && this._playPauseIcon) {
                if (playback.status === 'Stopped' || !playback.title) {
                    this._nowPlayingTitle.set_text('Select an album to play with Gelly');
                    this._nowPlayingSub.set_text(
                        playback.busName
                            ? 'Gelly ready (stopped)'
                            : 'Start Gelly to sync MPRIS controls',
                    );
                    this._playPauseIcon.icon_name = 'media-playback-start-symbolic';
                } else {
                    this._nowPlayingTitle.set_text(playback.title);
                    const subParts = [playback.artist, playback.album].filter(Boolean);
                    this._nowPlayingSub.set_text(subParts.join(' — ') || playback.status);
                    this._playPauseIcon.icon_name =
                        playback.status === 'Playing'
                            ? 'media-playback-pause-symbolic'
                            : 'media-playback-start-symbolic';
                }
            }
        }

        private _showStatus(message: string): void {
            this._statusLabel.set_text(message);
            this._statusLabel.visible = true;
            this._statusLabel.set_position(24, this.height - 48);
        }

        private _hideStatus(): void {
            this._statusLabel.visible = false;
        }

        private _rebuildGrid(): void {
            this._gridContainer.destroy_all_children();
            this._tiles = [];
            this._hoveredSlots.clear();

            const geometry = computeGridGeometry(
                {
                    width: this.width,
                    height: this.height,
                    paddingX: 0,
                    paddingTop: 0,
                    paddingBottom: 0,
                },
                this._config.columns,
                this._config.rows,
                this._config.tileGapPx,
            );

            for (let row = 0; row < geometry.rows; row++) {
                for (let col = 0; col < geometry.columns; col++) {
                    const slotIndex = row * geometry.columns + col;
                    const tile = new AlbumTile(geometry.tileSize, {
                        onSelect: (album: AlbumItem) => this._callbacks.onSelectAlbum(album),
                        onHoverChanged: (hovered: boolean) => {
                            if (hovered) {
                                this._hoveredSlots.add(slotIndex);
                            } else {
                                this._hoveredSlots.delete(slotIndex);
                            }
                        },
                    });

                    const x = geometry.originX + col * (geometry.tileSize + geometry.gap);
                    const y = geometry.originY + row * (geometry.tileSize + geometry.gap);
                    tile.set_position(x, y);

                    this._gridContainer.add_child(tile);
                    this._tiles.push(tile);
                }
            }
        }

        private _populateInitialAlbums(): void {
            if (this._catalog.length === 0 || this._tiles.length === 0) {
                return;
            }
            const chosen = pickInitialTileAlbums(this._catalog, this._tiles.length);
            for (let i = 0; i < this._tiles.length; i++) {
                const tile = this._tiles[i];
                const album = chosen[i];
                if (!tile || !album) {
                    continue;
                }
                this._assignAlbumToTile(tile, album, 0);
            }
        }

        private _assignAlbumToTile(
            tile: AlbumTileInstance,
            album: AlbumItem,
            crossfadeMs: number,
        ): void {
            tile.setAlbum(album, album.cachedCoverPath, crossfadeMs);
            tile.setPlaying(Boolean(this._playingAlbumId && album.id === this._playingAlbumId));

            if (!album.cachedCoverPath && album.coverUrl) {
                void this._callbacks.onRequestCover(album).then(cachedPath => {
                    if (this._destroyed || !cachedPath) {
                        return;
                    }
                    tile.updateCoverPath(album.id, cachedPath);
                });
            }
        }

        private _restartRotationTimer(): void {
            this._clearRotationTimer();
            const baseMs = Math.max(1000, Math.floor(this._config.rotationIntervalSec * 1000));
            const jitterFactor = 0.65 + Math.random() * 0.7;
            const delayMs = Math.max(750, Math.round(baseMs * jitterFactor));

            this._rotationSourceId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delayMs, () => {
                this._rotationSourceId = 0;
                if (this._destroyed) {
                    return GLib.SOURCE_REMOVE;
                }
                this._rotateOneTile();
                this._restartRotationTimer();
                return GLib.SOURCE_REMOVE;
            });
        }

        private _rotateOneTile(): void {
            const currentSlots = this._tiles.map(tile => tile.album);
            const candidate = pickNextTileRotation(
                this._catalog,
                currentSlots,
                this._hoveredSlots,
                this._playingAlbumId,
            );
            if (!candidate) {
                return;
            }
            const tile = this._tiles[candidate.slotIndex];
            if (!tile) {
                return;
            }
            this._assignAlbumToTile(tile, candidate.nextAlbum, this._config.crossfadeDurationMs);
        }

        private _clearRotationTimer(): void {
            if (this._rotationSourceId) {
                GLib.Source.remove(this._rotationSourceId);
                this._rotationSourceId = 0;
            }
        }

        override destroy(): void {
            this._destroyed = true;
            this._clearRotationTimer();
            this._tiles = [];
            this._hoveredSlots.clear();
            super.destroy();
        }
    },
);

export type AlbumWallInstance = InstanceType<typeof AlbumWall>;
