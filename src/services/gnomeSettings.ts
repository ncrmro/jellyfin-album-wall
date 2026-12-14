// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';

import type {GnomeNativeSnapshot} from '../core/idlePolicy.js';

/** Watches native GNOME desktop settings for idle timeout, screensaver activation, and animations. */
export class GnomeNativeSettings {
    private readonly _session: Gio.Settings;
    private readonly _screensaver: Gio.Settings;
    private readonly _interface: Gio.Settings;
    private readonly _signals: Array<[Gio.Settings, number]> = [];

    constructor(onChanged: () => void) {
        this._session = new Gio.Settings({schema_id: 'org.gnome.desktop.session'});
        this._screensaver = new Gio.Settings({schema_id: 'org.gnome.desktop.screensaver'});
        this._interface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});

        this._signals.push(
            [this._session, this._session.connect('changed::idle-delay', onChanged)],
            [
                this._screensaver,
                this._screensaver.connect('changed::idle-activation-enabled', onChanged),
            ],
            [this._interface, this._interface.connect('changed::enable-animations', onChanged)],
        );
    }

    read(): GnomeNativeSnapshot {
        return {
            sessionIdleDelaySec: this._session.get_uint('idle-delay'),
            screensaverIdleEnabled: this._screensaver.get_boolean('idle-activation-enabled'),
            enableAnimations: this._interface.get_boolean('enable-animations'),
        };
    }

    destroy(): void {
        for (const [settings, id] of this._signals) {
            settings.disconnect(id);
        }
        this._signals.length = 0;
    }
}
