// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';
import {buildGellyPlayAlbumArgv} from '../core/gellyCommand.js';
import type {ExtensionConfig} from '../core/types.js';

/** Runs Gelly's `--play-album` asynchronously, rejecting with stderr on a non-zero exit. */
export function playAlbumWithGelly(albumId: string, config: ExtensionConfig): Promise<void> {
    return new Promise((resolve, reject) => {
        try {
            const argv = buildGellyPlayAlbumArgv(albumId, config);
            const proc = Gio.Subprocess.new(
                argv,
                Gio.SubprocessFlags.STDERR_PIPE | Gio.SubprocessFlags.STDOUT_SILENCE,
            );
            proc.communicate_utf8_async(null, null, (_proc, res) => {
                try {
                    const [, , stderr] = proc.communicate_utf8_finish(res);
                    if (proc.get_successful()) {
                        resolve();
                        return;
                    }
                    const detail = stderr?.trim() || `exit status ${proc.get_exit_status()}`;
                    reject(new Error(`Gelly command failed (${argv.join(' ')}): ${detail}`));
                } catch (err) {
                    reject(err);
                }
            });
        } catch (err) {
            reject(err);
        }
    });
}
