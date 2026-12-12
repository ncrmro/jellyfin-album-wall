import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import type {
    AlbumItem,
    ExtensionConfig,
    PlaybackState,
    WallSurfaceMode,
} from './core/types.js';
import {readExtensionConfig} from './core/config.js';
import {findMatchingPlayingAlbumId} from './core/mprisParser.js';
import {GellyLauncher} from './services/gellyLauncher.js';
import {JellyfinClient} from './services/jellyfinClient.js';
import {MprisController} from './services/mprisController.js';
import {SurfaceController} from './ui/surfaceController.js';

export default class JellyfinAlbumWallExtension extends Extension {
    private _settings: Gio.Settings | null = null;
    private _settingsChangedId = 0;
    private _sessionModeSignalId = 0;
    private _config: ExtensionConfig | null = null;

    private _jellyfin: JellyfinClient | null = null;
    private _gelly: GellyLauncher | null = null;
    private _mpris: MprisController | null = null;
    private _surfaces: SurfaceController | null = null;

    private _catalog: AlbumItem[] = [];
    private _lastRequestedAlbumId: string | null = null;
    private _devScreenshotTimeoutId = 0;

    override enable(): void {
        this._settings = this.getSettings();
        this._config = readExtensionConfig(this._settings);

        this._jellyfin = new JellyfinClient();
        this._gelly = new GellyLauncher();
        this._mpris = new MprisController(
            this._config.mprisPlayerFilter,
            state => this._onPlaybackStateChanged(state),
        );

        this._surfaces = new SurfaceController(this._config, {
            onSelectAlbum: album => this._handleAlbumSelected(album),
            onRequestCover: album => this._requestAlbumCover(album),
            onPlayPause: () => this._mpris?.playPause(),
            onPrevious: () => this._mpris?.previous(),
            onNext: () => this._mpris?.next(),
        });

        this._settingsChangedId = this._settings.connect('changed', () => {
            this._onSettingsChanged();
        });

        this._sessionModeSignalId = Main.sessionMode.connect('updated', () => {
            this._syncSurfaceForSessionMode();
        });

        // Show cached catalog immediately (especially helpful when transitioning to unlock-dialog)
        const cached = this._jellyfin.loadCachedCatalog();
        if (cached.length > 0) {
            this._catalog = cached;
            this._surfaces.setCatalog(cached);
        }

        this._syncSurfaceForSessionMode();
        void this._refreshCatalog();
        this._maybeScheduleDevScreenshot();
    }

    override disable(): void {
        if (this._devScreenshotTimeoutId) {
            GLib.Source.remove(this._devScreenshotTimeoutId);
            this._devScreenshotTimeoutId = 0;
        }
        if (this._sessionModeSignalId) {
            Main.sessionMode.disconnect(this._sessionModeSignalId);
            this._sessionModeSignalId = 0;
        }
        if (this._settings && this._settingsChangedId) {
            this._settings.disconnect(this._settingsChangedId);
            this._settingsChangedId = 0;
        }

        this._surfaces?.destroy();
        this._surfaces = null;

        this._mpris?.destroy();
        this._mpris = null;

        this._jellyfin?.destroy();
        this._jellyfin = null;

        this._gelly = null;
        this._settings = null;
        this._config = null;
        this._catalog = [];
        this._lastRequestedAlbumId = null;
    }

    private _currentSurfaceMode(): WallSurfaceMode {
        return Main.sessionMode.currentMode === 'unlock-dialog'
            ? 'unlock-dialog'
            : 'desktop';
    }

    private _syncSurfaceForSessionMode(): void {
        this._surfaces?.syncMode(this._currentSurfaceMode());
    }

    private _onSettingsChanged(): void {
        if (!this._settings) {
            return;
        }
        const prev = this._config;
        const next = readExtensionConfig(this._settings);
        this._config = next;

        this._mpris?.setPlayerFilter(next.mprisPlayerFilter);
        this._surfaces?.updateConfig(next);

        const connectionChanged =
            !prev ||
            prev.serverUrl !== next.serverUrl ||
            prev.apiKey !== next.apiKey ||
            prev.userId !== next.userId ||
            prev.libraryId !== next.libraryId ||
            prev.maxAlbums !== next.maxAlbums;

        if (connectionChanged) {
            void this._refreshCatalog();
        }
    }

    private async _refreshCatalog(): Promise<void> {
        if (!this._jellyfin || !this._config) {
            return;
        }
        if (!this._jellyfin.isConfigured(this._config)) {
            if (this._catalog.length === 0) {
                this._surfaces?.setCatalog([]);
            }
            return;
        }

        try {
            const albums = await this._jellyfin.fetchAlbums(this._config);
            if (!this._surfaces) {
                return;
            }
            this._catalog = albums;
            this._surfaces.setCatalog(albums);
            if (this._mpris) {
                this._onPlaybackStateChanged(this._mpris.state);
            }
        } catch (err) {
            console.warn(`[jellyfin-album-wall] Failed to refresh Jellyfin catalog: ${err}`);
        }
    }

    private async _requestAlbumCover(album: AlbumItem): Promise<string | null> {
        if (!this._jellyfin || !this._config) {
            return null;
        }
        return this._jellyfin.ensureCoverCached(album, this._config);
    }

    private _handleAlbumSelected(album: AlbumItem): void {
        if (!this._gelly || !this._config) {
            return;
        }
        this._lastRequestedAlbumId = album.id;
        if (this._mpris) {
            this._surfaces?.setPlayingState(this._mpris.state, album.id);
        }

        void this._gelly.playAlbum(album.id, this._config).catch(err => {
            console.warn(`[jellyfin-album-wall] Failed to start album "${album.name}": ${err}`);
        });
    }

    private _onPlaybackStateChanged(state: PlaybackState): void {
        const matchedId = findMatchingPlayingAlbumId(
            state,
            this._catalog,
            this._lastRequestedAlbumId,
        );
        if (state.status === 'Stopped') {
            this._lastRequestedAlbumId = null;
        }
        this._surfaces?.setPlayingState(state, matchedId);
    }

    private _maybeScheduleDevScreenshot(): void {
        const outputPath = GLib.getenv('JAW_DEV_SCREENSHOT');
        const hideOverview = GLib.getenv('JAW_DEV_HIDE_OVERVIEW') === '1';
        if (!outputPath && !hideOverview) {
            return;
        }
        this._devScreenshotTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1800, () => {
            if (Main.overview.visible) {
                Main.overview.hide();
            }
            if (!outputPath) {
                this._devScreenshotTimeoutId = 0;
                return GLib.SOURCE_REMOVE;
            }
            this._devScreenshotTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => {
                this._devScreenshotTimeoutId = 0;
                try {
                    const file = Gio.File.new_for_path(outputPath);
                    const stream = file.replace(null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
                    const shooter = new Shell.Screenshot();
                    shooter.screenshot(false, stream, (src, res) => {
                        try {
                            src?.screenshot_finish(res);
                            stream.close(null);
                            console.log(`[jellyfin-album-wall] Saved dev screenshot to ${outputPath}`);
                        } catch (err) {
                            console.warn(`[jellyfin-album-wall] Dev screenshot failed: ${err}`);
                        }
                    });
                } catch (err) {
                    console.warn(`[jellyfin-album-wall] Could not start dev screenshot: ${err}`);
                }
                return GLib.SOURCE_REMOVE;
            });
            return GLib.SOURCE_REMOVE;
        });
    }
}
