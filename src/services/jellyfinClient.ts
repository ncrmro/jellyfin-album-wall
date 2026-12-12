import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';

import type {AlbumItem, ExtensionConfig} from '../core/types.js';
import {
    buildAlbumsRequestUrl,
    buildCacheFileName,
    buildJellyfinAuthHeader,
    parseJellyfinAlbumsResponse,
    type JellyfinItemsResponse,
} from '../core/jellyfinProtocol.js';

const CACHE_SUBDIR = 'gnome-jellyfin-album-wall';
const CATALOG_CACHE_FILE = 'catalog.json';

function readBytesAsync(
    session: Soup.Session,
    message: Soup.Message,
    cancellable: Gio.Cancellable | null,
): Promise<GLib.Bytes> {
    return new Promise((resolve, reject) => {
        session.send_and_read_async(
            message,
            GLib.PRIORITY_DEFAULT,
            cancellable,
            (sess, res) => {
                try {
                    const bytes = sess?.send_and_read_finish(res);
                    if (!bytes) {
                        reject(new Error('Empty HTTP response from Jellyfin'));
                        return;
                    }
                    const status = message.get_status();
                    if (status < 200 || status >= 300) {
                        reject(new Error(`Jellyfin HTTP ${status}: ${message.get_reason_phrase()}`));
                        return;
                    }
                    resolve(bytes);
                } catch (err) {
                    reject(err);
                }
            },
        );
    });
}

function writeFileBytesAsync(file: Gio.File, bytes: GLib.Bytes): Promise<void> {
    return new Promise((resolve, reject) => {
        const data = bytes.get_data();
        if (!data) {
            reject(new Error('No image bytes to write'));
            return;
        }
        file.replace_contents_bytes_async(
            bytes,
            null,
            false,
            Gio.FileCreateFlags.REPLACE_DESTINATION,
            null,
            (f, res) => {
                try {
                    f?.replace_contents_finish(res);
                    resolve();
                } catch (err) {
                    reject(err);
                }
            },
        );
    });
}

export class JellyfinClient {
    private _session: Soup.Session | null;
    private _cancellable: Gio.Cancellable;
    private _cacheDirPath: string;
    private _inFlightCovers = new Map<string, Promise<string | null>>();

    constructor() {
        this._session = new Soup.Session({timeout: 15});
        this._cancellable = new Gio.Cancellable();
        this._cacheDirPath = GLib.build_filenamev([GLib.get_user_cache_dir(), CACHE_SUBDIR]);
        GLib.mkdir_with_parents(this._cacheDirPath, 0o755);
    }

    get cacheDirPath(): string {
        return this._cacheDirPath;
    }

    isConfigured(config: ExtensionConfig): boolean {
        return Boolean(
            config.serverUrl.trim() &&
            config.apiKey.trim() &&
            config.userId.trim(),
        );
    }

    loadCachedCatalog(): AlbumItem[] {
        const catalogPath = GLib.build_filenamev([this._cacheDirPath, CATALOG_CACHE_FILE]);
        const file = Gio.File.new_for_path(catalogPath);
        if (!file.query_exists(null)) {
            return [];
        }
        try {
            const [ok, rawBytes] = file.load_contents(null);
            if (!ok || !rawBytes) {
                return [];
            }
            const decoded = new TextDecoder('utf-8').decode(rawBytes);
            const parsed = JSON.parse(decoded) as AlbumItem[];
            if (!Array.isArray(parsed)) {
                return [];
            }
            return parsed.map(album => ({
                ...album,
                cachedCoverPath: this._resolveExistingCoverPath(album),
            }));
        } catch (err) {
            console.warn(`[jellyfin-album-wall] Failed to read cached catalog: ${err}`);
            return [];
        }
    }

    private _saveCatalogCache(albums: AlbumItem[]): void {
        const catalogPath = GLib.build_filenamev([this._cacheDirPath, CATALOG_CACHE_FILE]);
        const file = Gio.File.new_for_path(catalogPath);
        try {
            const encoded = new TextEncoder().encode(JSON.stringify(albums));
            file.replace_contents(
                encoded,
                null,
                false,
                Gio.FileCreateFlags.REPLACE_DESTINATION,
                null,
            );
        } catch (err) {
            console.warn(`[jellyfin-album-wall] Failed to persist catalog cache: ${err}`);
        }
    }

