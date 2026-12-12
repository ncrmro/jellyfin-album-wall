// SPDX-License-Identifier: GPL-3.0-or-later

import type Gio from 'gi://Gio';

import type {ExtensionConfig, GellyInstallMode} from './types.js';

export const SETTINGS_KEYS = {
    SERVER_URL: 'server-url',
    API_KEY: 'api-key',
    USER_ID: 'user-id',
    LIBRARY_ID: 'library-id',
    MAX_ALBUMS: 'max-albums',
    GELLY_MODE: 'gelly-mode',
    GELLY_CUSTOM_COMMAND: 'gelly-custom-command',
    FLATPAK_APP_ID: 'flatpak-app-id',
    ENABLE_DESKTOP_WALL: 'enable-desktop-wall',
    ENABLE_LOCK_SCREEN_WALL: 'enable-lock-screen-wall',
    COLUMNS: 'columns',
    ROWS: 'rows',
    TILE_GAP_PX: 'tile-gap-px',
    WALL_OPACITY: 'wall-opacity',
    ROTATION_INTERVAL_SEC: 'rotation-interval-sec',
    CROSSFADE_DURATION_MS: 'crossfade-duration-ms',
    SHOW_NOW_PLAYING_BAR_ON_LOCK_SCREEN: 'show-now-playing-bar-on-lock-screen',
    MPRIS_PLAYER_FILTER: 'mpris-player-filter',
} as const;

function parseGellyMode(raw: string): GellyInstallMode {
    if (raw === 'flatpak' || raw === 'custom') {
        return raw;
    }
    return 'native';
}

export function readExtensionConfig(settings: Gio.Settings): ExtensionConfig {
    return {
        serverUrl: settings.get_string(SETTINGS_KEYS.SERVER_URL),
        apiKey: settings.get_string(SETTINGS_KEYS.API_KEY),
        userId: settings.get_string(SETTINGS_KEYS.USER_ID),
        libraryId: settings.get_string(SETTINGS_KEYS.LIBRARY_ID),
        maxAlbums: settings.get_int(SETTINGS_KEYS.MAX_ALBUMS),
        gellyMode: parseGellyMode(settings.get_string(SETTINGS_KEYS.GELLY_MODE)),
        gellyCustomCommand: settings.get_string(SETTINGS_KEYS.GELLY_CUSTOM_COMMAND),
        flatpakAppId: settings.get_string(SETTINGS_KEYS.FLATPAK_APP_ID),
        enableDesktopWall: settings.get_boolean(SETTINGS_KEYS.ENABLE_DESKTOP_WALL),
        enableLockScreenWall: settings.get_boolean(SETTINGS_KEYS.ENABLE_LOCK_SCREEN_WALL),
        columns: settings.get_int(SETTINGS_KEYS.COLUMNS),
        rows: settings.get_int(SETTINGS_KEYS.ROWS),
        tileGapPx: settings.get_int(SETTINGS_KEYS.TILE_GAP_PX),
        wallOpacity: settings.get_double(SETTINGS_KEYS.WALL_OPACITY),
        rotationIntervalSec: settings.get_int(SETTINGS_KEYS.ROTATION_INTERVAL_SEC),
        crossfadeDurationMs: settings.get_int(SETTINGS_KEYS.CROSSFADE_DURATION_MS),
        showNowPlayingBarOnLockScreen: settings.get_boolean(
            SETTINGS_KEYS.SHOW_NOW_PLAYING_BAR_ON_LOCK_SCREEN,
        ),
        mprisPlayerFilter: settings.get_string(SETTINGS_KEYS.MPRIS_PLAYER_FILTER),
    };
}
