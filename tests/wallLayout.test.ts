import {describe, expect, it} from 'vitest';

import type {AlbumItem} from '../src/core/types.js';
import {
    computeGridGeometry,
    pickInitialTileAlbums,
    pickNextTileRotation,
} from '../src/core/wallLayout.js';

function makeAlbums(count: number): AlbumItem[] {
    return Array.from({length: count}, (_, i) => ({
        id: `alb-${i}`,
        name: `Album ${i}`,
        artist: `Artist ${i}`,
        year: 2020,
        primaryImageTag: `tag-${i}`,
        coverUrl: null,
        cachedCoverPath: null,
    }));
}

describe('wallLayout', () => {
    it('computes centered square tile geometry within monitor bounds', () => {
        const geom = computeGridGeometry(
            {width: 1920, height: 1080, paddingX: 40, paddingTop: 60, paddingBottom: 60},
            6,
            3,
            16,
        );
        expect(geom.columns).toBe(6);
        expect(geom.rows).toBe(3);
        expect(geom.tileSize).toBeGreaterThan(200);
        expect(geom.originX).toBeGreaterThanOrEqual(40);
        expect(geom.originY).toBeGreaterThanOrEqual(60);
        expect(geom.originX + geom.totalWidth).toBeLessThanOrEqual(1920);
        expect(geom.originY + geom.totalHeight).toBeLessThanOrEqual(1080);
    });

    it('fills initial slots and skips hovered or currently playing tiles during rotation', () => {
        const catalog = makeAlbums(8);
        const initial = pickInitialTileAlbums(catalog, 3, () => 0.1);
        expect(initial).toHaveLength(3);

        const hovered = new Set<number>([0]);
        const playingId = initial[1]!.id;

        const next = pickNextTileRotation(catalog, initial, hovered, playingId, () => 0.5);
        expect(next).not.toBeNull();
        expect(next!.slotIndex).toBe(2);
        // Should prefer an album not already visible on screen
        expect(initial.map(a => a.id)).not.toContain(next!.nextAlbum.id);
    });
});
