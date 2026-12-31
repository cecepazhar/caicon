// tests/svelte.test.mjs — uji T030: generator paket @caicon/svelte (Svelte 5) + props P3 + aksesibilitas P4.
// Jalankan dari packages/svelte: npm test
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = path.resolve(HERE, '..');
const SRC = path.join(PKG, 'src');
const ICONS = path.join(SRC, 'icons');
const TMP = path.join(PKG, '.test-tmp');
fs.mkdirSync(TMP, { recursive: true });
after(() => fs.rmSync(TMP, { recursive: true, force: true }));

function iconNames() {
  return fs
    .readdirSync(ICONS)
    .filter((f) => f.endsWith('.svelte'))
    .map((f) => f.slice(0, -'.svelte'.length))
    .sort();
}

let loadSeq = 0;
async function loadServer(name) {
  const source = fs.readFileSync(path.join(ICONS, `${name}.svelte`), 'utf8');
  const { js, warnings } = compile(source, { filename: `${name}.svelte`, generate: 'server' });
  assert.deepEqual(warnings, [], `${name}: kompilasi server tanpa warning`);
  const file = path.join(TMP, `${name}-${loadSeq++}.mjs`);
  fs.writeFileSync(file, js.code, 'utf8');
  const mod = await import(pathToFileURL(file).href);
  return mod.default;
}

function renderIcon(Component, props = {}) {
  const { body } = render(Component, { props });
  return body.replace(/<!--[\s\S]*?-->/g, '');
}

function attrs(html) {
  const root = html.match(/^<svg\b[^>]*>/);
  assert.ok(root, 'root <svg> ada');
  const map = {};
  const re = /([a-zA-Z_:][\w:.-]*)="([^"]*)"/g;
  let m;
  while ((m = re.exec(root[0])) !== null) map[m[1]] = m[2];
  return map;
}

test('T030: generator menghasilkan satu komponen + ekspor per master', () => {
  const names = iconNames();
  const masters = fs
    .readdirSync(path.resolve(PKG, '..', '..', 'icons', 'master'))
    .filter((f) => f.endsWith('.svg'))
    .map((f) => f.slice(0, -'.svg'.length))
    .sort();
  assert.ok(names.length > 0, 'tidak ada komponen');
  assert.deepEqual(names, masters);

  const index = fs.readFileSync(path.join(SRC, 'index.js'), 'utf8');
  const garis = fs.readFileSync(path.join(SRC, 'garis', 'index.js'), 'utf8');
  for (const name of names) {
    const component = name
      .split('-')
      .map((p) => p[0].toUpperCase() + p.slice(1))
      .join('');
    assert.match(index, new RegExp(`export \\{ default as ${component} \\} from '\\./icons/${name}\\.svelte';`));
    assert.match(garis, new RegExp(`export \\{ default as ${component} \\} from '\\.\\./icons/${name}\\.svelte';`));
  }
  assert.equal((index.match(/^export /gm) || []).length, names.length);
  assert.equal((garis.match(/^export /gm) || []).length, names.length);
});

