// check-treeshake.mjs — bukti T032: aset hasil `vite build` hanya memuat ikon yang diimpor.
// Jalankan setelah `npm run build`: node check-treeshake.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(HERE, 'dist', 'assets');
const MASTER = path.resolve(HERE, '..', '..', '..', 'icons', 'master');
const IMPORTED = ['bell', 'home', 'wallet'];

const jsFiles = fs.readdirSync(DIST).filter((f) => f.endsWith('.js'));
if (jsFiles.length === 0) {
  console.error('tidak ada aset .js di dist/assets — jalankan npm run build dulu');
  process.exit(1);
}
const bundle = jsFiles.map((f) => fs.readFileSync(path.join(DIST, f), 'utf8')).join('\n');
const names = fs
  .readdirSync(MASTER)
  .filter((f) => f.endsWith('.svg'))
  .map((f) => f.slice(0, -4))
  .sort();

const marker = (name) => bundle.split(`"data-icon":\`${name}\``).length - 1;
const present = names.filter((n) => marker(n) > 0);
const absent = names.filter((n) => marker(n) === 0);
const rawHits = (word) => bundle.split(word).length - 1;

console.log(`aset: ${jsFiles.map((f) => `dist/assets/${f}`).join(', ')} (${bundle.length} byte)`);
console.log(`data-icon di bundel (${present.length}): ${present.map((n) => `${n}=${marker(n)}`).join(', ')}`);
console.log(`tanpa data-icon (${absent.length}): ${absent.join(' ')}`);
console.log(`kata 'receipt' di bundel: ${rawHits('receipt')}, 'settings': ${rawHits('settings')}`);

const expected = [...IMPORTED].sort();
if (JSON.stringify(present) !== JSON.stringify(expected)) {
  console.error(`GAGAL: ikon di bundel ${present.join(',')} != yang diimpor ${expected.join(',')}`);
  process.exit(1);
}
if (rawHits('receipt') !== 0 || rawHits('settings') !== 0) {
  console.error('GAGAL: ikon yang tidak diimpor ditemukan di bundel');
  process.exit(1);
}
console.log('OK: tree-shaking terbukti — hanya 3 ikon yang diimpor ada di bundel.');
