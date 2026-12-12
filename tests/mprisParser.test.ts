import {describe, expect, it} from 'vitest';

import type {AlbumItem} from '../src/core/types.js';
import {
    findMatchingPlayingAlbumId,
    parseMprisMetadata,
    selectPreferredMprisBus,
} from '../src/core/mprisParser.js';

const sampleAlbums: AlbumItem[] = [
    {
        id: 'alb-1',
        name: 'Random Access Memories',
        artist: 'Daft Punk',
        year: 2013,
        primaryImageTag: 't1',
        coverUrl: null,
        cachedCoverPath: null,
    },
    {
        id: 'alb-2',
        name: 'In Rainbows',
        artist: 'Radiohead',
        year: 2007,
        primaryImageTag: 't2',
        coverUrl: null,
        cachedCoverPath: null,
    },
];

describe('mprisParser', () => {
    it('prefers Gelly bus name over other MPRIS players', () => {
        const chosen = selectPreferredMprisBus(
            [
                'org.mpris.MediaPlayer2.firefox.instance123',
                'org.mpris.MediaPlayer2.io.m51.Gelly',
                'org.mpris.MediaPlayer2.spotify',
            ],
            'gelly',
        );
        expect(chosen).toBe('org.mpris.MediaPlayer2.io.m51.Gelly');
    });

    it('parses MPRIS metadata and capabilities', () => {
        const state = parseMprisMetadata(
            'org.mpris.MediaPlayer2.gelly',
            'Playing',
            {
                'xesam:title': 'Instant Crush',
                'xesam:artist': ['Daft Punk', 'Julian Casablancas'],
                'xesam:albumArtist': ['Daft Punk'],
                'xesam:album': 'Random Access Memories',
                'mpris:artUrl': 'file:///tmp/art.jpg',
            },
            {canGoNext: true, canGoPrevious: true, canPlay: true, canPause: true},
        );
        expect(state).toMatchObject({
            status: 'Playing',
            title: 'Instant Crush',
            artist: 'Daft Punk',
            album: 'Random Access Memories',
            canGoNext: true,
        });
    });

    it('matches currently playing album against the catalog', () => {
        const state = parseMprisMetadata('org.mpris.MediaPlayer2.gelly', 'Playing', {
            'xesam:album': 'In Rainbows',
            'xesam:artist': ['Radiohead'],
        });
        expect(findMatchingPlayingAlbumId(state, sampleAlbums)).toBe('alb-2');

        const stopped = parseMprisMetadata('org.mpris.MediaPlayer2.gelly', 'Stopped', {
            'xesam:album': 'In Rainbows',
        });
        expect(findMatchingPlayingAlbumId(stopped, sampleAlbums, 'alb-2')).toBeNull();
    });
});
