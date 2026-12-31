// T019: ukur ukuran berkas, waktu build, waktu generate per ikon untuk semua tema.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const proDir = path.resolve(root, '..', 'caicon-pro', 'generators');
const THEMES = ['garis', 'neon', 'pensil', 'krayon', 'kertas', 'piksel', 'isometrik', 'boneka', 'dot-bulat', 'dot-kotak'];
const STYLES = ['thin', 'light', 'regular', 'bold', 'solid', 'duotone', 'sharp'];
const masters = fs.readdirSync(path.join(root, 'icons', 'master')).filter(f => f.endsWith('.svg'))
  .map(f => ({ name: f.slice(0, -4), svg: fs.readFileSync(path.join(root, 'icons', 'master', f), 'utf8') }));

const rows = [];
for (const theme of THEMES) {
  const file = theme === 'garis' ? path.join(root, 'scripts', 'generators', 'garis.mjs') : path.join(proDir, `${theme}.mjs`);
  const mod = await import(pathToFileURL(file).href);
  const gen = mod.generate;
  const t0 = performance.now();
  let bytes = 0, max = 0, count = 0;
  for (const m of masters) {
    for (const s of STYLES) {
      const out = gen(m.svg, s);
      const b = Buffer.byteLength(out, 'utf8');
      bytes += b; count++; if (b > max) max = b;
    }
  }
  const ms = performance.now() - t0;
  rows.push({
    theme, version: mod.GENERATOR_VERSION || '-', variants: count,
    avgBytes: Math.round(bytes / count), maxBytes: max,
    totalMs: Math.round(ms), msPerIcon: +(ms / masters.length).toFixed(1),
    msPerVariant: +(ms / count).toFixed(2),
  });
}
console.log(JSON.stringify({ masters: masters.length, styles: STYLES.length, rows }, null, 1));
