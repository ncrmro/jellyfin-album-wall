// SPDX-License-Identifier: GPL-3.0-or-later

import type {AlbumItem} from './types.js';

export interface JellyfinConnectionParams {
    serverUrl: string;
    apiKey: string;
    userId: string;
    libraryId?: string;
    maxAlbums?: number;
}

export interface JellyfinRawItem {
    Id?: unknown;
    Name?: unknown;
    AlbumArtist?: unknown;
    Artists?: unknown;
    ProductionYear?: unknown;
    ImageTags?: {
        Primary?: unknown;
    } | null;
}

export interface JellyfinItemsResponse {
    Items?: JellyfinRawItem[];
    TotalRecordCount?: number;
}

export function normalizeServerUrl(rawUrl: string): string {
    return rawUrl.trim().replace(/\/+$/, '');
}

export function buildJellyfinAuthHeader(
    apiKey: string,
    clientName = 'GnomeJellyfinAlbumWall',
    deviceName = 'GNOME Shell',
    deviceId = 'gnome-jellyfin-album-wall',
    version = '0.1.0',
): string {
    const escapedToken = apiKey.trim().replace(/"/g, '');
    return `MediaBrowser Client="${clientName}", Device="${deviceName}", DeviceId="${deviceId}", Version="${version}", Token="${escapedToken}"`;
}

export function buildAlbumsRequestUrl(params: JellyfinConnectionParams): string {
    const base = normalizeServerUrl(params.serverUrl);
    if (!base) {
        throw new Error('Jellyfin server URL is required');
    }
    const userId = params.userId.trim();
    if (!userId) {
        throw new Error('Jellyfin user ID is required');
    }

    const limit = Math.max(1, Math.min(500, Math.floor(params.maxAlbums ?? 120)));
    const query: string[] = [
        'IncludeItemTypes=MusicAlbum',
        'Recursive=true',
        'SortBy=Random',
        `Limit=${limit}`,
        'Fields=PrimaryImageAspectRatio,ProductionYear,Artists,AlbumArtist',
        'ImageTypeLimit=1',
        'EnableImageTypes=Primary',
    ];

    const libraryId = params.libraryId?.trim();
    if (libraryId) {
        query.push(`ParentId=${encodeURIComponent(libraryId)}`);
    }

    return `${base}/Users/${encodeURIComponent(userId)}/Items?${query.join('&')}`;
}

export function buildAlbumCoverUrl(
    serverUrl: string,
    albumId: string,
    imageTag: string | null,
    maxWidth = 512,
): string | null {
    const base = normalizeServerUrl(serverUrl);
    if (!base || !albumId || !imageTag) {
        return null;
    }
    const width = Math.max(128, Math.min(1024, Math.floor(maxWidth)));
    return (
        `${base}/Items/${encodeURIComponent(albumId)}/Images/Primary` +
        `?tag=${encodeURIComponent(imageTag)}&fillWidth=${width}&fillHeight=${width}&quality=90`
    );
}

function extractAlbumArtist(raw: JellyfinRawItem): string {
    if (typeof raw.AlbumArtist === 'string' && raw.AlbumArtist.trim()) {
        return raw.AlbumArtist.trim();
    }
    if (Array.isArray(raw.Artists)) {
        const firstArtist = raw.Artists.find(
            (entry): entry is string => typeof entry === 'string' && entry.trim().length > 0,
        );
        if (firstArtist) {
            return firstArtist.trim();
        }
    }
    return 'Unknown Artist';
}

function extractPrimaryImageTag(raw: JellyfinRawItem): string | null {
    const primary = raw.ImageTags?.Primary;
    return typeof primary === 'string' && primary.trim() ? primary.trim() : null;
}

function parseJellyfinAlbumItem(
    raw: JellyfinRawItem,
    serverUrl: string,
    maxCoverWidth: number,
): AlbumItem | null {
    if (typeof raw?.Id !== 'string' || !raw.Id.trim()) {
        return null;
    }
    const id = raw.Id.trim();
    const name =
        typeof raw.Name === 'string' && raw.Name.trim() ? raw.Name.trim() : 'Unknown Album';
    const year =
        typeof raw.ProductionYear === 'number' && Number.isFinite(raw.ProductionYear)
            ? raw.ProductionYear
            : null;
    const primaryImageTag = extractPrimaryImageTag(raw);

    return {
        id,
        name,
        artist: extractAlbumArtist(raw),
        year,
        primaryImageTag,
        coverUrl: buildAlbumCoverUrl(serverUrl, id, primaryImageTag, maxCoverWidth),
        cachedCoverPath: null,
    };
}

export function parseJellyfinAlbumsResponse(
    payload: JellyfinItemsResponse,
    serverUrl: string,
    maxCoverWidth = 512,
): AlbumItem[] {
    if (!payload || !Array.isArray(payload.Items)) {
        return [];
    }

    const albums: AlbumItem[] = [];
    for (const raw of payload.Items) {
        const parsed = parseJellyfinAlbumItem(raw, serverUrl, maxCoverWidth);
        if (parsed) {
            albums.push(parsed);
        }
    }
    return albums;
}

export function buildCacheFileName(albumId: string, imageTag: string | null): string {
    const safeId = albumId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeTag = (imageTag ?? 'primary').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
    return `${safeId}-${safeTag}.img`;
}
