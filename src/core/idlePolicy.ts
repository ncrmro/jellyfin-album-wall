// SPDX-License-Identifier: GPL-3.0-or-later

import type {ExtensionConfig} from './types.js';

export interface GnomeNativeSnapshot {
    sessionIdleDelaySec: number;
    screensaverIdleEnabled: boolean;
    enableAnimations: boolean;
}

/**
 * Resolves the idle screensaver delay in milliseconds.
 * When `screensaverIdleSeconds === 0`, follows GNOME's native
 * `org.gnome.desktop.session idle-delay` and `org.gnome.desktop.screensaver idle-activation-enabled`.
 */
export function resolveScreensaverIdleMs(
    config: Pick<ExtensionConfig, 'enableIdleScreensaver' | 'screensaverIdleSeconds'>,
    native: Pick<GnomeNativeSnapshot, 'sessionIdleDelaySec' | 'screensaverIdleEnabled'>,
): number | null {
    if (!config.enableIdleScreensaver) {
        return null;
    }
    if (config.screensaverIdleSeconds > 0) {
        return config.screensaverIdleSeconds * 1000;
    }
    if (!native.screensaverIdleEnabled || native.sessionIdleDelaySec <= 0) {
        return null;
    }
    return native.sessionIdleDelaySec * 1000;
}

/** Respects GNOME's native `org.gnome.desktop.interface enable-animations`. */
export function resolveTransitionMs(
    crossfadeDurationMs: number,
    enableAnimations: boolean,
): number {
    return enableAnimations ? Math.max(0, crossfadeDurationMs) : 0;
}
