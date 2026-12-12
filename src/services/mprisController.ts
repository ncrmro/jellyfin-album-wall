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
const MPRIS_PLAYER_IFACE = 'org.mpris.MediaPlayer2.Player';

const MPRIS_PLAYER_XML = `
<node>
  <interface name="org.mpris.MediaPlayer2.Player">
    <method name="Next"/>
    <method name="Previous"/>
    <method name="Pause"/>
    <method name="PlayPause"/>
    <method name="Play"/>
    <property name="PlaybackStatus" type="s" access="read"/>
    <property name="Metadata" type="a{sv}" access="read"/>
    <property name="CanGoNext" type="b" access="read"/>
    <property name="CanGoPrevious" type="b" access="read"/>
    <property name="CanPlay" type="b" access="read"/>
    <property name="CanPause" type="b" access="read"/>
  </interface>
</node>
`;

const MprisPlayerProxyWrapper = Gio.DBusProxy.makeProxyWrapper(MPRIS_PLAYER_XML);

interface MprisProxy extends Gio.DBusProxy {
    PlaybackStatus: string | null;
    Metadata: Record<string, GLib.Variant> | null;
    CanGoNext: boolean | null;
    CanGoPrevious: boolean | null;
    CanPlay: boolean | null;
    CanPause: boolean | null;
    NextRemote(callback?: (res: unknown, err: unknown) => void): void;
    PreviousRemote(callback?: (res: unknown, err: unknown) => void): void;
    PlayPauseRemote(callback?: (res: unknown, err: unknown) => void): void;
}

export type PlaybackStateListener = (state: PlaybackState) => void;

export class MprisController {
    private _playerFilter: string;
    private readonly _listener: PlaybackStateListener;
    private readonly _knownBuses = new Set<string>();
    private _activeBusName: string | null = null;
    private _proxy: MprisProxy | null = null;
    private _proxyPropsSignalId = 0;
    private _nameOwnerSignalId = 0;
    private _state: PlaybackState = {...EMPTY_PLAYBACK_STATE};
    private _destroyed = false;

    constructor(playerFilter: string, listener: PlaybackStateListener) {
        this._playerFilter = playerFilter;
        this._listener = listener;
        this._startWatching();
    }

    get state(): PlaybackState {
        return this._state;
    }

    setPlayerFilter(playerFilter: string): void {
        if (this._playerFilter === playerFilter) {
            return;
        }
        this._playerFilter = playerFilter;
        this._reselectPlayer();
    }

    playPause(): void {
        if (!this._proxy) {
            return;
        }
        this._proxy.PlayPauseRemote((_res, err) => {
            if (err) {
                console.warn(`[jellyfin-album-wall] MPRIS PlayPause failed: ${err}`);
            }
        });
    }

    next(): void {
        if (!this._proxy) {
            return;
        }
        this._proxy.NextRemote((_res, err) => {
            if (err) {
                console.warn(`[jellyfin-album-wall] MPRIS Next failed: ${err}`);
            }
        });
    }

    previous(): void {
        if (!this._proxy) {
            return;
        }
        this._proxy.PreviousRemote((_res, err) => {
            if (err) {
                console.warn(`[jellyfin-album-wall] MPRIS Previous failed: ${err}`);
            }
        });
    }

    private _startWatching(): void {
        const bus = Gio.DBus.session;
        this._nameOwnerSignalId = bus.signal_subscribe(
            'org.freedesktop.DBus',
            'org.freedesktop.DBus',
            'NameOwnerChanged',
            '/org/freedesktop/DBus',
            null,
            Gio.DBusSignalFlags.NONE,
            (_conn, _sender, _path, _iface, _signal, params) => {
                if (this._destroyed) {
                    return;
                }
                const [name, oldOwner, newOwner] = params.deepUnpack() as [string, string, string];
                if (!name.startsWith(MPRIS_BUS_PREFIX)) {
                    return;
                }
                if (newOwner) {
                    this._knownBuses.add(name);
                } else if (oldOwner) {
                    this._knownBuses.delete(name);
                }
                this._reselectPlayer();
            },
        );

        bus.call(
            'org.freedesktop.DBus',
            '/org/freedesktop/DBus',
            'org.freedesktop.DBus',
            'ListNames',
            null,
            new GLib.VariantType('(as)'),
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (conn, res) => {
                if (this._destroyed) {
                    return;
                }
                try {
                    if (!conn) {
                        return;
                    }
                    const reply = conn.call_finish(res);
                    const [names] = reply.deepUnpack() as [string[]];
                    for (const name of names) {
                        if (name.startsWith(MPRIS_BUS_PREFIX)) {
                            this._knownBuses.add(name);
                        }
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
            this._updateState({...EMPTY_PLAYBACK_STATE});
            return;
        }

        try {
            const proxy = MprisPlayerProxyWrapper(
                Gio.DBus.session,
                preferred,
                MPRIS_OBJECT_PATH,
                (constructedProxy: Gio.DBusProxy | null, err: unknown) => {
                    if (this._destroyed || this._activeBusName !== preferred) {
                        return;
                    }
                    if (err || !constructedProxy) {
                        console.warn(
                            `[jellyfin-album-wall] Failed to attach MPRIS proxy ${preferred}: ${err}`,
                        );
                        return;
                    }
                    this._proxy = constructedProxy as MprisProxy;
                    this._proxyPropsSignalId = this._proxy.connect('g-properties-changed', () => {
                        this._syncFromProxy();
                    });
                    this._syncFromProxy();
                },
                null,
                Gio.DBusProxyFlags.NONE,
            ) as MprisProxy;
            this._proxy = proxy;
        } catch (err) {
            console.warn(
                `[jellyfin-album-wall] Could not create MPRIS proxy for ${preferred}: ${err}`,
            );
        }
    }

    private _syncFromProxy(): void {
        if (!this._proxy || !this._activeBusName) {
            this._updateState({...EMPTY_PLAYBACK_STATE});
            return;
        }

        const unpackedMeta: Record<string, unknown> = {};
        const rawMeta = this._proxy.Metadata;
        if (rawMeta && typeof rawMeta === 'object') {
            for (const [key, variant] of Object.entries(rawMeta)) {
                try {
                    unpackedMeta[key] =
                        variant instanceof GLib.Variant ? variant.deepUnpack() : variant;
                } catch {
                    // Ignore malformed metadata values from third-party players
                }
            }
        }

        const nextState = parseMprisMetadata(
            this._activeBusName,
            this._proxy.PlaybackStatus,
            unpackedMeta,
            {
                canGoNext: Boolean(this._proxy.CanGoNext),
                canGoPrevious: Boolean(this._proxy.CanGoPrevious),
                canPlay: Boolean(this._proxy.CanPlay),
                canPause: Boolean(this._proxy.CanPause),
            },
        );
        this._updateState(nextState);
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
}

export {MPRIS_PLAYER_IFACE};
