import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Graphene from 'gi://Graphene';
import St from 'gi://St';

import type {AlbumItem} from '../core/types.js';

function escapeCssUrl(filePath: string): string {
    return filePath.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export interface AlbumTileCallbacks {
    onSelect: (album: AlbumItem) => void;
    onHoverChanged: (hovered: boolean) => void;
}

export const AlbumTile = GObject.registerClass(
    class AlbumTile extends St.Button {
        private _album: AlbumItem | null = null;
        private _isPlaying = false;
        private _isHovered = false;
        private _callbacks: AlbumTileCallbacks;

        private _stack: St.Widget;
        private _coverLayer: St.Widget;
        private _hoverOverlay: St.BoxLayout;
        private _playBadge: St.Icon;
        private _titleLabel: St.Label;
        private _artistLabel: St.Label;
        private _playingBadge: St.BoxLayout;

        constructor(tileSize: number, callbacks: AlbumTileCallbacks) {
            super({
                style_class: 'jaw-tile',
                reactive: true,
                can_focus: true,
                track_hover: true,
                width: tileSize,
                height: tileSize,
                pivot_point: new Graphene.Point({x: 0.5, y: 0.5}),
            });

            this._callbacks = callbacks;

            this._stack = new St.Widget({
                layout_manager: new Clutter.BinLayout(),
                x_expand: true,
                y_expand: true,
                width: tileSize,
                height: tileSize,
            });
            this.set_child(this._stack);

            this._coverLayer = new St.Widget({
                style_class: 'jaw-tile-cover',
                x_expand: true,
                y_expand: true,
            });
            this._stack.add_child(this._coverLayer);

            this._playingBadge = new St.BoxLayout({
                style_class: 'jaw-playing-badge',
                x_align: Clutter.ActorAlign.END,
                y_align: Clutter.ActorAlign.START,
                visible: false,
            });
            this._playingBadge.add_child(
                new St.Icon({
                    icon_name: 'audio-volume-high-symbolic',
                    icon_size: 13,
                }),
            );
            this._stack.add_child(this._playingBadge);

            this._hoverOverlay = new St.BoxLayout({
                style_class: 'jaw-tile-overlay',
                orientation: Clutter.Orientation.VERTICAL,
                x_expand: true,
                y_expand: true,
                x_align: Clutter.ActorAlign.FILL,
                y_align: Clutter.ActorAlign.FILL,
                opacity: 0,
            });

            const playWrap = new St.BoxLayout({
                x_expand: true,
                y_expand: true,
                x_align: Clutter.ActorAlign.CENTER,
                y_align: Clutter.ActorAlign.CENTER,
            });
            this._playBadge = new St.Icon({
                style_class: 'jaw-play-icon',
                icon_name: 'media-playback-start-symbolic',
                icon_size: Math.max(24, Math.min(40, Math.floor(tileSize * 0.18))),
            });
            playWrap.add_child(this._playBadge);
            this._hoverOverlay.add_child(playWrap);

            const metaBox = new St.BoxLayout({
                style_class: 'jaw-tile-meta',
                orientation: Clutter.Orientation.VERTICAL,
                x_expand: true,
            });
            this._titleLabel = new St.Label({
                style_class: 'jaw-tile-title',
                text: '',
            });
            this._artistLabel = new St.Label({
                style_class: 'jaw-tile-artist',
                text: '',
            });
            metaBox.add_child(this._titleLabel);
            metaBox.add_child(this._artistLabel);
            this._hoverOverlay.add_child(metaBox);

            this._stack.add_child(this._hoverOverlay);

            this.connect('notify::hover', () => {
                const hovered = this.hover;
                if (hovered === this._isHovered) {
                    return;
                }
                this._isHovered = hovered;
                this._callbacks.onHoverChanged(hovered);
                this._hoverOverlay.ease({
                    opacity: hovered ? 255 : 0,
                    duration: 160,
                    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                });
            });

            this.connect('clicked', () => {
                if (this._album) {
                    this._callbacks.onSelect(this._album);
                }
            });
        }

        get album(): AlbumItem | null {
            return this._album;
        }

        get isHovered(): boolean {
            return this._isHovered;
        }

        setTileSize(tileSize: number): void {
            this.set_size(tileSize, tileSize);
            this._stack.set_size(tileSize, tileSize);
        }

        setAlbum(album: AlbumItem, coverPath: string | null, transitionMs: number): void {
            const hadPrevious = Boolean(this._album);
            this._album = album;
            this._titleLabel.set_text(album.name);
            this._artistLabel.set_text(album.artist);

            const nextStyle = coverPath
                ? `background-image: url("file://${escapeCssUrl(coverPath)}"); background-size: cover; background-position: center;`
                : '';

            if (transitionMs > 0 && hadPrevious) {
                const half = Math.max(120, Math.floor(transitionMs / 2));
                this.remove_all_transitions();
                this.rotation_angle_y = 0;
                this.ease({
                    rotationAngleY: 90,
                    duration: half,
                    mode: Clutter.AnimationMode.EASE_IN_QUAD,
                    onComplete: () => {
                        this._coverLayer.set_style(nextStyle);
                        this.rotation_angle_y = -90;
                        this.ease({
                            rotationAngleY: 0,
                            duration: half,
                            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                        });
                    },
                });
            } else {
                this._coverLayer.set_style(nextStyle);
                this.rotation_angle_y = 0;
            }
        }

        updateCoverPath(albumId: string, coverPath: string): void {
            if (!this._album || this._album.id !== albumId) {
                return;
            }
            const nextStyle = `background-image: url("file://${escapeCssUrl(coverPath)}"); background-size: cover; background-position: center;`;
            this._coverLayer.set_style(nextStyle);
        }

        setPlaying(isPlaying: boolean): void {
            if (this._isPlaying === isPlaying) {
                return;
            }
            this._isPlaying = isPlaying;
            this._playingBadge.visible = isPlaying;
            this._playBadge.icon_name = isPlaying
                ? 'media-playback-pause-symbolic'
                : 'media-playback-start-symbolic';
            if (isPlaying) {
                this.add_style_class_name('jaw-tile-playing');
            } else {
                this.remove_style_class_name('jaw-tile-playing');
            }
        }
    },
);

export type AlbumTileInstance = InstanceType<typeof AlbumTile>;
