// tests/build.test.mjs — uji T003 (pipeline build) + T011 (generator garis 7 gaya).
// Jalankan: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { generate, STYLES, GENERATOR_VERSION } from '../scripts/generators/garis.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const BUILD = path.join(ROOT, 'scripts', 'build.mjs');
const FIXTURE_HOME = path.join(ROOT, 'fixtures', 'test-master', 'home.svg');

const MASTER_HOME = fs.readFileSync(FIXTURE_HOME, 'utf8');
const MASTER_BOX = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-eye="10,10">
  <rect data-role="body" x="4" y="4" width="16" height="16" rx="3"/>
  <line data-role="detail" x1="8" y1="12" x2="16" y2="12"/>
</svg>
`;

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function renderPixels(svg, size = 96) {
  const img = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render();
  return { pixels: img.pixels, width: img.width, height: img.height };
}

function pixelDiff(a, b) {
  assert.equal(a.pixels.length, b.pixels.length);
  let diff = 0;
  for (let i = 0; i < a.pixels.length; i += 4) {
    if (
      a.pixels[i] !== b.pixels[i] ||
      a.pixels[i + 1] !== b.pixels[i + 1] ||
      a.pixels[i + 2] !== b.pixels[i + 2] ||
      a.pixels[i + 3] !== b.pixels[i + 3]
    ) {
      diff += 1;
    }
  }
  return diff;
}

function charDiff(a, b) {
  const len = Math.max(a.length, b.length);
  let diff = 0;
  for (let i = 0; i < len; i += 1) {
    if (a[i] !== b[i]) diff += 1;
  }
  return diff;
}

function makeWorkspace(
  t,
  { masters = { 'home.svg': MASTER_HOME, 'box.svg': MASTER_BOX }, withPro = true, validateReport = null } = {},
) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caicon-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const masterDir = path.join(dir, 'masters');
  fs.mkdirSync(masterDir, { recursive: true });
  for (const [name, content] of Object.entries(masters)) {
    fs.writeFileSync(path.join(masterDir, name), content, 'utf8');
  }
  const distDir = path.join(dir, 'dist');
  const cacheFile = path.join(dir, 'build', 'cache.json');
  const validateFile = path.join(dir, 'build', 'validate.json');
  if (validateReport !== null) {
    fs.mkdirSync(path.dirname(validateFile), { recursive: true });
    fs.writeFileSync(validateFile, JSON.stringify(validateReport), 'utf8');
  }
  const proDir = path.join(dir, 'fake-pro');
  if (withPro) fs.mkdirSync(path.join(proDir, 'generators'), { recursive: true });
  const env = {
    ...process.env,
    CAICON_MASTER_DIR: masterDir,
    CAICON_DIST_DIR: distDir,
    CAICON_CACHE_FILE: cacheFile,
    CAICON_VALIDATE_FILE: validateFile,
    CAICON_PRO_DIR: proDir,
  };
  return { dir, masterDir, distDir, cacheFile, validateFile, proDir, env };
}

function runBuild(args, env) {
  const res = spawnSync(process.execPath, [BUILD, ...args], {
    cwd: ROOT,
    env,
    encoding: 'utf8',
  });
  let json = null;
  try {
    json = JSON.parse(res.stdout.trim());
  } catch {
    json = null;
  }
  return { status: res.status, stdout: res.stdout, stderr: res.stderr, json };
}

function listFiles(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out.sort();
}

function treeHash(dir) {
  const hash = crypto.createHash('sha256');
  for (const rel of listFiles(dir)) {
    hash.update(rel);
    hash.update('\0');
    hash.update(fs.readFileSync(path.join(dir, rel)));
    hash.update('\0');
  }
  return hash.digest('hex');
}

test('T011: 7 gaya garis berbeda nyata (string dan piksel)', () => {
  assert.deepEqual(STYLES, ['thin', 'light', 'regular', 'bold', 'solid', 'duotone', 'sharp']);
  assert.ok(GENERATOR_VERSION && typeof GENERATOR_VERSION === 'string');

  const svgs = new Map(STYLES.map((style) => [style, generate(MASTER_HOME, style)]));

  // 1) String unik, bukan sekadar beda 1 karakter.
  for (let i = 0; i < STYLES.length; i += 1) {
    for (let j = i + 1; j < STYLES.length; j += 1) {
      const a = STYLES[i];
      const b = STYLES[j];
      const sa = svgs.get(a);
      const sb = svgs.get(b);
      assert.notEqual(sa, sb, `${a} dan ${b} identik`);
      assert.ok(
        charDiff(sa, sb) >= 2,
        `${a} vs ${b} hanya beda ${charDiff(sa, sb)} karakter string`,
      );
    }
  }

  // 2) Beda piksel nyata saat dirender (ambang 0,5% piksel pada 96x96).
  const size = 96;
  const pixels = new Map(STYLES.map((style) => [style, renderPixels(svgs.get(style), size)]));
  const total = size * size;
  for (let i = 0; i < STYLES.length; i += 1) {
    for (let j = i + 1; j < STYLES.length; j += 1) {
      const a = STYLES[i];
      const b = STYLES[j];
      const diff = pixelDiff(pixels.get(a), pixels.get(b));
      assert.ok(
        diff >= 20 && diff / total >= 0.005,
        `${a} vs ${b} hanya beda ${diff} piksel (${((diff / total) * 100).toFixed(2)}%)`,
      );
    }
  }
});

test('T011: kontrak SVG tiap gaya (viewBox, data-role, data-eye, tanpa transform/style/id)', () => {
  const expectWidth = { thin: '0.9', light: '1.35', regular: '2', bold: '3', sharp: '2', duotone: '2' };

  for (const style of STYLES) {
    const svg = generate(MASTER_HOME, style);
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"'), `${style}: root`);
    assert.ok(svg.trimEnd().endsWith('</svg>'), `${style}: penutup`);
    assert.match(svg, /data-eye="12,11"/, `${style}: data-eye`);
    assert.match(svg, /data-role="body"/, `${style}: data-role body`);
    assert.match(svg, /data-role="detail"/, `${style}: data-role detail`);
    assert.doesNotMatch(svg, /(?:^|\s)transform=/, `${style}: transform`);
    assert.doesNotMatch(svg, /(?:^|\s)style=/, `${style}: style`);
    assert.doesNotMatch(svg, /(?:^|\s)class=/, `${style}: class`);
    if (style === 'regular') {
      assert.doesNotMatch(svg, /data-style=/, 'regular: master apa adanya tanpa data-style');
    } else {
      assert.match(svg, new RegExp(`data-style="${style}"`), `${style}: data-style`);
    }

    if (style === 'regular') {
      assert.equal(svg.trim(), MASTER_HOME.trim(), 'regular harus master apa adanya');
    } else if (style === 'solid') {
      assert.match(svg, /<mask id="ca-solid-mask"/);
      assert.match(svg, /fill="currentColor"/);
      assert.doesNotMatch(svg, /stroke="currentColor"/);
      assert.equal((svg.match(/(?:^|\s)id="/g) || []).length, 1, 'hanya mask yang boleh punya id');
      // Di luar <defs>/<mask> tidak boleh ada stroke yang tampak (root stroke="none" boleh).
      const outside = svg.replace(/<defs>[\s\S]*?<\/defs>/, '');
      assert.doesNotMatch(outside, /stroke="(?!none")/, 'hasil solid tanpa stroke');
      assert.match(svg, /<g fill="#ffffff"/, 'mask: body putih');
      assert.match(svg, /<g fill="#000000"/, 'mask: detail hitam');
    } else if (style === 'duotone') {
      assert.match(svg, /fill="var\(--ca-accent,currentColor\)" fill-opacity="0\.25"/);
      assert.match(svg, /stroke="currentColor"/);
      assert.doesNotMatch(svg, /(?:^|\s)id="/);
    } else {
      assert.match(svg, new RegExp(`stroke-width="${expectWidth[style]}"`), `${style}: stroke-width`);
      assert.doesNotMatch(svg, /(?:^|\s)id="/, `${style}: tidak boleh ada id`);
      if (style === 'sharp') {
        assert.match(svg, /stroke-linecap="butt"/);
        assert.match(svg, /stroke-linejoin="miter"/);
      } else {
        assert.match(svg, /stroke-linecap="round"/);
        assert.match(svg, /stroke-linejoin="round"/);
      }
    }
  }

  // Gaya tak dikenal ditolak.
  assert.throws(() => generate(MASTER_HOME, 'neon'), /gaya tidak dikenal/);
});

test('T003: build default = garis regular+solid, jumlah berkas = master x gaya', (t) => {
  const ws = makeWorkspace(t);
  const run = runBuild([], ws.env);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.json, { built: 4, skipped: 0, failed: 0 });
  assert.deepEqual(listFiles(ws.distDir), [
    'garis/regular/box.svg',
    'garis/regular/home.svg',
    'garis/solid/box.svg',
    'garis/solid/home.svg',
  ]);

  // --names a,b membatasi ke master tertentu.
  const ws2 = makeWorkspace(t);
  const only = runBuild(['--names', 'home'], ws2.env);
  assert.equal(only.status, 0, only.stderr);
  assert.deepEqual(only.json, { built: 2, skipped: 0, failed: 0 });
  assert.deepEqual(listFiles(ws2.distDir), ['garis/regular/home.svg', 'garis/solid/home.svg']);

  // 7 gaya x 2 master = 14 berkas.
  const ws3 = makeWorkspace(t);
  const all = runBuild(['--theme', 'garis', '--style', STYLES.join(',')], ws3.env);
  assert.equal(all.status, 0, all.stderr);
  assert.deepEqual(all.json, { built: 14, skipped: 0, failed: 0 });
  assert.equal(listFiles(ws3.distDir).length, 2 * 7);
});

test('T003: determinisme dua build + hapus dist, hash identik; cache melewati yang sama', (t) => {
  const ws = makeWorkspace(t);
  const args = ['--style', STYLES.join(',')];

  const first = runBuild(args, ws.env);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(first.json, { built: 14, skipped: 0, failed: 0 });
  const hash1 = treeHash(ws.distDir);
  const files1 = listFiles(ws.distDir);

  const second = runBuild(args, ws.env);
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(second.json, { built: 0, skipped: 14, failed: 0 });
  assert.equal(treeHash(ws.distDir), hash1, 'dua build harus identik');

  fs.rmSync(ws.distDir, { recursive: true, force: true });
  const third = runBuild(args, ws.env);
  assert.equal(third.status, 0, third.stderr);
  assert.deepEqual(third.json, { built: 14, skipped: 0, failed: 0 });
  assert.equal(treeHash(ws.distDir), hash1, 'hapus dist lalu build harus hash sama');
  assert.deepEqual(listFiles(ws.distDir), files1);

  // Cache disimpan di build/cache.json (path di-override untuk uji).
  const cache = JSON.parse(fs.readFileSync(ws.cacheFile, 'utf8'));
  assert.equal(cache.version, 1);
  assert.equal(Object.keys(cache.entries).length, 14);

  // Ubah master -> hanya varian master itu yang dibuat ulang.
  fs.writeFileSync(
    path.join(ws.masterDir, 'box.svg'),
    MASTER_BOX.replace('rx="3"', 'rx="2"'),
    'utf8',
  );
  const fourth = runBuild(args, ws.env);
  assert.equal(fourth.status, 0, fourth.stderr);
  assert.deepEqual(fourth.json, { built: 7, skipped: 7, failed: 0 });
  assert.notEqual(treeHash(ws.distDir), hash1);
});

test('T003: varian Pro tanpa folder generator -> exit 2 dengan pesan jelas', (t) => {
  const ws = makeWorkspace(t, { withPro: false });
  const proStyle = runBuild(['--style', 'bold'], ws.env);
  assert.equal(proStyle.status, 2);
  assert.equal(proStyle.stdout.trim(), '');
  assert.match(proStyle.stderr, /varian Pro/);
  assert.match(proStyle.stderr, /tidak ditemukan/);
  assert.match(proStyle.stderr, /garis\/regular dan garis\/solid/);

  const proTheme = runBuild(['--theme', 'neon'], ws.env);
  assert.equal(proTheme.status, 2);
  assert.match(proTheme.stderr, /neon/);
  assert.match(proTheme.stderr, /tidak ditemukan/);

  // Varian gratis tetap jalan tanpa folder Pro.
  const free = runBuild([], ws.env);
  assert.equal(free.status, 0, free.stderr);
  assert.deepEqual(free.json, { built: 4, skipped: 0, failed: 0 });

  // Folder Pro ada tapi generator tema belum ada -> exit 2.
  const wsGen = makeWorkspace(t, { withPro: true });
  const neon = runBuild(['--theme', 'neon'], wsGen.env);
  assert.equal(neon.status, 2);
  assert.match(neon.stderr, /neon\.mjs/);
  assert.match(neon.stderr, /tidak ditemukan/);
});

test('T003: master yang tidak lolos parse diabaikan; nama tak ada dihitung gagal', (t) => {
  const ws = makeWorkspace(t);
  fs.writeFileSync(path.join(ws.masterDir, 'rusak.svg'), '<svg viewBox="0 0 24 24"><path d="M3 3h18v18H3z"', 'utf8');
  fs.writeFileSync(
    path.join(ws.masterDir, 'terlarang.svg'),
    '<svg viewBox="0 0 24 24"><g><path d="M3 3h18v18H3z"/></g></svg>',
    'utf8',
  );
  // Master rusak/terlarang ditolak gerbang validasi (exit 3), master valid tetap dibangun.
  const run = runBuild([], ws.env);
  assert.equal(run.status, 3, run.stderr);
  assert.deepEqual(run.json, { built: 4, skipped: 0, failed: 0 });
  const files = listFiles(ws.distDir);
  assert.equal(files.length, 4);
  assert.ok(files.every((f) => !f.includes('rusak') && !f.includes('terlarang')));

  const missing = runBuild(['--names', 'tidak-ada'], ws.env);
  assert.equal(missing.status, 1);
  assert.deepEqual(missing.json, { built: 0, skipped: 0, failed: 1 });
  assert.match(missing.stderr, /tidak ditemukan/);
});

// ---------------------------------------------------------------------------
// Gerbang validasi build (QA-1 kelemahan no.1: build tidak digerbang validator)
// ---------------------------------------------------------------------------

const BAD_MASTER_ATTR = MASTER_BOX.replace('data-role="body"', 'data-role="body" onclick="alert(1)"');
const BAD_MASTER_STROKE = MASTER_BOX.replace('data-role="detail"', 'data-role="detail" vector-effect="non-scaling-stroke"');

test('gerbang build: master tidak valid -> exit 3, tidak ada dist untuk nama itu, master valid tetap jadi', (t) => {
  const ws = makeWorkspace(t, {
    masters: {
      'home.svg': MASTER_HOME,
      'box.svg': MASTER_BOX,
      'jahat.svg': BAD_MASTER_ATTR,
      'vektor.svg': BAD_MASTER_STROKE,
    },
  });
  // build/validate.json tidak ada -> validasi internal dari svgrules.
  assert.equal(fs.existsSync(ws.validateFile), false);
  const run = runBuild([], ws.env);
  assert.equal(run.status, 3, `exit 3 diharapkan, stderr=${run.stderr}`);
  assert.deepEqual(run.json, { built: 4, skipped: 0, failed: 0 });
  assert.match(run.stderr, /master tidak valid ditolak/);
  assert.match(run.stderr, /jahat/);
  assert.match(run.stderr, /onclick/);
  assert.match(run.stderr, /vektor/);
  assert.match(run.stderr, /--force/);
  assert.deepEqual(listFiles(ws.distDir), [
    'garis/regular/box.svg',
    'garis/regular/home.svg',
    'garis/solid/box.svg',
    'garis/solid/home.svg',
  ]);

  // --names master tidak valid saja -> exit 3, tidak ada berkas dist sama sekali.
  const wsOnly = makeWorkspace(t, { masters: { 'jahat.svg': BAD_MASTER_ATTR } });
  const onlyBad = runBuild(['--names', 'jahat'], wsOnly.env);
  assert.equal(onlyBad.status, 3, onlyBad.stderr);
  assert.deepEqual(onlyBad.json, { built: 0, skipped: 0, failed: 0 });
  assert.deepEqual(listFiles(wsOnly.distDir), []);

  // Master valid tetap jalan normal (exit 0).
  const wsGood = makeWorkspace(t);
  const good = runBuild([], wsGood.env);
  assert.equal(good.status, 0, good.stderr);
  assert.deepEqual(good.json, { built: 4, skipped: 0, failed: 0 });
});

test('gerbang build: build/validate.json dipakai bila ada (nama di failed ditolak)', (t) => {
  const ws = makeWorkspace(t, {
    validateReport: {
      passed: ['box'],
      failed: { home: ['atribut root tidak diizinkan: version'] },
    },
  });
  // home valid secara internal, tetapi tercantum di failed laporan -> ditolak.
  const run = runBuild([], ws.env);
  assert.equal(run.status, 3, run.stderr);
  assert.deepEqual(run.json, { built: 2, skipped: 0, failed: 0 });
  assert.match(run.stderr, /master tidak valid ditolak/);
  assert.match(run.stderr, /home/);
  assert.match(run.stderr, /atribut root tidak diizinkan/);
  assert.ok(run.stderr.includes(ws.validateFile), 'pesan harus menyebut path build/validate.json');
  assert.deepEqual(listFiles(ws.distDir), ['garis/regular/box.svg', 'garis/solid/box.svg']);
});

test('gerbang build: --force membangun master tidak valid dan mencatatnya di pesan', (t) => {
  const ws = makeWorkspace(t, {
    masters: { 'home.svg': MASTER_HOME, 'vektor.svg': BAD_MASTER_STROKE },
  });
  const forced = runBuild(['--force'], ws.env);
  assert.equal(forced.status, 0, forced.stderr);
  assert.deepEqual(forced.json, { built: 4, skipped: 0, failed: 0 });
  assert.match(forced.stderr, /--force/);
  assert.match(forced.stderr, /vektor/);
  assert.deepEqual(listFiles(ws.distDir), [
    'garis/regular/home.svg',
    'garis/regular/vektor.svg',
    'garis/solid/home.svg',
    'garis/solid/vektor.svg',
  ]);
  // Tanpa --force workspace yang sama ditolak exit 3.
  const ws2 = makeWorkspace(t, {
    masters: { 'home.svg': MASTER_HOME, 'vektor.svg': BAD_MASTER_STROKE },
  });
  const denied = runBuild([], ws2.env);
  assert.equal(denied.status, 3, denied.stderr);
  assert.deepEqual(listFiles(ws2.distDir), ['garis/regular/home.svg', 'garis/solid/home.svg']);
});

// ---------------------------------------------------------------------------
// T029: override manual caicon-pro/overrides/<tema>/<nama>-<gaya>.svg
// ---------------------------------------------------------------------------

const OVERRIDE_HOME = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" data-role="body">
  <path d="M4 12h16"/>
</svg>
`;

