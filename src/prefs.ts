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

export default class JellyfinAlbumWallPreferences extends ExtensionPreferences {
    override async fillPreferencesWindow(window: Adw.PreferencesWindow): Promise<void> {
        const settings = this.getSettings();
        window.set_default_size(640, 720);

        const page = new Adw.PreferencesPage({
            title: 'Jellyfin Album Wall',
            icon_name: 'folder-music-symbolic',
        });
        window.add(page);

        // --- Jellyfin Library ---
        const jellyfinGroup = new Adw.PreferencesGroup({
            title: 'Jellyfin Server',
            description:
                'Configure your Jellyfin server connection while unlocked. Cached covers are shared with the lock screen.',
        });
        page.add(jellyfinGroup);

        const serverUrlRow = new Adw.EntryRow({
            title: 'Server URL',
            text: settings.get_string(SETTINGS_KEYS.SERVER_URL),
        });
        settings.bind(
            SETTINGS_KEYS.SERVER_URL,
            serverUrlRow,
            'text',
            Gio.SettingsBindFlags.DEFAULT,
        );
        jellyfinGroup.add(serverUrlRow);

        const userIdRow = new Adw.EntryRow({
            title: 'User ID',
            text: settings.get_string(SETTINGS_KEYS.USER_ID),
        });
        settings.bind(SETTINGS_KEYS.USER_ID, userIdRow, 'text', Gio.SettingsBindFlags.DEFAULT);
        jellyfinGroup.add(userIdRow);

        const apiKeyRow = new Adw.PasswordEntryRow({
            title: 'API Key',
            text: settings.get_string(SETTINGS_KEYS.API_KEY),
        });
        settings.bind(SETTINGS_KEYS.API_KEY, apiKeyRow, 'text', Gio.SettingsBindFlags.DEFAULT);
        jellyfinGroup.add(apiKeyRow);

        const libraryIdRow = new Adw.EntryRow({
            title: 'Music Library ID (Optional)',
            text: settings.get_string(SETTINGS_KEYS.LIBRARY_ID),
        });
        settings.bind(
            SETTINGS_KEYS.LIBRARY_ID,
            libraryIdRow,
            'text',
            Gio.SettingsBindFlags.DEFAULT,
        );
        jellyfinGroup.add(libraryIdRow);

        const maxAlbumsRow = new Adw.SpinRow({
            title: 'Catalog Cache Size',
            subtitle: 'Number of random albums to fetch from Jellyfin',
            adjustment: new Gtk.Adjustment({
                lower: 12,
                upper: 500,
                step_increment: 12,
                page_increment: 24,
                value: settings.get_int(SETTINGS_KEYS.MAX_ALBUMS),
            }),
        });
        settings.bind(
            SETTINGS_KEYS.MAX_ALBUMS,
            maxAlbumsRow,
            'value',
            Gio.SettingsBindFlags.DEFAULT,
        );
        jellyfinGroup.add(maxAlbumsRow);

        // --- Gelly & MPRIS ---
        const playbackGroup = new Adw.PreferencesGroup({
            title: 'Gelly Playback & MPRIS',
            description:
                'Keep Gelly running and signed into Jellyfin so --play-album starts playback without raising the window.',
        });
        page.add(playbackGroup);

        const modeRow = new Adw.ComboRow({
            title: 'Gelly Launch Mode',
            model: Gtk.StringList.new(GELLY_MODE_LABELS),
        });
        const currentMode = settings.get_string(SETTINGS_KEYS.GELLY_MODE);
        const modeIdx = Math.max(
            0,
            GELLY_MODES.indexOf(currentMode as (typeof GELLY_MODES)[number]),
        );
        modeRow.set_selected(modeIdx);
        modeRow.connect('notify::selected', () => {
            const selected = GELLY_MODES[modeRow.selected] ?? 'native';
            settings.set_string(SETTINGS_KEYS.GELLY_MODE, selected);
        });
        playbackGroup.add(modeRow);

        const flatpakIdRow = new Adw.EntryRow({
            title: 'Flatpak Application ID',
            text: settings.get_string(SETTINGS_KEYS.FLATPAK_APP_ID),
        });
        settings.bind(
            SETTINGS_KEYS.FLATPAK_APP_ID,
            flatpakIdRow,
            'text',
            Gio.SettingsBindFlags.DEFAULT,
        );
        playbackGroup.add(flatpakIdRow);

        const customCmdRow = new Adw.EntryRow({
            title: 'Custom Command Template',
            text: settings.get_string(SETTINGS_KEYS.GELLY_CUSTOM_COMMAND),
        });
        settings.bind(
            SETTINGS_KEYS.GELLY_CUSTOM_COMMAND,
            customCmdRow,
            'text',
            Gio.SettingsBindFlags.DEFAULT,
        );
        playbackGroup.add(customCmdRow);

        const mprisFilterRow = new Adw.EntryRow({
            title: 'Preferred MPRIS Player Filter',
            text: settings.get_string(SETTINGS_KEYS.MPRIS_PLAYER_FILTER),
        });
        settings.bind(
            SETTINGS_KEYS.MPRIS_PLAYER_FILTER,
            mprisFilterRow,
            'text',
            Gio.SettingsBindFlags.DEFAULT,
        );
        playbackGroup.add(mprisFilterRow);

        // --- Surfaces & Layout ---
        const layoutGroup = new Adw.PreferencesGroup({
            title: 'Album Wall & Surfaces',
            description: 'Control where the interactive album grid appears and how tiles rotate.',
        });
        page.add(layoutGroup);

        const desktopSwitch = new Adw.SwitchRow({
            title: 'Desktop Album Wall',
            subtitle: 'Show clickable album covers above the wallpaper and below windows',
        });
        settings.bind(
            SETTINGS_KEYS.ENABLE_DESKTOP_WALL,
            desktopSwitch,
            'active',
            Gio.SettingsBindFlags.DEFAULT,
        );
        layoutGroup.add(desktopSwitch);

        const lockSwitch = new Adw.SwitchRow({
            title: 'Lock-Screen Album Wall',
            subtitle: 'Show clickable album covers in unlock-dialog mode while locked',
        });
        settings.bind(
            SETTINGS_KEYS.ENABLE_LOCK_SCREEN_WALL,
            lockSwitch,
            'active',
            Gio.SettingsBindFlags.DEFAULT,
        );
        layoutGroup.add(lockSwitch);

        const lockBarSwitch = new Adw.SwitchRow({
            title: 'Lock-Screen Transport Bar',
            subtitle: 'Display MPRIS track metadata and Previous / Play-Pause / Next controls',
        });
        settings.bind(
            SETTINGS_KEYS.SHOW_NOW_PLAYING_BAR_ON_LOCK_SCREEN,
            lockBarSwitch,
            'active',
            Gio.SettingsBindFlags.DEFAULT,
        );
        layoutGroup.add(lockBarSwitch);

        const columnsRow = new Adw.SpinRow({
            title: 'Columns (0 = Auto-fill)',
            subtitle: 'Set to 0 to seamlessly fill the monitor width with square tiles',
            adjustment: new Gtk.Adjustment({
                lower: 0,
                upper: 16,
                step_increment: 1,
                value: settings.get_int(SETTINGS_KEYS.COLUMNS),
            }),
        });
        settings.bind(SETTINGS_KEYS.COLUMNS, columnsRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        layoutGroup.add(columnsRow);

        const rowsRow = new Adw.SpinRow({
            title: 'Rows',
            adjustment: new Gtk.Adjustment({
                lower: 2,
                upper: 10,
                step_increment: 1,
                value: settings.get_int(SETTINGS_KEYS.ROWS),
            }),
        });
        settings.bind(SETTINGS_KEYS.ROWS, rowsRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        layoutGroup.add(rowsRow);

        const gapRow = new Adw.SpinRow({
            title: 'Tile Gap (px)',
            adjustment: new Gtk.Adjustment({
                lower: 0,
                upper: 64,
                step_increment: 2,
                value: settings.get_int(SETTINGS_KEYS.TILE_GAP_PX),
            }),
        });
        settings.bind(SETTINGS_KEYS.TILE_GAP_PX, gapRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        layoutGroup.add(gapRow);

        const opacityRow = new Adw.SpinRow({
            title: 'Wall Opacity',
            digits: 2,
            adjustment: new Gtk.Adjustment({
                lower: 0.2,
                upper: 1.0,
                step_increment: 0.05,
                value: settings.get_double(SETTINGS_KEYS.WALL_OPACITY),
            }),
        });
        settings.bind(
            SETTINGS_KEYS.WALL_OPACITY,
            opacityRow,
            'value',
            Gio.SettingsBindFlags.DEFAULT,
        );
        layoutGroup.add(opacityRow);

        const intervalRow = new Adw.SpinRow({
            title: 'Rotation Interval (seconds)',
            adjustment: new Gtk.Adjustment({
                lower: 3,
                upper: 300,
                step_increment: 1,
                value: settings.get_int(SETTINGS_KEYS.ROTATION_INTERVAL_SEC),
            }),
        });
        settings.bind(
            SETTINGS_KEYS.ROTATION_INTERVAL_SEC,
            intervalRow,
            'value',
            Gio.SettingsBindFlags.DEFAULT,
        );
        layoutGroup.add(intervalRow);

        const crossfadeRow = new Adw.SpinRow({
            title: 'Crossfade Duration (ms)',
            adjustment: new Gtk.Adjustment({
                lower: 0,
                upper: 3000,
                step_increment: 50,
                value: settings.get_int(SETTINGS_KEYS.CROSSFADE_DURATION_MS),
            }),
        });
        settings.bind(
            SETTINGS_KEYS.CROSSFADE_DURATION_MS,
            crossfadeRow,
            'value',
            Gio.SettingsBindFlags.DEFAULT,
        );
        layoutGroup.add(crossfadeRow);
    }
}
