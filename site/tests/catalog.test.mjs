// Unit tests for catalog data + pure catalog helpers (no browser needed).
// Run from site/: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  THEMES,
  STYLES,
  filterIcons,
  matchesQuery,
  computeWindow,
  hasVariant,
  variantUrl,
  variantCount
} from '../src/lib/catalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const icons = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'icons.json'), 'utf8'));

test('icons.json: 2450 nama katalog, semua tersedia sesuai master, field wajib lengkap', () => {
  assert.equal(icons.length, 2450);
  const available = icons.filter((i) => i.available);
  const masters = fs.readdirSync(path.join(__dirname, '..', '..', 'icons', 'master')).filter((f) => f.endsWith('.svg'));
  assert.equal(available.length, masters.length, 'jumlah tersedia harus sama dengan jumlah master');
  for (const icon of icons) {
    assert.equal(typeof icon.name, 'string');
    assert.equal(typeof icon.category, 'string');
    assert.ok(Array.isArray(icon.keywords.id) && icon.keywords.id.length >= 2);
    assert.ok(Array.isArray(icon.keywords.en) && icon.keywords.en.length >= 2);
    assert.ok(Array.isArray(icon.aliases));
    assert.equal(typeof icon.batch, 'number');
    assert.equal(typeof icon.available, 'boolean');
  }
  for (const icon of available) {
    assert.ok(icon.svgInline && icon.svgInline.includes('<svg'), `${icon.name} has svgInline`);
    assert.ok(icon.path && icon.path.startsWith('/varian/'), `${icon.name} has path`);
  }
  const unavailable = icons.find((i) => !i.available);
  if (unavailable) {
    assert.equal(unavailable.svgInline, null);
    assert.equal(unavailable.path, null);
  }
});

test('W1: "rumah" menemukan home (kata kunci ID)', () => {
  const names = filterIcons(icons, { q: 'rumah' }).map((i) => i.name);
  assert.ok(names.includes('home'), `home tidak ditemukan: ${names.slice(0, 8)}`);
  assert.ok(names.length < icons.length / 4, 'terlalu banyak hasil untuk "rumah"');
  assert.ok(matchesQuery(icons.find((i) => i.name === 'home'), 'rumah'));
});

test('W1: "keranjang" menemukan cart, "house" menemukan home (EN)', () => {
  assert.ok(filterIcons(icons, { q: 'keranjang' }).map((i) => i.name).includes('cart'));
  assert.ok(filterIcons(icons, { q: 'house' }).map((i) => i.name).includes('home'));
  assert.ok(filterIcons(icons, { q: 'house' }).map((i) => i.name).length < icons.length / 4);
});

test('W1: alias ikut dicari', () => {
  const synthetic = { name: 'home', aliases: ['griya', 'omah'], keywords: { id: ['rumah'], en: ['house'] } };
  assert.equal(matchesQuery(synthetic, 'griya'), true);
  assert.equal(matchesQuery(synthetic, 'omah'), true);
  assert.equal(matchesQuery(synthetic, 'griya rumah'), true);
  assert.equal(matchesQuery(synthetic, 'griya keranjang'), false);
});

test('W1: pencarian tidak peka huruf besar/kecil dan spasi berlebih', () => {
  const names = filterIcons(icons, { q: '  RUMAH  ' }).map((i) => i.name);
  assert.ok(names.includes('home'));
  assert.deepEqual(names, filterIcons(icons, { q: 'rumah' }).map((i) => i.name));
});

test('W2: filter kategori bekerja bersama pencarian', () => {
  const nav = filterIcons(icons, { category: 'navigation' });
  assert.ok(nav.length > 0);
  assert.ok(nav.every((i) => i.category === 'navigation'));
  assert.deepEqual(filterIcons(icons, { q: 'rumah', category: 'navigation' }).map((i) => i.name), ['home']);
  assert.deepEqual(filterIcons(icons, { q: 'rumah', category: 'arrows' }), []);
});

test('W3: computeWindow 2450 ikon hanya merender sel yang terlihat', () => {
  const total = 2450;
  const cols = 8;
  const viewportH = 640;
  const rowH = 148;
  const top = computeWindow({ scrollTop: 0, viewportH, rowH, cols, total, overscan: 2 });
  assert.equal(top.firstRow, 0);
  // 5 baris terlihat (640/148) + overscan 2 baris atas-bawah = 9 baris x 8 kolom = 72 sel (dari 2450).
  assert.ok(top.rendered > 0 && top.rendered <= 96, `rendered ${top.rendered}`);
  assert.equal(top.rows, Math.ceil(total / cols));

  const mid = computeWindow({ scrollTop: 10_000, viewportH, rowH, cols, total, overscan: 2 });
  assert.ok(mid.firstRow > 0);
  assert.ok(mid.rendered <= 96, `rendered ${mid.rendered}`);
  assert.ok(mid.startIndex >= 0 && mid.endIndex <= total);

  const end = computeWindow({ scrollTop: 999_999, viewportH, rowH, cols, total, overscan: 2 });
  assert.equal(end.endIndex, total);
  assert.ok(end.rendered <= 56, `rendered ${end.rendered}`);

  // 8 * 148 / 640 ~ 13 rows visible incl overscan -> far fewer than 2450
  assert.ok(top.rendered < total / 20);
});

test('W4: varian per ikon: 70 slot, tema x gaya', () => {
  assert.equal(THEMES.length, 10);
  assert.equal(STYLES.length, 7);
  const home = icons.find((i) => i.name === 'home');
  // 70 slot struktural (10 tema x 7 gaya); jumlah varian tersedia mengikuti isi build:
  // build publik = 2 (garis regular+solid); build penuh dengan caicon-pro = 70.
  assert.equal(THEMES.length * STYLES.length, 70);
  const fullBuild = fs.existsSync(path.join(__dirname, '..', 'static', 'varian', 'neon', 'duotone', 'home.svg'));
  assert.equal(variantCount(home), fullBuild ? 70 : 2);
  // Build publik hanya membawa varian gratis (garis regular+solid); varian Pro tersedia bila dist dibangun dengan caicon-pro.
  assert.equal(hasVariant(home, 'garis', 'regular'), true);
  assert.equal(hasVariant(home, 'garis', 'solid'), true);
  const neonBuilt = fs.existsSync(path.join(__dirname, '..', 'static', 'varian', 'neon', 'duotone', 'home.svg'));
  assert.equal(hasVariant(home, 'neon', 'duotone'), neonBuilt);
  assert.equal(variantUrl(home, 'neon', 'duotone'), neonBuilt ? '/varian/neon/duotone/home.svg' : null);
  assert.equal(variantUrl(home, 'neon', 'unknown'), null);
  assert.equal(variantUrl(home, 'garis', 'regular'), '/varian/garis/regular/home.svg');
});