const OVERRIDE_HOME_2 = OVERRIDE_HOME.replace('M4 12h16', 'M6 6l12 12');

function writeOverride(ws, theme, file, content) {
  const dir = path.join(ws.proDir, 'overrides', theme);
  fs.mkdirSync(dir, { recursive: true });
  const full = path.join(dir, file);
  fs.writeFileSync(full, content, 'utf8');
  return full;
}

test('T029: override dipakai apa adanya ke dist; tanpa override hasil generator biasa', (t) => {
  const ws = makeWorkspace(t);
  const ovFile = writeOverride(ws, 'garis', 'home-regular.svg', OVERRIDE_HOME);
  // Override untuk gaya Pro (bold) juga berlaku; gerbang Pro lolos karena PRO_DIR punya generators/.
  const ovBold = writeOverride(ws, 'garis', 'home-bold.svg', OVERRIDE_HOME_2);

  const run = runBuild([], ws.env);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.json, { built: 4, skipped: 0, failed: 0 });
  // Override dipakai byte-per-byte, bukan hasil generator.
  assert.equal(fs.readFileSync(path.join(ws.distDir, 'garis', 'regular', 'home.svg'), 'utf8'), OVERRIDE_HOME);
  assert.notEqual(OVERRIDE_HOME, generate(MASTER_HOME, 'regular'));
  // Ikon lain tetap dari generator.
  assert.equal(
    fs.readFileSync(path.join(ws.distDir, 'garis', 'regular', 'box.svg'), 'utf8'),
    generate(MASTER_BOX, 'regular'),
  );
  assert.equal(
    fs.readFileSync(path.join(ws.distDir, 'garis', 'solid', 'home.svg'), 'utf8'),
    generate(MASTER_HOME, 'solid'),
  );
  // Pesan stderr menyebut override yang dipakai.
  assert.match(run.stderr, /override dipakai: /);
  assert.ok(run.stderr.includes(ovFile), `stderr harus menyebut ${ovFile}: ${run.stderr}`);
  // Override tidak disalin ke repo publik (master tidak berubah).
  assert.deepEqual(listFiles(ws.masterDir), ['box.svg', 'home.svg']);
  assert.equal(fs.readFileSync(path.join(ws.masterDir, 'home.svg'), 'utf8'), MASTER_HOME);

  // Gaya Pro bold: override dipakai bila ada (master valid, generator garis bawaan).
  const bold = runBuild(['--style', 'bold'], ws.env);
  assert.equal(bold.status, 0, bold.stderr);
  assert.deepEqual(bold.json, { built: 2, skipped: 0, failed: 0 });
  assert.equal(fs.readFileSync(path.join(ws.distDir, 'garis', 'bold', 'home.svg'), 'utf8'), OVERRIDE_HOME_2);
  assert.equal(
    fs.readFileSync(path.join(ws.distDir, 'garis', 'bold', 'box.svg'), 'utf8'),
    generate(MASTER_BOX, 'bold'),
  );
  assert.ok(bold.stderr.includes(ovBold));

  // Tanpa override -> hasil generator biasa.
  const wsNo = makeWorkspace(t);
  const plain = runBuild([], wsNo.env);
  assert.equal(plain.status, 0, plain.stderr);
  assert.deepEqual(plain.json, { built: 4, skipped: 0, failed: 0 });
  assert.equal(
    fs.readFileSync(path.join(wsNo.distDir, 'garis', 'regular', 'home.svg'), 'utf8'),
    generate(MASTER_HOME, 'regular'),
  );
  assert.doesNotMatch(plain.stderr, /override/);
});

