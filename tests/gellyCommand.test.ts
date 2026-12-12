import {describe, expect, it} from 'vitest';

import {buildGellyPlayAlbumArgv, DEFAULT_GELLY_FLATPAK_ID} from '../src/core/gellyCommand.js';

describe('gellyCommand', () => {
    it('builds native gelly --play-album argv', () => {
        expect(buildGellyPlayAlbumArgv('album-42', {gellyMode: 'native'})).toEqual([
            'gelly',
            '--play-album=album-42',
        ]);
    });

    it('builds flatpak run argv with default app ID', () => {
        expect(buildGellyPlayAlbumArgv('album-42', {gellyMode: 'flatpak'})).toEqual([
            'flatpak',
            'run',
            DEFAULT_GELLY_FLATPAK_ID,
            '--play-album=album-42',
        ]);
    });

    it('expands custom command templates and appends flag when placeholder is absent', () => {
        expect(
            buildGellyPlayAlbumArgv('abc123', {
                gellyMode: 'custom',
                gellyCustomCommand: '/usr/local/bin/gelly --play-album={albumId}',
            }),
        ).toEqual(['/usr/local/bin/gelly', '--play-album=abc123']);

        expect(
            buildGellyPlayAlbumArgv('abc123', {
                gellyMode: 'custom',
                gellyCustomCommand: 'my-gelly-wrapper --quiet',
            }),
        ).toEqual(['my-gelly-wrapper', '--quiet', '--play-album=abc123']);
    });

    it('rejects empty or whitespace-containing album IDs', () => {
        expect(() => buildGellyPlayAlbumArgv('', {gellyMode: 'native'})).toThrow();
        expect(() => buildGellyPlayAlbumArgv('bad id', {gellyMode: 'native'})).toThrow();
    });
});
