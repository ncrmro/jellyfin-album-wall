// SPDX-License-Identifier: GPL-3.0-or-later

export type GellyInstallMode = 'native' | 'flatpak' | 'custom';

export type WallSurfaceMode = 'desktop' | 'screensaver' | 'unlock-dialog';

export interface AlbumItem {
    id: string;
    name: string;
    artist: string;
    year: number | null;
    primaryImageTag: string | null;
    coverUrl: string | null;
    cachedCoverPath: string | null;
}

export interface PlaybackState {
    busName: string | null;
    status: 'Playing' | 'Paused' | 'Stopped';
    title: string | null;
    artist: string | null;
    album: string | null;
    artUrl: string | null;
}

export interface ExtensionConfig {
    serverUrl: string;
    apiKey: string;
    userId: string;
    libraryId: string;
    maxAlbums: number;
    gellyMode: GellyInstallMode;
    gellyCustomCommand: string;
    flatpakAppId: string;
    enableDesktopWall: boolean;
    enableIdleScreensaver: boolean;
    screensaverIdleSeconds: number;
    enableLockScreenWall: boolean;
    columns: number;
    rows: number;
    tileGapPx: number;
    wallOpacity: number;
    rotationIntervalSec: number;
    crossfadeDurationMs: number;
    showNowPlayingBarOnLockScreen: boolean;
    mprisPlayerFilter: string;
}

/** Returns the trimmed string, or null when the value is not a non-empty string. */
export function trimmedOrNull(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
}
