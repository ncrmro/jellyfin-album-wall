// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {
    EMPTY_PLAYBACK_STATE,
    MPRIS_BUS_PREFIX,
    parseMprisMetadata,
    selectPreferredMprisBus,
} from '../core/mprisParser.js';
import type {PlaybackState} from '../core/types.js';

const MPRIS_OBJECT_PATH = '/org/mpris/MediaPlayer2';
const DBUS_NAME = 'org.freedesktop.DBus';
const DBUS_PATH = '/org/freedesktop/DBus';

const MprisPlayerProxy = Gio.DBusProxy.makeProxyWrapper(`
<node>
  <interface name="org.mpris.MediaPlayer2.Player">
    <method name="Next"/>
    <method name="Previous"/>
    <method name="PlayPause"/>
    <property name="PlaybackStatus" type="s" access="read"/>
    <property name="Metadata" type="a{sv}" access="read"/>
  </interface>
</node>`);

type TransportMethod = 'Next' | 'Previous' | 'PlayPause';
type RemoteCall = (callback: (res: unknown, err: unknown) => void) => void;

interface MprisProxy extends Gio.DBusProxy {
    PlaybackStatus: string | null;
    Metadata: Record<string, GLib.Variant> | null;
    NextRemote: RemoteCall;
    PreviousRemote: RemoteCall;
    PlayPauseRemote: RemoteCall;
}

function unpackMetadata(raw: Record<string, GLib.Variant> | null): Record<string, unknown> {
    const unpacked: Record<string, unknown> = {};
    for (const [key, variant] of Object.entries(raw ?? {})) {
        try {
            unpacked[key] = variant instanceof GLib.Variant ? variant.deepUnpack() : variant;
        } catch {
            // Ignore malformed metadata values from third-party players
        }
    }
    return unpacked;
}

/** Watches session-bus MPRIS players, follows the preferred one and reports its state. */
export class MprisController {
    private _playerFilter: string;
    private readonly _listener: (state: PlaybackState) => void;
    private readonly _knownBuses = new Set<string>();
    private _activeBusName: string | null = null;
    private _proxy: MprisProxy | null = null;
    private _proxyPropsSignalId = 0;
    private _nameOwnerSignalId = 0;
    private _state: PlaybackState = EMPTY_PLAYBACK_STATE;
    private _destroyed = false;

    constructor(playerFilter: string, listener: (state: PlaybackState) => void) {
        this._playerFilter = playerFilter;
        this._listener = listener;
        this._startWatching();
    }

    get state(): PlaybackState {
        return this._state;
    }

    setPlayerFilter(playerFilter: string): void {
        if (this._playerFilter !== playerFilter) {
            this._playerFilter = playerFilter;
            this._reselectPlayer();
        }
    }

    playPause(): void {
        this._call('PlayPause');
    }

    next(): void {
        this._call('Next');
    }

    previous(): void {
        this._call('Previous');
    }

    destroy(): void {
        this._destroyed = true;
        this._detachProxy();
        if (this._nameOwnerSignalId) {
            Gio.DBus.session.signal_unsubscribe(this._nameOwnerSignalId);
            this._nameOwnerSignalId = 0;
        }
        this._knownBuses.clear();
        this._activeBusName = null;
    }

    private _call(method: TransportMethod): void {
        this._proxy?.[`${method}Remote`]((_res, err) => {
            if (err) {
                console.warn(`[jellyfin-album-wall] MPRIS ${method} failed: ${err}`);
            }
        });
    }

    private _trackBus(name: string, present: boolean): void {
        if (!name.startsWith(MPRIS_BUS_PREFIX)) {
            return;
        }
        if (present) {
            this._knownBuses.add(name);
        } else {
            this._knownBuses.delete(name);
        }
    }

    private _startWatching(): void {
        const bus = Gio.DBus.session;
        this._nameOwnerSignalId = bus.signal_subscribe(
            DBUS_NAME,
            DBUS_NAME,
            'NameOwnerChanged',
            DBUS_PATH,
            null,
            Gio.DBusSignalFlags.NONE,
            (_conn, _sender, _path, _iface, _signal, params) => {
                const [name, , newOwner] = params.deepUnpack() as [string, string, string];
                if (!this._destroyed && name.startsWith(MPRIS_BUS_PREFIX)) {
                    this._trackBus(name, Boolean(newOwner));
                    this._reselectPlayer();
                }
            },
        );

        bus.call(
            DBUS_NAME,
            DBUS_PATH,
            DBUS_NAME,
            'ListNames',
            null,
            new GLib.VariantType('(as)'),
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (_conn, res) => {
                if (this._destroyed) {
                    return;
                }
                try {
                    const [names] = bus.call_finish(res).deepUnpack() as [string[]];
                    for (const name of names) {
                        this._trackBus(name, true);
                    }
                    this._reselectPlayer();
                } catch (err) {
                    console.warn(`[jellyfin-album-wall] Failed to list D-Bus names: ${err}`);
                }
            },
        );
    }

    private _reselectPlayer(): void {
        const preferred = selectPreferredMprisBus([...this._knownBuses], this._playerFilter);
        if (preferred === this._activeBusName) {
            return;
        }
        this._detachProxy();
        this._activeBusName = preferred;
        if (!preferred) {
            this._updateState(EMPTY_PLAYBACK_STATE);
            return;
        }

        try {
            MprisPlayerProxy(
                Gio.DBus.session,
                preferred,
                MPRIS_OBJECT_PATH,
                (proxy: Gio.DBusProxy | null, err: unknown) => {
                    if (this._destroyed || this._activeBusName !== preferred) {
                        return;
                    }
                    if (err || !proxy) {
                        console.warn(
                            `[jellyfin-album-wall] Failed to attach MPRIS proxy ${preferred}: ${err}`,
                        );
                        return;
                    }
                    this._proxy = proxy as MprisProxy;
                    this._proxyPropsSignalId = proxy.connect('g-properties-changed', () =>
                        this._syncFromProxy(),
                    );
                    this._syncFromProxy();
                },
                null,
                Gio.DBusProxyFlags.NONE,
            );
        } catch (err) {
            console.warn(
                `[jellyfin-album-wall] Could not create MPRIS proxy for ${preferred}: ${err}`,
            );
        }
    }

    private _syncFromProxy(): void {
        if (!this._proxy || !this._activeBusName) {
            this._updateState(EMPTY_PLAYBACK_STATE);
            return;
        }
        this._updateState(
            parseMprisMetadata(
                this._activeBusName,
                this._proxy.PlaybackStatus,
                unpackMetadata(this._proxy.Metadata),
            ),
        );
    }

    private _updateState(nextState: PlaybackState): void {
        this._state = nextState;
        this._listener(nextState);
    }

    private _detachProxy(): void {
        if (this._proxy && this._proxyPropsSignalId) {
            this._proxy.disconnect(this._proxyPropsSignalId);
        }
        this._proxyPropsSignalId = 0;
        this._proxy = null;
    }
}
