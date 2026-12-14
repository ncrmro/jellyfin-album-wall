// SPDX-License-Identifier: GPL-3.0-or-later

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const GELLY_MODES = ['native', 'flatpak', 'custom'];
const GELLY_MODE_LABELS = [
    'Native binary (gelly --play-album=...)',
    'Flatpak (flatpak run io.m51.Gelly --play-album=...)',
    'Custom command template',
];

type Group = Adw.PreferencesGroup;

function bindRow(group: Group, settings: Gio.Settings, key: string, row: Gtk.Widget, prop: string) {
    settings.bind(key, row, prop, Gio.SettingsBindFlags.DEFAULT);
    group.add(row);
}

function addEntryRow(
    group: Group,
    settings: Gio.Settings,
    key: string,
    title: string,
    password = false,
) {
    const RowClass = password ? Adw.PasswordEntryRow : Adw.EntryRow;
    bindRow(group, settings, key, new RowClass({title}), 'text');
}

function addSwitchRow(
    group: Group,
    settings: Gio.Settings,
    key: string,
    title: string,
    subtitle: string,
) {
    bindRow(group, settings, key, new Adw.SwitchRow({title, subtitle}), 'active');
}

interface SpinRowOptions {
    title: string;
    subtitle?: string;
    lower: number;
    upper: number;
    step: number;
    page?: number;
    /** Non-zero for `d` (double) settings keys. */
    digits?: number;
}

function addSpinRow(group: Group, settings: Gio.Settings, key: string, opts: SpinRowOptions) {
    const row = new Adw.SpinRow({
        title: opts.title,
        subtitle: opts.subtitle,
        digits: opts.digits ?? 0,
        adjustment: new Gtk.Adjustment({
            lower: opts.lower,
            upper: opts.upper,
            step_increment: opts.step,
            page_increment: opts.page ?? opts.step,
            value: opts.digits ? settings.get_double(key) : settings.get_int(key),
        }),
    });
    bindRow(group, settings, key, row, 'value');
}

function buildJellyfinGroup(settings: Gio.Settings): Group {
    const group = new Adw.PreferencesGroup({
        title: 'Jellyfin Server',
        description:
            'Configure your Jellyfin server connection while unlocked. Cached covers are shared with the lock screen.',
    });
    addEntryRow(group, settings, 'server-url', 'Server URL');
    addEntryRow(group, settings, 'user-id', 'User ID');
    addEntryRow(group, settings, 'api-key', 'API Key', true);
    addEntryRow(group, settings, 'library-id', 'Music Library ID (Optional)');
    addSpinRow(group, settings, 'max-albums', {
        title: 'Catalog Cache Size',
        subtitle: 'Number of random albums to fetch from Jellyfin',
        lower: 12,
        upper: 500,
        step: 12,
        page: 24,
    });
    return group;
}

function buildPlaybackGroup(settings: Gio.Settings): Group {
    const group = new Adw.PreferencesGroup({
        title: 'Gelly Playback & MPRIS',
        description:
            'Keep Gelly running and signed into Jellyfin so --play-album starts playback without raising the window.',
    });

    const modeRow = new Adw.ComboRow({
        title: 'Gelly Launch Mode',
        model: Gtk.StringList.new(GELLY_MODE_LABELS),
    });
    modeRow.set_selected(Math.max(0, GELLY_MODES.indexOf(settings.get_string('gelly-mode'))));
    modeRow.connect('notify::selected', () => {
        settings.set_string('gelly-mode', GELLY_MODES[modeRow.selected] ?? 'native');
    });
    group.add(modeRow);

    addEntryRow(group, settings, 'flatpak-app-id', 'Flatpak Application ID');
    addEntryRow(group, settings, 'gelly-custom-command', 'Custom Command Template');
    addEntryRow(group, settings, 'mpris-player-filter', 'Preferred MPRIS Player Filter');
    return group;
}

function buildSurfacesGroup(settings: Gio.Settings): Group {
    const group = new Adw.PreferencesGroup({
        title: 'Surfaces & Native GNOME Integration',
        description:
            'Keep your normal desktop wallpaper by leaving Desktop Album Wall off. Idle screensaver follows GNOME Power → Screen Blank when delay is 0.',
    });
    addSwitchRow(
        group,
        settings,
        'enable-desktop-wall',
        'Desktop Album Wall',
        'Replace the desktop background layer (turn off to keep your normal wallpaper)',
    );
    addSwitchRow(
        group,
        settings,
        'enable-idle-screensaver',
        'Idle Screensaver',
        'Show the interactive album wall over windows when idle; press any key to dismiss',
    );
    addSpinRow(group, settings, 'screensaver-idle-seconds', {
        title: 'Screensaver Idle Delay (seconds)',
        subtitle: '0 = follow native GNOME Screen Blank (org.gnome.desktop.session idle-delay)',
        lower: 0,
        upper: 3600,
        step: 15,
        page: 60,
    });
    addSwitchRow(
        group,
        settings,
        'enable-lock-screen-wall',
        'Lock-Screen Album Wall',
        'Show clickable album covers in unlock-dialog mode while locked',
    );
    addSwitchRow(
        group,
        settings,
        'show-now-playing-bar-on-lock-screen',
        'Screensaver & Lock-Screen Transport Bar',
        'Display MPRIS track metadata and Previous / Play-Pause / Next controls',
    );
    return group;
}

function buildLayoutGroup(settings: Gio.Settings): Group {
    const group = new Adw.PreferencesGroup({
        title: 'Grid & Animation',
        description:
            'Tile layout and flip cadence (animations automatically disable when GNOME Enable Animations is off).',
    });
    addSpinRow(group, settings, 'columns', {
        title: 'Columns (0 = Auto-fill)',
        subtitle: 'Set to 0 to seamlessly fill the monitor width with square tiles',
        lower: 0,
        upper: 16,
        step: 1,
    });
    addSpinRow(group, settings, 'rows', {title: 'Rows', lower: 2, upper: 10, step: 1});
    addSpinRow(group, settings, 'tile-gap-px', {
        title: 'Tile Gap (px)',
        lower: 0,
        upper: 64,
        step: 2,
    });
    addSpinRow(group, settings, 'wall-opacity', {
        title: 'Wall Opacity',
        lower: 0.2,
        upper: 1.0,
        step: 0.05,
        digits: 2,
    });
    addSpinRow(group, settings, 'rotation-interval-sec', {
        title: 'Rotation Interval (seconds)',
        lower: 1,
        upper: 300,
        step: 1,
    });
    addSpinRow(group, settings, 'crossfade-duration-ms', {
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
        page.add(buildSurfacesGroup(settings));
        page.add(buildLayoutGroup(settings));
        window.add(page);
    }
}
