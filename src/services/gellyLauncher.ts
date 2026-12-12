// SPDX-License-Identifier: GPL-3.0-or-later

import Gio from 'gi://Gio';
import {buildGellyPlayAlbumArgv} from '../core/gellyCommand.js';
import type {ExtensionConfig} from '../core/types.js';

export class GellyLauncher {
    playAlbum(albumId: string, config: ExtensionConfig): Promise<void> {
        const argv = buildGellyPlayAlbumArgv(albumId, {
            mode: config.gellyMode,
            flatpakAppId: config.flatpakAppId,
            customCommand: config.gellyCustomCommand,
        });

        return new Promise((resolve, reject) => {
            try {
                const subprocess = Gio.Subprocess.new(
                    argv,
                    Gio.SubprocessFlags.STDERR_PIPE | Gio.SubprocessFlags.STDOUT_SILENCE,
                );
                subprocess.communicate_utf8_async(null, null, (proc, res) => {
                    try {
                        if (!proc) {
                            reject(new Error('Gelly subprocess handle missing'));
                            return;
                        }
                        const [, , stderr] = proc.communicate_utf8_finish(res);
                        if (!proc.get_successful()) {
                            const detail =
                                stderr?.trim() || `exit status ${proc.get_exit_status()}`;
                            reject(
                                new Error(`Gelly command failed (${argv.join(' ')}): ${detail}`),
                            );
                            return;
                        }
                        resolve();
                    } catch (err) {
                        reject(err);
                    }
                });
            } catch (err) {
                reject(err);
            }
        });
    }
}
