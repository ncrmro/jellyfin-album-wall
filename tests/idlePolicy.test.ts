import {describe, expect, it} from 'vitest';

import {resolveScreensaverIdleMs, resolveTransitionMs} from '../src/core/idlePolicy.js';

describe('idlePolicy', () => {
    it('follows native GNOME idle-delay and screensaver activation when delay is 0', () => {
        expect(
            resolveScreensaverIdleMs(
                {enableIdleScreensaver: true, screensaverIdleSeconds: 0},
                {sessionIdleDelaySec: 300, screensaverIdleEnabled: true},
            ),
        ).toBe(300_000);

        expect(
            resolveScreensaverIdleMs(
                {enableIdleScreensaver: true, screensaverIdleSeconds: 0},
                {sessionIdleDelaySec: 300, screensaverIdleEnabled: false},
            ),
        ).toBeNull();

        expect(
            resolveScreensaverIdleMs(
                {enableIdleScreensaver: true, screensaverIdleSeconds: 0},
                {sessionIdleDelaySec: 0, screensaverIdleEnabled: true},
            ),
        ).toBeNull();
    });

    it('uses explicit custom delay when configured and returns null when disabled', () => {
        expect(
            resolveScreensaverIdleMs(
                {enableIdleScreensaver: true, screensaverIdleSeconds: 45},
                {sessionIdleDelaySec: 0, screensaverIdleEnabled: false},
            ),
        ).toBe(45_000);

        expect(
            resolveScreensaverIdleMs(
                {enableIdleScreensaver: false, screensaverIdleSeconds: 45},
                {sessionIdleDelaySec: 300, screensaverIdleEnabled: true},
            ),
        ).toBeNull();
    });

    it('respects native GNOME enable-animations toggle', () => {
        expect(resolveTransitionMs(550, true)).toBe(550);
        expect(resolveTransitionMs(550, false)).toBe(0);
    });
});
