// SPDX-License-Identifier: GPL-3.0-or-later

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {SETTINGS_KEYS} from './core/config.js';

const GELLY_MODES = ['native', 'flatpak', 'custom'] as const;
const GELLY_MODE_LABELS = [
    'Native binary (gelly --play-album=...)',
    'Flatpak (flatpak run io.m51.Gelly --play-album=...)',
    'Custom command template',
];

function addEntryRow(
    group: Adw.PreferencesGroup,
    settings: Gio.Settings,
    key: string,
    title: string,
    password = false,
): void {
    const row = password
        ? new Adw.PasswordEntryRow({title, text: settings.get_string(key)})
        : new Adw.EntryRow({title, text: settings.get_string(key)});
    settings.bind(key, row, 'text', Gio.SettingsBindFlags.DEFAULT);
    group.add(row);
}

function addSwitchRow(
    group: Adw.PreferencesGroup,
    settings: Gio.Settings,
    key: string,
    title: string,
    subtitle: string,
): void {
    const row = new Adw.SwitchRow({title, subtitle});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    group.add(row);
}

interface SpinRowOptions {
    key: string;
    title: string;
    subtitle?: string;
    lower: number;
    upper: number;
    step: number;
    page?: number;
    digits?: number;
    isDouble?: boolean;
}

function addSpinRow(
    group: Adw.PreferencesGroup,
    settings: Gio.Settings,
    opts: SpinRowOptions,
): void {
    const current = opts.isDouble ? settings.get_double(opts.key) : settings.get_int(opts.key);
    const row = new Adw.SpinRow({
        title: opts.title,
        subtitle: opts.subtitle,
        digits: opts.digits ?? 0,
        adjustment: new Gtk.Adjustment({
            lower: opts.lower,
            upper: opts.upper,
            step_increment: opts.step,
            page_increment: opts.page ?? opts.step,
            value: current,
        }),
    });
    settings.bind(opts.key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    group.add(row);
}

function buildJellyfinGroup(settings: Gio.Settings): Adw.PreferencesGroup {
    const group = new Adw.PreferencesGroup({
        title: 'Jellyfin Server',
        description:
            'Configure your Jellyfin server connection while unlocked. Cached covers are shared with the lock screen.',
    });

    addEntryRow(group, settings, SETTINGS_KEYS.SERVER_URL, 'Server URL');
    addEntryRow(group, settings, SETTINGS_KEYS.USER_ID, 'User ID');
    addEntryRow(group, settings, SETTINGS_KEYS.API_KEY, 'API Key', true);
    addEntryRow(group, settings, SETTINGS_KEYS.LIBRARY_ID, 'Music Library ID (Optional)');
    addSpinRow(group, settings, {
        key: SETTINGS_KEYS.MAX_ALBUMS,
        title: 'Catalog Cache Size',
        subtitle: 'Number of random albums to fetch from Jellyfin',
        lower: 12,
        upper: 500,
        step: 12,
        page: 24,
    });

    return group;
}

function buildPlaybackGroup(settings: Gio.Settings): Adw.PreferencesGroup {
    const group = new Adw.PreferencesGroup({
        title: 'Gelly Playback & MPRIS',
        description:
            'Keep Gelly running and signed into Jellyfin so --play-album starts playback without raising the window.',
    });

    const modeRow = new Adw.ComboRow({
        title: 'Gelly Launch Mode',
        model: Gtk.StringList.new(GELLY_MODE_LABELS),
    });
    const currentMode = settings.get_string(SETTINGS_KEYS.GELLY_MODE);
    const modeIdx = Math.max(0, GELLY_MODES.indexOf(currentMode as (typeof GELLY_MODES)[number]));
    modeRow.set_selected(modeIdx);
    modeRow.connect('notify::selected', () => {
        const selected = GELLY_MODES[modeRow.selected] ?? 'native';
        settings.set_string(SETTINGS_KEYS.GELLY_MODE, selected);
    });
    group.add(modeRow);

    addEntryRow(group, settings, SETTINGS_KEYS.FLATPAK_APP_ID, 'Flatpak Application ID');
    addEntryRow(group, settings, SETTINGS_KEYS.GELLY_CUSTOM_COMMAND, 'Custom Command Template');
    addEntryRow(
        group,
        settings,
        SETTINGS_KEYS.MPRIS_PLAYER_FILTER,
        'Preferred MPRIS Player Filter',
    );

    return group;
}

function buildLayoutGroup(settings: Gio.Settings): Adw.PreferencesGroup {
    const group = new Adw.PreferencesGroup({
        title: 'Album Wall & Surfaces',
        description: 'Control where the interactive album grid appears and how tiles rotate.',
    });

    addSwitchRow(
        group,
        settings,
        SETTINGS_KEYS.ENABLE_DESKTOP_WALL,
        'Desktop Album Wall',
        'Show clickable album covers above the wallpaper and below windows',
    );
    addSwitchRow(
        group,
        settings,
        SETTINGS_KEYS.ENABLE_LOCK_SCREEN_WALL,
        'Lock-Screen Album Wall',
        'Show clickable album covers in unlock-dialog mode while locked',
    );
    addSwitchRow(
        group,
        settings,
        SETTINGS_KEYS.SHOW_NOW_PLAYING_BAR_ON_LOCK_SCREEN,
        'Lock-Screen Transport Bar',
        'Display MPRIS track metadata and Previous / Play-Pause / Next controls',
    );
    addSpinRow(group, settings, {
        key: SETTINGS_KEYS.COLUMNS,
        title: 'Columns (0 = Auto-fill)',
        subtitle: 'Set to 0 to seamlessly fill the monitor width with square tiles',
        lower: 0,
        upper: 16,
        step: 1,
    });
    addSpinRow(group, settings, {
        key: SETTINGS_KEYS.ROWS,
        title: 'Rows',
        lower: 2,
        upper: 10,
        step: 1,
    });
    addSpinRow(group, settings, {
        key: SETTINGS_KEYS.TILE_GAP_PX,
        title: 'Tile Gap (px)',
        lower: 0,
        upper: 64,
        step: 2,
    });
    addSpinRow(group, settings, {
        key: SETTINGS_KEYS.WALL_OPACITY,
        title: 'Wall Opacity',
        lower: 0.2,
        upper: 1.0,
        step: 0.05,
        digits: 2,
        isDouble: true,
    });
    addSpinRow(group, settings, {
        key: SETTINGS_KEYS.ROTATION_INTERVAL_SEC,
        title: 'Rotation Interval (seconds)',
        lower: 1,
        upper: 300,
        step: 1,
    });
    addSpinRow(group, settings, {
        key: SETTINGS_KEYS.CROSSFADE_DURATION_MS,
        title: 'Transition Duration (ms)',
        lower: 0,
        upper: 3000,
        step: 50,
    });

    return group;
}

export default class JellyfinAlbumWallPreferences extends ExtensionPreferences {
    override async fillPreferencesWindow(window: Adw.PreferencesWindow): Promise<void> {
        const settings = this.getSettings();
        window.set_default_size(640, 720);

        const page = new Adw.PreferencesPage({
            title: 'Jellyfin Album Wall',
            icon_name: 'folder-music-symbolic',
        });
        page.add(buildJellyfinGroup(settings));
        page.add(buildPlaybackGroup(settings));
        page.add(buildLayoutGroup(settings));
        window.add(page);
    }
}