test('T029: cache key memuat hash override; ubah/hapus override memicu rebuild', (t) => {
  const ws = makeWorkspace(t);
  const ovFile = writeOverride(ws, 'garis', 'home-regular.svg', OVERRIDE_HOME);

  const first = runBuild([], ws.env);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(first.json, { built: 4, skipped: 0, failed: 0 });

  const second = runBuild([], ws.env);
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(second.json, { built: 0, skipped: 4, failed: 0 });
  assert.doesNotMatch(second.stderr, /override dipakai/);

  // Isi override berubah -> hanya varian itu yang dibangun ulang.
  fs.writeFileSync(ovFile, OVERRIDE_HOME_2, 'utf8');
  const changed = runBuild([], ws.env);
  assert.equal(changed.status, 0, changed.stderr);
  assert.deepEqual(changed.json, { built: 1, skipped: 3, failed: 0 });
  assert.equal(
    fs.readFileSync(path.join(ws.distDir, 'garis', 'regular', 'home.svg'), 'utf8'),
    OVERRIDE_HOME_2,
  );

  // Override tidak valid (tanpa viewBox) -> dihitung gagal, dist lama tidak ditimpa.
  fs.writeFileSync(ovFile, '<svg xmlns="http://www.w3.org/2000/svg"><path d="M4 12h16"/></svg>', 'utf8');
  const invalid = runBuild([], ws.env);
  assert.equal(invalid.status, 1, invalid.stderr);
  assert.deepEqual(invalid.json, { built: 0, skipped: 3, failed: 1 });
  assert.match(invalid.stderr, /override tidak valid/);
  assert.equal(
    fs.readFileSync(path.join(ws.distDir, 'garis', 'regular', 'home.svg'), 'utf8'),
    OVERRIDE_HOME_2,
  );

  // Override kosong juga ditolak.
  fs.writeFileSync(ovFile, '   \n', 'utf8');
  const empty = runBuild([], ws.env);
  assert.equal(empty.status, 1, empty.stderr);
  assert.deepEqual(empty.json, { built: 0, skipped: 3, failed: 1 });
  assert.match(empty.stderr, /berkas kosong/);

  // Override dihapus -> kembali ke hasil generator.
  fs.rmSync(ovFile);
  const removed = runBuild([], ws.env);
  assert.equal(removed.status, 0, removed.stderr);
  assert.deepEqual(removed.json, { built: 1, skipped: 3, failed: 0 });
  assert.equal(
    fs.readFileSync(path.join(ws.distDir, 'garis', 'regular', 'home.svg'), 'utf8'),
    generate(MASTER_HOME, 'regular'),
  );
});
