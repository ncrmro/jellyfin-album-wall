// SPDX-License-Identifier: GPL-3.0-or-later

import type {GellyInstallMode} from './types.js';

export interface GellyCommandOptions {
    mode: GellyInstallMode;
    flatpakAppId?: string;
    customCommand?: string;
}

export const DEFAULT_GELLY_FLATPAK_ID = 'io.m51.Gelly';

export function sanitizeAlbumId(albumId: string): string {
    const trimmed = albumId.trim();
    if (!trimmed) {
        throw new Error('Album ID cannot be empty');
    }
    if (/[\s\0\r\n]/.test(trimmed)) {
        throw new Error(`Invalid album ID: ${albumId}`);
    }
    return trimmed;
}

export function buildGellyPlayAlbumArgv(albumId: string, options: GellyCommandOptions): string[] {
    const cleanId = sanitizeAlbumId(albumId);
    const playArg = `--play-album=${cleanId}`;

    if (options.mode === 'flatpak') {
        const appId = options.flatpakAppId?.trim() || DEFAULT_GELLY_FLATPAK_ID;
        return ['flatpak', 'run', appId, playArg];
    }

    if (options.mode === 'custom') {
        const template = options.customCommand?.trim();
        if (!template) {
            return ['gelly', playArg];
        }
        const tokens = template.split(/\s+/).filter(Boolean);
        let replaced = false;
        const expanded = tokens.map(token => {
            if (token.includes('{albumId}')) {
                replaced = true;
                return token.replaceAll('{albumId}', cleanId);
            }
            return token;
        });
        if (!replaced) {
            expanded.push(playArg);
        }
        return expanded;
    }

    return ['gelly', playArg];
}
