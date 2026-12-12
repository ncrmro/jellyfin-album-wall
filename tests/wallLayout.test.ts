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
    it('computes full-bleed row-driven Apple mosaic when columns=0', () => {
        const geom = computeGridGeometry({width: 1920, height: 1080}, 0, 5, 0);
        expect(geom.rows).toBe(5);
        expect(geom.tileSize).toBe(216);
        expect(geom.columns).toBe(9);
        expect(geom.totalWidth).toBeGreaterThanOrEqual(1920);
        expect(geom.totalHeight).toBeGreaterThanOrEqual(1080);
        expect(geom.originX).toBeLessThanOrEqual(0);
    });

    it('fills initial slots and skips hovered or currently playing tiles during rotation', () => {
        const catalog = makeAlbums(8);
        const initial = pickInitialTileAlbums(catalog, 3, () => 0.1);
        expect(initial).toHaveLength(3);

        const hovered = new Set<number>([0]);
        const playingId = initial[1]?.id ?? null;

        const next = pickNextTileRotation(catalog, initial, hovered, playingId, () => 0.5);
        expect(next).not.toBeNull();
        expect(next?.slotIndex).toBe(2);
        expect(initial.map(a => a.id)).not.toContain(next?.nextAlbum.id);
    });
});
