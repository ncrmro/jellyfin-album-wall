// SPDX-License-Identifier: GPL-3.0-or-later

import type {AlbumItem, GridGeometry} from './types.js';

export interface GridBounds {
    width: number;
    height: number;
    paddingX?: number;
    paddingTop?: number;
    paddingBottom?: number;
}

/**
 * Computes a full-bleed Apple iTunes Artwork style square mosaic.
 *
 * When `requestedColumns <= 0` (the default), tile size is derived from `requestedRows`
 * and enough columns are generated to cover 100% of the monitor width edge-to-edge
 * (centered, bleeding slightly past the edges when the aspect ratio isn't an exact multiple).
 */
export function computeGridGeometry(
    bounds: GridBounds,
    requestedColumns: number,
    requestedRows: number,
    requestedGap: number,
): GridGeometry {
    const rows = Math.max(1, Math.min(10, Math.floor(requestedRows)));
    const gap = Math.max(0, Math.min(64, Math.floor(requestedGap)));

    const padX = Math.max(0, bounds.paddingX ?? 0);
    const padTop = Math.max(0, bounds.paddingTop ?? 0);
    const padBottom = Math.max(0, bounds.paddingBottom ?? 0);

    const availW = Math.max(64, bounds.width - padX * 2);
    const availH = Math.max(64, bounds.height - padTop - padBottom);

    let columns: number;
    let tileSize: number;

    if (requestedColumns <= 0) {
        // Row-driven full-bleed mosaic (Apple iTunes Artwork default)
        tileSize = Math.max(48, Math.ceil((availH - gap * (rows - 1)) / rows));
        columns = Math.max(1, Math.ceil((availW + gap) / (tileSize + gap)));
    } else {
        columns = Math.max(1, Math.min(16, Math.floor(requestedColumns)));
        const coverTileW = Math.ceil((availW - gap * (columns - 1)) / columns);
        const coverTileH = Math.ceil((availH - gap * (rows - 1)) / rows);
        tileSize = Math.max(48, Math.max(coverTileW, coverTileH));
    }

    const totalWidth = tileSize * columns + gap * (columns - 1);
    const totalHeight = tileSize * rows + gap * (rows - 1);

    const originX = Math.floor((bounds.width - totalWidth) / 2);
    const originY = Math.floor(padTop + (availH - totalHeight) / 2);

    return {
        columns,
        rows,
        tileSize,
        gap,
        originX,
        originY,
        totalWidth,
        totalHeight,
    };
}

export function shuffleCopy<T>(items: readonly T[], rng: () => number = Math.random): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const current = copy[i];
        const target = copy[j];
        if (current !== undefined && target !== undefined) {
            copy[i] = target;
            copy[j] = current;
        }
    }
    return copy;
}

export function pickInitialTileAlbums(
    catalog: readonly AlbumItem[],
    slotCount: number,
    rng: () => number = Math.random,
): AlbumItem[] {
    if (catalog.length === 0 || slotCount <= 0) {
        return [];
    }
    const shuffled = shuffleCopy(catalog, rng);
    const result: AlbumItem[] = [];
    for (let i = 0; i < slotCount; i++) {
        const item = shuffled[i % shuffled.length];
        if (item) {
            result.push(item);
        }
    }
    return result;
}

export interface RotationCandidate {
    slotIndex: number;
    nextAlbum: AlbumItem;
}

export function pickNextTileRotation(
    catalog: readonly AlbumItem[],
    currentSlots: readonly (AlbumItem | null)[],
    hoveredSlots: ReadonlySet<number>,
    playingAlbumId: string | null,
    rng: () => number = Math.random,
): RotationCandidate | null {
    if (catalog.length <= 1 || currentSlots.length === 0) {
        return null;
    }

    const eligibleSlots: number[] = [];
    for (let i = 0; i < currentSlots.length; i++) {
        if (hoveredSlots.has(i)) {
            continue;
        }
        const current = currentSlots[i];
        if (current && playingAlbumId && current.id === playingAlbumId) {
            continue;
        }
        eligibleSlots.push(i);
    }

    if (eligibleSlots.length === 0) {
        return null;
    }

    const slotIndex = eligibleSlots[Math.floor(rng() * eligibleSlots.length)];
    if (slotIndex === undefined) {
        return null;
    }
    const currentAlbum = currentSlots[slotIndex];

    const visibleIds = new Set<string>();
    for (const item of currentSlots) {
        if (item) {
            visibleIds.add(item.id);
        }
    }

    const offscreenCandidates = catalog.filter(item => !visibleIds.has(item.id));
    const pool =
        offscreenCandidates.length > 0
            ? offscreenCandidates
            : catalog.filter(item => item.id !== currentAlbum?.id);

    const nextAlbum = pool[Math.floor(rng() * pool.length)];
    if (!nextAlbum) {
        return null;
    }
    return {slotIndex, nextAlbum};
}
