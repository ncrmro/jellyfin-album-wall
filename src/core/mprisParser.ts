// SPDX-License-Identifier: GPL-3.0-or-later

import {type AlbumItem, type PlaybackState, trimmedOrNull} from './types.js';

export const MPRIS_BUS_PREFIX = 'org.mpris.MediaPlayer2.';

export const EMPTY_PLAYBACK_STATE: Readonly<PlaybackState> = {
    busName: null,
    status: 'Stopped',
    title: null,
    artist: null,
    album: null,
    artUrl: null,
};

/** Prefers a bus matching `playerFilter`, then any Gelly bus, then the first MPRIS player. */
export function selectPreferredMprisBus(busNames: string[], playerFilter = 'gelly'): string | null {
    const mprisNames = busNames.filter(name => name.startsWith(MPRIS_BUS_PREFIX));
    const filter = playerFilter.trim().toLowerCase();
    const matching = (needle: string) =>
        needle ? mprisNames.find(name => name.toLowerCase().includes(needle)) : undefined;
    return matching(filter) ?? matching('gelly') ?? mprisNames[0] ?? null;
}

function parseArtist(raw: unknown): string | null {
    if (Array.isArray(raw)) {
        return raw.map(trimmedOrNull).filter(Boolean).join(', ') || null;
    }
    return trimmedOrNull(raw);
}

export function parseMprisMetadata(
    busName: string,
    status: unknown,
    metadata: Record<string, unknown> | null | undefined,
): PlaybackState {
    const meta = metadata ?? {};
    return {
        busName,
        status: status === 'Playing' || status === 'Paused' ? status : 'Stopped',
        title: trimmedOrNull(meta['xesam:title']),
        artist: parseArtist(meta['xesam:albumArtist'] ?? meta['xesam:artist']),
        album: trimmedOrNull(meta['xesam:album']),
        artUrl: trimmedOrNull(meta['mpris:artUrl']),
    };
}

function normalizeMatchText(value: string | null | undefined): string {
    return (value ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function findAlbumByMetadata(playback: PlaybackState, albums: AlbumItem[]): AlbumItem | undefined {
    const targetAlbum = normalizeMatchText(playback.album);
    const targetArtist = normalizeMatchText(playback.artist);
    const sameAlbum = albums.filter(item => normalizeMatchText(item.name) === targetAlbum);
    return (
        sameAlbum.find(item => !targetArtist || normalizeMatchText(item.artist) === targetArtist) ??
        sameAlbum[0]
    );
}

export function findMatchingPlayingAlbumId(
    playback: PlaybackState,
    albums: AlbumItem[],
    lastRequestedAlbumId: string | null = null,
): string | null {
    if (playback.status === 'Stopped') {
        return null;
    }
    const byMetadata = playback.album ? findAlbumByMetadata(playback, albums) : undefined;
    const artUrl = playback.artUrl;
    const byArt = artUrl ? albums.find(item => artUrl.includes(item.id)) : undefined;
    return (byMetadata ?? byArt)?.id ?? lastRequestedAlbumId;
}
