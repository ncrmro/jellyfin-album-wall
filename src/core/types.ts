// SPDX-License-Identifier: GPL-3.0-or-later

export type GellyInstallMode = 'native' | 'flatpak' | 'custom';

export type WallSurfaceMode = 'desktop' | 'unlock-dialog';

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
    trackId: string | null;
    canGoNext: boolean;
    canGoPrevious: boolean;
    canPlay: boolean;
    canPause: boolean;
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

export interface GridGeometry {
    columns: number;
    rows: number;
    tileSize: number;
    gap: number;
    originX: number;
    originY: number;
    totalWidth: number;
    totalHeight: number;
}
