// SPDX-License-Identifier: GPL-3.0-or-later

import type {AlbumItem, PlaybackState} from './types.js';

export const MPRIS_BUS_PREFIX = 'org.mpris.MediaPlayer2.';

export const EMPTY_PLAYBACK_STATE: PlaybackState = {
    busName: null,
    status: 'Stopped',
    title: null,
    artist: null,
    album: null,
    artUrl: null,
    trackId: null,
    canGoNext: false,
    canGoPrevious: false,
    canPlay: false,
    canPause: false,
};

export function selectPreferredMprisBus(busNames: string[], playerFilter = 'gelly'): string | null {
    const mprisNames = busNames.filter(name => name.startsWith(MPRIS_BUS_PREFIX));
    if (mprisNames.length === 0) {
        return null;
    }

    const filter = playerFilter.trim().toLowerCase();
    if (filter) {
        const exactMatch = mprisNames.find(name => name.toLowerCase().includes(filter));
        if (exactMatch) {
            return exactMatch;
        }
    }

    const gellyFallback = mprisNames.find(name => {
        const lower = name.toLowerCase();
        return lower.includes('gelly') || lower.includes('io.m51.gelly');
    });
    if (gellyFallback) {
        return gellyFallback;
    }

    return mprisNames[0] ?? null;
}

export function normalizePlaybackStatus(raw: unknown): PlaybackState['status'] {
    if (raw === 'Playing' || raw === 'Paused' || raw === 'Stopped') {
        return raw;
    }
    return 'Stopped';
}

export function parseMprisMetadata(
    busName: string,
    status: unknown,
    metadata: Record<string, unknown> | null | undefined,
    capabilities?: {
        canGoNext?: boolean;
        canGoPrevious?: boolean;
        canPlay?: boolean;
        canPause?: boolean;
    },
): PlaybackState {
    const meta = metadata ?? {};
    const title =
        typeof meta['xesam:title'] === 'string' && meta['xesam:title'].trim()
            ? meta['xesam:title'].trim()
            : null;

    let artist: string | null = null;
    const rawArtists = meta['xesam:albumArtist'] ?? meta['xesam:artist'];
    if (Array.isArray(rawArtists)) {
        const joined = rawArtists
            .filter(
                (entry): entry is string => typeof entry === 'string' && entry.trim().length > 0,
            )
            .join(', ');
        artist = joined || null;
    } else if (typeof rawArtists === 'string' && rawArtists.trim()) {
        artist = rawArtists.trim();
    }

    const album =
        typeof meta['xesam:album'] === 'string' && meta['xesam:album'].trim()
            ? meta['xesam:album'].trim()
            : null;

    const artUrl =
        typeof meta['mpris:artUrl'] === 'string' && meta['mpris:artUrl'].trim()
            ? meta['mpris:artUrl'].trim()
            : null;

    const trackId =
        typeof meta['mpris:trackid'] === 'string' && meta['mpris:trackid'].trim()
            ? meta['mpris:trackid'].trim()
            : null;

    return {
        busName,
        status: normalizePlaybackStatus(status),
        title,
        artist,
        album,
        artUrl,
        trackId,
        canGoNext: Boolean(capabilities?.canGoNext),
        canGoPrevious: Boolean(capabilities?.canGoPrevious),
        canPlay: Boolean(capabilities?.canPlay),
        canPause: Boolean(capabilities?.canPause),
    };
}

function normalizeMatchText(value: string | null | undefined): string {
    return (value ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

export function findMatchingPlayingAlbumId(
    playback: PlaybackState,
    albums: AlbumItem[],
    lastRequestedAlbumId: string | null = null,
): string | null {
    if (playback.status === 'Stopped') {
        return null;
    }

    if (playback.album) {
        const targetAlbum = normalizeMatchText(playback.album);
        const targetArtist = normalizeMatchText(playback.artist);

        const exactAlbumAndArtist = albums.find(
            item =>
                normalizeMatchText(item.name) === targetAlbum &&
                (!targetArtist || normalizeMatchText(item.artist) === targetArtist),
        );
        if (exactAlbumAndArtist) {
            return exactAlbumAndArtist.id;
        }

        const albumOnly = albums.find(item => normalizeMatchText(item.name) === targetAlbum);
        if (albumOnly) {
            return albumOnly.id;
        }
    }

    if (playback.artUrl) {
        const artMatch = albums.find(item => playback.artUrl?.includes(item.id));
        if (artMatch) {
            return artMatch.id;
        }
    }

    return lastRequestedAlbumId;
}