    private _resolveExistingCoverPath(album: AlbumItem): string | null {
        if (album.cachedCoverPath) {
            const explicitFile = Gio.File.new_for_path(album.cachedCoverPath);
            if (explicitFile.query_exists(null)) {
                return album.cachedCoverPath;
            }
        }
        const targetPath = GLib.build_filenamev([
            this._cacheDirPath,
            buildCacheFileName(album.id, album.primaryImageTag),
        ]);
        const file = Gio.File.new_for_path(targetPath);
        return file.query_exists(null) ? targetPath : null;
    }

    async fetchAlbums(config: ExtensionConfig): Promise<AlbumItem[]> {
        if (!this._session) {
            throw new Error('JellyfinClient has been destroyed');
        }
        if (!this.isConfigured(config)) {
            return [];
        }

        const url = buildAlbumsRequestUrl({
            serverUrl: config.serverUrl,
            apiKey: config.apiKey,
            userId: config.userId,
            libraryId: config.libraryId,
            maxAlbums: config.maxAlbums,
        });

        const message = Soup.Message.new('GET', url);
        if (!message) {
            throw new Error(`Invalid Jellyfin URL: ${url}`);
        }
        const headers = message.get_request_headers();
        headers.append('Authorization', buildJellyfinAuthHeader(config.apiKey));
        headers.append('Accept', 'application/json');

        const bytes = await readBytesAsync(this._session, message, this._cancellable);
        const data = bytes.get_data();
        const jsonText = data ? new TextDecoder('utf-8').decode(data) : '{}';
        const payload = JSON.parse(jsonText) as JellyfinItemsResponse;

        const albums = parseJellyfinAlbumsResponse(payload, config.serverUrl, 512).map(album => ({
            ...album,
            cachedCoverPath: this._resolveExistingCoverPath(album),
        }));

        this._saveCatalogCache(albums);
        return albums;
    }

    async ensureCoverCached(album: AlbumItem, config: ExtensionConfig): Promise<string | null> {
        const existing = this._resolveExistingCoverPath(album);
        if (existing) {
            album.cachedCoverPath = existing;
            return existing;
        }
        if (!album.coverUrl || !this._session) {
            return null;
        }

        const cacheKey = `${album.id}:${album.primaryImageTag ?? 'primary'}`;
        const pending = this._inFlightCovers.get(cacheKey);
        if (pending) {
            return pending;
        }

        const downloadPromise = this._downloadCover(album, config)
            .finally(() => {
                this._inFlightCovers.delete(cacheKey);
            });
        this._inFlightCovers.set(cacheKey, downloadPromise);
        return downloadPromise;
    }

    private async _downloadCover(album: AlbumItem, config: ExtensionConfig): Promise<string | null> {
        if (!this._session || !album.coverUrl) {
            return null;
        }
        const targetPath = GLib.build_filenamev([
            this._cacheDirPath,
            buildCacheFileName(album.id, album.primaryImageTag),
        ]);
        const targetFile = Gio.File.new_for_path(targetPath);

        try {
            const message = Soup.Message.new('GET', album.coverUrl);
            if (!message) {
                return null;
            }
            if (config.apiKey.trim()) {
                message
                    .get_request_headers()
                    .append('Authorization', buildJellyfinAuthHeader(config.apiKey));
            }
            const bytes = await readBytesAsync(this._session, message, this._cancellable);
            await writeFileBytesAsync(targetFile, bytes);
            album.cachedCoverPath = targetPath;
            return targetPath;
        } catch (err) {
            if (!this._cancellable.is_cancelled()) {
                console.warn(`[jellyfin-album-wall] Cover fetch failed for ${album.name}: ${err}`);
            }
            return null;
        }
    }

    destroy(): void {
        this._cancellable.cancel();
        this._inFlightCovers.clear();
        this._session?.abort();
        this._session = null;
    }
}
