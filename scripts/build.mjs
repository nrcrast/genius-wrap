// Usage: node scripts/build.mjs [--watch]   Set VERSION=X.Y.Z for a release build.
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { DEV_VERSION, stampVersion } from './version.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

export async function build({ version = DEV_VERSION, outDir = join(root, 'dist'), watch = false } = {}) {
  const source = JSON.parse(await readFile(join(root, 'static/manifest.json'), 'utf8'));
  const manifest = stampVersion(source, version);

  await rm(outDir, { recursive: true, force: true });
  await cp(join(root, 'static'), outDir, {
    recursive: true,
    filter: (path) => !path.endsWith('.DS_Store'),
  });
  await writeFile(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  const options = {
    entryPoints: {
      background: join(root, 'src/background.ts'),
      viewer: join(root, 'src/viewer-entry.ts'),
    },
    outdir: outDir,
    bundle: true,
    format: 'iife',
    target: 'chrome120',
    charset: 'utf8',
    loader: { '.css': 'text' },
    logLevel: 'warning',
  };
  if (watch) await (await esbuild.context(options)).watch();
  else await esbuild.build(options);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const watch = process.argv.includes('--watch');
  await build({ version: process.env.VERSION || undefined, watch });
  console.log(watch ? 'Watching src/ for changes...' : 'Built dist/');
}
