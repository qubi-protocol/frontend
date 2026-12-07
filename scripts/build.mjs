import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
const assets = resolve(dist, 'assets');
const staticPaths = [
  'index.html', 'demo', 'developers', 'assets', 'evidence',
  'styles.css', 'config.mjs', 'lab.js', 'journal.mjs',
];

const { outputFiles } = await build({
  absWorkingDir: root,
  entryPoints: ['src/mission.jsx'],
  outfile: resolve(assets, 'mission.js'),
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'esm',
  jsx: 'automatic',
  target: 'es2022',
  define: { 'process.env.NODE_ENV': '"production"' },
  write: false,
});

if (!outputFiles.some((file) => file.path === resolve(assets, 'mission.css'))) {
  throw new Error('The mission entry point must import its stylesheet.');
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await Promise.all(staticPaths.map((path) => cp(resolve(root, path), resolve(dist, path), {
  recursive: true,
  filter: (source) => !basename(source).startsWith('.'),
})));
await Promise.all(outputFiles.map((file) => writeFile(file.path, file.contents)));

console.log('Built dist/');
