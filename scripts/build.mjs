import {execFileSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, readdirSync, rmSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');

function findGlibCompileSchemas() {
    try {
        execFileSync('glib-compile-schemas', ['--version'], {stdio: 'ignore'});
        return 'glib-compile-schemas';
    } catch {
        // Fallback for NixOS where glib-compile-schemas lives in glib-dev in /nix/store
    }

    if (existsSync('/nix/store')) {
        try {
            const entries = readdirSync('/nix/store')
                .filter(name => name.includes('glib-') && name.endsWith('-dev'))
                .sort()
                .reverse();
            for (const entry of entries) {
                const candidate = path.join('/nix/store', entry, 'bin', 'glib-compile-schemas');
                if (existsSync(candidate)) {
                    return candidate;
                }
            }
        } catch {
            // Ignore store scan issues
        }
    }
    return null;
}

rmSync(distDir, {recursive: true, force: true});
mkdirSync(distDir, {recursive: true});

const tscBin = path.join(rootDir, 'node_modules', '.bin', 'tsc');
execFileSync(tscBin, ['-p', path.join(rootDir, 'tsconfig.json')], {
    cwd: rootDir,
    stdio: 'inherit',
});

cpSync(path.join(rootDir, 'metadata.json'), path.join(distDir, 'metadata.json'));
cpSync(path.join(rootDir, 'stylesheet.css'), path.join(distDir, 'stylesheet.css'));
cpSync(path.join(rootDir, 'schemas'), path.join(distDir, 'schemas'), {recursive: true});

const compiler = findGlibCompileSchemas();
if (compiler) {
    execFileSync(compiler, ['--strict', path.join(distDir, 'schemas')], {
        stdio: 'inherit',
    });
    console.log(`[build] Compiled GSettings schema with ${compiler}`);
} else {
    console.warn(
        '[build] Warning: glib-compile-schemas not found; install glib dev tools to compile schemas.',
    );
}

console.log(`[build] Built GNOME Shell extension in ${distDir}`);