test('T030/P3: props size, color, weight, strokeWidth', async () => {
  const Home = await loadServer('home');

  // Bawaan: size 24, color currentColor, weight regular (stroke-width 2).
  let a = attrs(renderIcon(Home));
  assert.equal(a.width, '24');
  assert.equal(a.height, '24');
  assert.equal(a.fill, 'none');
  assert.equal(a.stroke, 'currentColor');
  assert.equal(a['stroke-width'], '2');
  assert.equal(a['aria-hidden'], 'true');
  assert.equal(a['data-icon'], 'home');

  // Override size/color/strokeWidth.
  a = attrs(renderIcon(Home, { size: 32, color: '#f00', strokeWidth: 1.5 }));
  assert.equal(a.width, '32');
  assert.equal(a.height, '32');
  assert.equal(a.stroke, '#f00');
  assert.equal(a['stroke-width'], '1.5');

  // Gaya stroke-weight: thin/light/regular/bold.
  for (const [weight, width] of [
    ['thin', '0.9'],
    ['light', '1.35'],
    ['regular', '2'],
    ['bold', '3'],
  ]) {
    a = attrs(renderIcon(Home, { weight }));
    assert.equal(a['stroke-width'], width, `weight=${weight}`);
    assert.equal(a['stroke-linecap'], 'round');
    assert.equal(a['stroke-linejoin'], 'round');
  }

  // sharp: ujung rata, sudut tajam.
  a = attrs(renderIcon(Home, { weight: 'sharp' }));
  assert.equal(a['stroke-width'], '2');
  assert.equal(a['stroke-linecap'], 'butt');
  assert.equal(a['stroke-linejoin'], 'miter');

  // solid: bidang terisi, tanpa stroke, mask unik.
  let html = renderIcon(Home, { weight: 'solid' });
  a = attrs(html);
  assert.equal(a.fill, 'currentColor');
  assert.equal(a.stroke, 'none');
  assert.equal(a['stroke-width'], undefined);
  const maskId = html.match(/<mask id="(ca-solid-mask-[\w-]+)"/)?.[1];
  assert.ok(maskId, 'mask id ada');
  assert.match(html, new RegExp(`<g mask="url\\(#${maskId}\\)">`));

  // duotone: body memakai aksen, detail tetap stroke.
  html = renderIcon(Home, { weight: 'duotone' });
  assert.match(html, /data-role="body"[^>]*fill="var\(--ca-accent, currentColor\)" fill-opacity="0\.25"/);
  html = renderIcon(Home, { weight: 'duotone', color: '#123456' });
  assert.match(html, /fill="var\(--ca-accent, #123456\)"/);

  // strokeWidth menang atas weight.
  a = attrs(renderIcon(Home, { weight: 'thin', strokeWidth: 4 }));
  assert.equal(a['stroke-width'], '4');
});

test('T030/P4: aksesibilitas — aria-hidden bawaan, label opsional', async () => {
  const Bell = await loadServer('bell');

  // Tanpa label: dekoratif, aria-hidden="true", tanpa role/title/aria-label.
  let html = renderIcon(Bell);
  let a = attrs(html);
  assert.equal(a['aria-hidden'], 'true');
  assert.equal(a.role, undefined);
  assert.equal(a['aria-label'], undefined);
  assert.doesNotMatch(html, /<title>/);

  // Dengan label: role="img" + <title> + aria-label, aria-hidden dihapus.
  html = renderIcon(Bell, { label: 'Notifikasi' });
  a = attrs(html);
  assert.equal(a.role, 'img');
  assert.equal(a['aria-label'], 'Notifikasi');
  assert.equal(a['aria-hidden'], undefined);
  assert.match(html, /^<svg\b[^>]*>\s*<title>Notifikasi<\/title>/);
});

test('T030: semua komponen garis kompilasi (client + server) tanpa warning', () => {
  const names = iconNames();
  for (const name of names) {
    const source = fs.readFileSync(path.join(ICONS, `${name}.svelte`), 'utf8');
    const client = compile(source, { filename: `${name}.svelte`, generate: 'client' });
    const server = compile(source, { filename: `${name}.svelte`, generate: 'server' });
    assert.deepEqual(client.warnings, [], `${name}: client warnings`);
    assert.deepEqual(server.warnings, [], `${name}: server warnings`);
    assert.match(source, new RegExp(`data-icon="${name}"`));
  }
});

test('T030: setiap ikon merender SVG dengan data-icon sesuai namanya', async () => {
  const names = iconNames();
  for (const name of names.slice(0, 6)) {
    const Comp = await loadServer(name);
    const html = renderIcon(Comp);
    assert.match(html, /^<svg\b/);
    assert.equal(attrs(html)['data-icon'], name);
    assert.equal(attrs(html)['aria-hidden'], 'true');
  }
});
