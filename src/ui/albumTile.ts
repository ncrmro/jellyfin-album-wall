// SPDX-License-Identifier: GPL-3.0-or-later

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Graphene from 'gi://Graphene';
import St from 'gi://St';

import type {AlbumItem} from '../core/types.js';

function coverStyle(filePath: string | null, tileSize: number): string {
    if (!filePath) {
        return '';
    }
    const uri = Gio.File.new_for_path(filePath).get_uri().replace(/"/g, '%22');
    return `background-image: url("${uri}"); background-size: ${tileSize}px ${tileSize}px;`;
}

const playIconName = (playing: boolean) =>
    playing ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';

export const AlbumTile = GObject.registerClass(
    class AlbumTile extends St.Button {
        private _album: AlbumItem | null = null;
        private _isPlaying = false;
        private readonly _coverLayer = new St.Widget({
            style_class: 'jaw-tile-cover',
            x_expand: true,
            y_expand: true,
        });
        private readonly _playingBadge = new St.BoxLayout({
            style_class: 'jaw-playing-badge',
            x_align: Clutter.ActorAlign.END,
            y_align: Clutter.ActorAlign.START,
            visible: false,
        });
        private readonly _overlay = new St.BoxLayout({
            style_class: 'jaw-tile-overlay',
            orientation: Clutter.Orientation.VERTICAL,
            x_expand: true,
            y_expand: true,
            opacity: 0,
        });
        private readonly _playIcon: St.Icon;
        private readonly _titleLabel = new St.Label({style_class: 'jaw-tile-title'});
        private readonly _artistLabel = new St.Label({style_class: 'jaw-tile-artist'});

        constructor(tileSize: number, onSelect: (album: AlbumItem) => void) {
            super({
                style_class: 'jaw-tile',
                reactive: true,
                can_focus: true,
                track_hover: true,
                width: tileSize,
                height: tileSize,
                pivot_point: new Graphene.Point({x: 0.5, y: 0.5}),
            });

            this._playIcon = new St.Icon({
                style_class: 'jaw-play-icon',
                icon_name: playIconName(false),
                icon_size: Math.max(24, Math.min(40, Math.floor(tileSize * 0.18))),
            });
            this._buildLayers(tileSize);

            this.connect('notify::hover', () => {
                this._overlay.ease({
                    opacity: this.hover ? 255 : 0,
                    duration: 160,
                    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                });
            });
            this.connect('clicked', () => {
                if (this._album) {
                    onSelect(this._album);
                }
            });
        }

        private _buildLayers(tileSize: number): void {
            const stack = new St.Widget({
                layout_manager: new Clutter.BinLayout(),
                x_expand: true,
                y_expand: true,
                width: tileSize,
                height: tileSize,
            });
            this.set_child(stack);

            this._playingBadge.add_child(
                new St.Icon({icon_name: 'audio-volume-high-symbolic', icon_size: 13}),
            );

            const playWrap = new St.BoxLayout({
                x_expand: true,
                y_expand: true,
                x_align: Clutter.ActorAlign.CENTER,
                y_align: Clutter.ActorAlign.CENTER,
            });
            playWrap.add_child(this._playIcon);

            const metaBox = new St.BoxLayout({
                style_class: 'jaw-tile-meta',
                orientation: Clutter.Orientation.VERTICAL,
                x_expand: true,
            });
            metaBox.add_child(this._titleLabel);
            metaBox.add_child(this._artistLabel);

            this._overlay.add_child(playWrap);
            this._overlay.add_child(metaBox);

            stack.add_child(this._coverLayer);
            stack.add_child(this._playingBadge);
            stack.add_child(this._overlay);
        }

        get album(): AlbumItem | null {
            return this._album;
        }

        /** Shows `album`; with `transitionMs > 0` over a previous album, flips the tile in 3D. */
        setAlbum(album: AlbumItem, transitionMs: number): void {
            const hadPrevious = this._album !== null;
            this._album = album;
            this._titleLabel.set_text(album.name);
            this._artistLabel.set_text(album.artist);

            const nextStyle = coverStyle(album.cachedCoverPath, Math.round(this.width));
            this.remove_all_transitions();
            this.rotation_angle_x = 0;
            this.rotation_angle_y = 0;
            if (transitionMs <= 0 || !hadPrevious) {
                this._coverLayer.set_style(nextStyle);
                return;
            }

            const half = Math.max(140, Math.floor(transitionMs / 2));
            // Organic mix of vertical (X-axis, 35%) and horizontal (Y-axis) flips.
            const [prop, easeProp] =
                Math.random() < 0.35
                    ? (['rotation_angle_x', 'rotationAngleX'] as const)
                    : (['rotation_angle_y', 'rotationAngleY'] as const);
            const ease = (to: number, mode: Clutter.AnimationMode, onComplete?: () => void) =>
                this.ease({[easeProp]: to, duration: half, mode, onComplete});

            ease(90, Clutter.AnimationMode.EASE_IN_QUAD, () => {
                this._coverLayer.set_style(nextStyle);
                this[prop] = -90;
                ease(0, Clutter.AnimationMode.EASE_OUT_QUAD);
            });
        }

        updateCoverPath(albumId: string, coverPath: string): void {
            if (this._album?.id === albumId) {
                this._coverLayer.set_style(coverStyle(coverPath, Math.round(this.width)));
            }
        }

        setPlaying(isPlaying: boolean): void {
            if (this._isPlaying === isPlaying) {
                return;
            }
            this._isPlaying = isPlaying;
            this._playingBadge.visible = isPlaying;
            this._playIcon.icon_name = playIconName(isPlaying);
            if (isPlaying) {
                this.add_style_class_name('jaw-tile-playing');
            } else {
                this.remove_style_class_name('jaw-tile-playing');
            }
        }
    },
);

export type AlbumTileInstance = InstanceType<typeof AlbumTile>;
