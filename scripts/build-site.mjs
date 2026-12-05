// Builds the GitHub Pages site into _site/: docs/ page + the ESM build + geo.json + banner.
import { cpSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '_site');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'data'), { recursive: true });
mkdirSync(join(out, 'assets'), { recursive: true });
cpSync(join(root, 'docs'), out, { recursive: true });
copyFileSync(join(root, 'dist/index.mjs'), join(out, 'nid-validator.mjs'));
copyFileSync(join(root, 'data/geo.json'), join(out, 'data/geo.json'));
copyFileSync(join(root, 'assets/banner.png'), join(out, 'assets/banner.png'));
console.log('site built in _site/');
