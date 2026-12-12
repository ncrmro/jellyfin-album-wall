import {describe, expect, it} from 'vitest';

import {
    buildAlbumCoverUrl,
    buildAlbumsRequestUrl,
    buildCacheFileName,
    buildJellyfinAuthHeader,
    normalizeServerUrl,
    parseJellyfinAlbumsResponse,
} from '../src/core/jellyfinProtocol.js';

describe('jellyfinProtocol', () => {
    it('normalizes trailing slashes on server URLs', () => {
        expect(normalizeServerUrl('https://jf.example.com///')).toBe('https://jf.example.com');
    });

    it('builds MediaBrowser Authorization header', () => {
        const header = buildJellyfinAuthHeader('secret-token');
        expect(header).toContain('MediaBrowser ');
        expect(header).toContain('Token="secret-token"');
    });

    it('builds album query URL with optional library filter and clamped limit', () => {
        const url = buildAlbumsRequestUrl({
            serverUrl: 'https://jf.example.com/',
            apiKey: 'abc',
            userId: 'user-123',
            libraryId: 'music-lib-1',
            maxAlbums: 999,
        });
        expect(url).toContain('https://jf.example.com/Users/user-123/Items?');
        expect(url).toContain('IncludeItemTypes=MusicAlbum');
        expect(url).toContain('Limit=500');
        expect(url).toContain('ParentId=music-lib-1');
    });

    it('parses Jellyfin album items and constructs cover URLs', () => {
        const albums = parseJellyfinAlbumsResponse(
            {
                Items: [
                    {
                        Id: 'alb-1',
                        Name: 'Discovery',
                        AlbumArtist: 'Daft Punk',
                        ProductionYear: 2001,
                        ImageTags: {Primary: 'tag123'},
                    },
                    {
                        Id: 'alb-2',
                        Name: 'No Art Album',
                        Artists: ['Boards of Canada'],
                    },
                    {
                        Name: 'Missing ID should be skipped',
                    },
                ],
            },
            'https://jf.example.com/',
            512,
        );

        expect(albums).toHaveLength(2);
        expect(albums[0]).toMatchObject({
            id: 'alb-1',
            name: 'Discovery',
            artist: 'Daft Punk',
            year: 2001,
            primaryImageTag: 'tag123',
            coverUrl:
                'https://jf.example.com/Items/alb-1/Images/Primary?tag=tag123&fillWidth=512&fillHeight=512&quality=90',
        });
        expect(albums[1]).toMatchObject({
            id: 'alb-2',
            artist: 'Boards of Canada',
            coverUrl: null,
        });
    });

    it('builds safe cache filenames and handles missing tags', () => {
        expect(buildAlbumCoverUrl('https://jf.example.com', 'alb-1', null)).toBeNull();
        expect(buildCacheFileName('alb/1:2', 'tag+abc')).toBe('alb_1_2-tag_abc.img');
    });
});
