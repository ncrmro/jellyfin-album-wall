// SPDX-License-Identifier: GPL-3.0-or-later

import type Gio from 'gi://Gio';

import type {ExtensionConfig, GellyInstallMode} from './types.js';

function parseGellyMode(raw: string): GellyInstallMode {
    return raw === 'flatpak' || raw === 'custom' ? raw : 'native';
}

export function readExtensionConfig(settings: Gio.Settings): ExtensionConfig {
    const str = (key: string) => settings.get_string(key);
    const int = (key: string) => settings.get_int(key);
    const bool = (key: string) => settings.get_boolean(key);
    return {
        serverUrl: str('server-url'),
        apiKey: str('api-key'),
        userId: str('user-id'),
        libraryId: str('library-id'),
        maxAlbums: int('max-albums'),
        gellyMode: parseGellyMode(str('gelly-mode')),
        gellyCustomCommand: str('gelly-custom-command'),
        flatpakAppId: str('flatpak-app-id'),
        enableDesktopWall: bool('enable-desktop-wall'),
        enableIdleScreensaver: bool('enable-idle-screensaver'),
        screensaverIdleSeconds: int('screensaver-idle-seconds'),
        enableLockScreenWall: bool('enable-lock-screen-wall'),
        columns: int('columns'),
        rows: int('rows'),
        tileGapPx: int('tile-gap-px'),
        wallOpacity: settings.get_double('wall-opacity'),
        rotationIntervalSec: int('rotation-interval-sec'),
        crossfadeDurationMs: int('crossfade-duration-ms'),
        showNowPlayingBarOnLockScreen: bool('show-now-playing-bar-on-lock-screen'),
        mprisPlayerFilter: str('mpris-player-filter'),
    };
}
