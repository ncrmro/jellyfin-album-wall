// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import {
    buildAlbumsRequestUrl,
    buildCacheFileName,
    buildJellyfinAuthHeader,
    type JellyfinItemsResponse,
    parseJellyfinAlbumsResponse,
} from '../core/jellyfinProtocol.js';
import type {AlbumItem, ExtensionConfig} from '../core/types.js';

const CACHE_SUBDIR = 'gnome-jellyfin-album-wall';

function sendAndRead(
    session: Soup.Session,
    message: Soup.Message,
    cancellable: Gio.Cancellable,
): Promise<GLib.Bytes> {
    return new Promise((resolve, reject) => {
        session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, cancellable, (_s, res) => {
            try {
                const bytes = session.send_and_read_finish(res);
                const status = message.get_status();
                if (status < 200 || status >= 300) {
                    reject(new Error(`Jellyfin HTTP ${status}: ${message.get_reason_phrase()}`));
                    return;
                }
                resolve(bytes);
            } catch (err) {
                reject(err);
            }
        });
    });
}

function replaceContents(file: Gio.File, bytes: GLib.Bytes): Promise<void> {
    return new Promise((resolve, reject) => {
        file.replace_contents_bytes_async(
            bytes,
            null,
            false,
            Gio.FileCreateFlags.REPLACE_DESTINATION,
            null,
            (_f, res) => {
                try {
                    file.replace_contents_finish(res);
                    resolve();
                } catch (err) {
                    reject(err);
                }
            },
        );
    });
}

const exists = (path: string) => Gio.File.new_for_path(path).query_exists(null);

export function isJellyfinConfigured(config: ExtensionConfig): boolean {
    return Boolean(config.serverUrl.trim() && config.apiKey.trim() && config.userId.trim());
}

/** Soup 3 Jellyfin client with an on-disk catalog and cover cache shared with the lock screen. */
export class JellyfinClient {
    private _session: Soup.Session | null = new Soup.Session({timeout: 15});
    private readonly _cancellable = new Gio.Cancellable();
    private readonly _cacheDir = GLib.build_filenamev([GLib.get_user_cache_dir(), CACHE_SUBDIR]);
    private readonly _catalogFile = Gio.File.new_for_path(
        GLib.build_filenamev([this._cacheDir, 'catalog.json']),
    );
    private readonly _inFlightCovers = new Map<string, Promise<string | null>>();

    constructor() {
        GLib.mkdir_with_parents(this._cacheDir, 0o755);
    }

    loadCachedCatalog(): AlbumItem[] {
        if (!this._catalogFile.query_exists(null)) {
            return [];
        }
        try {
            const [, contents] = this._catalogFile.load_contents(null);
            const parsed: unknown = JSON.parse(new TextDecoder().decode(contents));
            return Array.isArray(parsed) ? this._withCachedCovers(parsed as AlbumItem[]) : [];
        } catch (err) {
            console.warn(`[jellyfin-album-wall] Failed to read cached catalog: ${err}`);
            return [];
        }
    }

    async fetchAlbums(config: ExtensionConfig): Promise<AlbumItem[]> {
        if (!this._session) {
            throw new Error('JellyfinClient has been destroyed');
        }
        const url = buildAlbumsRequestUrl(config);
        const message = Soup.Message.new('GET', url);
        if (!message) {
            throw new Error(`Invalid Jellyfin URL: ${url}`);
        }
        const headers = message.get_request_headers();
        headers.append('Authorization', buildJellyfinAuthHeader(config.apiKey));
        headers.append('Accept', 'application/json');

        const bytes = await sendAndRead(this._session, message, this._cancellable);
        const data = bytes.get_data();
        const payload = JSON.parse(data ? new TextDecoder().decode(data) : '{}');
        const albums = this._withCachedCovers(
            parseJellyfinAlbumsResponse(payload as JellyfinItemsResponse, config.serverUrl),
        );
        this._saveCatalogCache(albums);
        return albums;
    }

    /** Returns a local cover path, downloading it once (deduplicated) when missing. */
    ensureCoverCached(album: AlbumItem, config: ExtensionConfig): Promise<string | null> {
        const existing = this._existingCoverPath(album);
        if (existing) {
            album.cachedCoverPath = existing;
            return Promise.resolve(existing);
        }
        if (!album.coverUrl || !this._session) {
            return Promise.resolve(null);
        }
        const key = this._coverPath(album);
        let pending = this._inFlightCovers.get(key);
        if (!pending) {
            pending = this._downloadCover(album, config).finally(() => {
                this._inFlightCovers.delete(key);
            });
            this._inFlightCovers.set(key, pending);
        }
        return pending;
    }

    destroy(): void {
        this._cancellable.cancel();
        this._inFlightCovers.clear();
        this._session?.abort();
        this._session = null;
    }

    private _coverPath(album: AlbumItem): string {
        return GLib.build_filenamev([
            this._cacheDir,
            buildCacheFileName(album.id, album.primaryImageTag),
        ]);
    }

    private _existingCoverPath(album: AlbumItem): string | null {
        if (album.cachedCoverPath && exists(album.cachedCoverPath)) {
            return album.cachedCoverPath;
        }
        const path = this._coverPath(album);
        return exists(path) ? path : null;
    }

    private _withCachedCovers(albums: AlbumItem[]): AlbumItem[] {
        return albums.map(album => ({...album, cachedCoverPath: this._existingCoverPath(album)}));
    }

    private _saveCatalogCache(albums: AlbumItem[]): void {
        try {
            this._catalogFile.replace_contents(
                new TextEncoder().encode(JSON.stringify(albums)),
                null,
                false,
                Gio.FileCreateFlags.REPLACE_DESTINATION,
                null,
            );
        } catch (err) {
            console.warn(`[jellyfin-album-wall] Failed to persist catalog cache: ${err}`);
        }
    }

    private async _downloadCover(
        album: AlbumItem,
        config: ExtensionConfig,
    ): Promise<string | null> {
        try {
            const message = album.coverUrl ? Soup.Message.new('GET', album.coverUrl) : null;
            if (!this._session || !message) {
                return null;
            }
            if (config.apiKey.trim()) {
                message
                    .get_request_headers()
                    .append('Authorization', buildJellyfinAuthHeader(config.apiKey));
            }
            const bytes = await sendAndRead(this._session, message, this._cancellable);
            if (!bytes.get_size()) {
                throw new Error('No image bytes to write');
            }
            const targetPath = this._coverPath(album);
            await replaceContents(Gio.File.new_for_path(targetPath), bytes);
            album.cachedCoverPath = targetPath;
            return targetPath;
        } catch (err) {
            if (!this._cancellable.is_cancelled()) {
                console.warn(`[jellyfin-album-wall] Cover fetch failed for ${album.name}: ${err}`);
            }
            return null;
        }
    }
}
