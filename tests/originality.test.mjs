// T006 — originality check tests (node --test tests/originality.test.mjs).
// Lucide geometry is only read at runtime inside the test and written to an
// os.tmpdir() sandbox; no lucide path data is ever stored in this repo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  normalizeSvg,
  tokensEqual,
  extractShapes,
  jaccard,
  REL_TOL,
} from '../scripts/lib/normalize-path.mjs';
import { checkOriginality } from '../scripts/originality.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');
const SCRIPT = path.join(REPO, 'scripts', 'originality.mjs');
const LUCIDE_DIR = path.join(REPO, 'node_modules', 'lucide-static', 'icons');

const MASTER_HEAD =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-eye="12,11">';

function makeSandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caicon-orig-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'icons', 'master'), { recursive: true });
  return dir;
}

function writeMaster(dir, name, body) {
  fs.writeFileSync(path.join(dir, 'icons', 'master', `${name}.svg`), `${MASTER_HEAD}\n${body}\n</svg>\n`);
}

function runCli(cwd) {
  return spawnSync(process.execPath, [SCRIPT], { cwd, encoding: 'utf8' });
}

test('normalisasi: abaikan spasi, format angka, huruf besar perintah, urutan elemen', () => {
  const a = normalizeSvg('<svg><path d="M3 11 12 3L21 11z"/><circle cx="12" cy="12" r="9"/></svg>');
  const b = normalizeSvg(
    '<svg><circle cx="12.0" cy="12" r="9.00"/><path d="m3 11 12 3 L 21 11 Z"/></svg>'
  );
  assert.equal(tokensEqual(a.tokens, b.tokens), true);
  assert.deepEqual([...a.numbers].sort(), [...b.numbers].sort());
});

test('normalisasi: toleransi relatif 1e-3 diterima, selisih besar ditolak', () => {
  const a = normalizeSvg('<svg><path d="M4 12h16"/></svg>');
  const near = normalizeSvg(`<svg><path d="M${4 + 2e-3} 12h16"/></svg>`);
  const far = normalizeSvg('<svg><path d="M4.05 12h16"/></svg>');
  assert.equal(tokensEqual(a.tokens, near.tokens), true);
  assert.equal(tokensEqual(a.tokens, far.tokens), false);
  assert.ok(REL_TOL === 1e-3);
});

test('ekstraksi bentuk: path, circle, rect, line, ellipse, polygon', () => {
  const shapes = extractShapes(
    '<svg><path d="M2 2h4"/><circle cx="1" cy="1" r="1"/><rect x="1" y="2" width="3" height="4"/>' +
      '<line x1="1" y1="1" x2="2" y2="2"/><ellipse cx="1" cy="1" rx="2" ry="3"/></svg>'
  );
  assert.deepEqual(shapes.map((s) => s.tag), ['path', 'circle', 'rect', 'line', 'ellipse']);
  assert.equal(shapes[1].tokens[0], 'circle');
  assert.equal(shapes[2].tokens.length, 7); // rect + x y w h rx ry
  assert.equal(jaccard(new Set(['1', '2']), new Set(['2', '3'])), 1 / 3);
});

test('(a) master sintetis yang jelas berbeda -> tidak ada identical', (t) => {
  const dir = makeSandbox(t);
  writeMaster(dir, 'kotak-miring', '<path data-role="body" d="M2.5 6.25 21.5 6.25 21.5 17.75 2.5 17.75z"/>');
  writeMaster(dir, 'silang-ganjil', '<path data-role="body" d="M3.25 3.75 20.75 20.25"/><circle cx="12" cy="12" r="2.25"/>');

  const res = checkOriginality({
    cwd: dir,
    masterDir: path.join(dir, 'icons', 'master'),
    lucideDir: LUCIDE_DIR,
    outFile: path.join(dir, 'build', 'originality.json'),
  });
  assert.equal(res.checked, 2);
  assert.ok(res.lucide > 2000, `expected lucide icons, got ${res.lucide}`);
  assert.deepEqual(res.identical, []);
  assert.ok(Array.isArray(res.suspect));
  assert.ok(res.suspect.every((s) => typeof s.score === 'number' && s.score >= 0.8 && s.score < 1.0001));

  const cli = runCli(dir);
  assert.equal(cli.status, 0, cli.stderr);
  const parsed = JSON.parse(cli.stdout);
  assert.deepEqual(parsed.identical, []);
  assert.equal(parsed.checked, 2);
  const onDisk = JSON.parse(fs.readFileSync(path.join(dir, 'build', 'originality.json'), 'utf8'));
  assert.deepEqual(onDisk, parsed);
});

test('(b) deteksi: path lucide diekstrak SAAT RUNTIME ke direktori sementara -> identical', (t) => {
  assert.ok(fs.existsSync(LUCIDE_DIR), 'lucide-static should be installed');
  const files = fs.readdirSync(LUCIDE_DIR).filter((f) => f.endsWith('.svg')).sort();
  assert.ok(files.length > 0);

  const SHAPE_ONLY = /^<(path|circle|rect|line|ellipse|polyline|polygon)\b/i;
  let picked = null;
  let elements = null;
  for (const file of files) {
    const svg = fs.readFileSync(path.join(LUCIDE_DIR, file), 'utf8');
    if (/<(g|transform|defs|mask|clipPath|filter)\b/i.test(svg)) continue;
    const tags = svg.match(/<(path|circle|rect|line|ellipse|polyline|polygon)\b[^>]*\/?>/gi) || [];
    if (!tags.length || tags.length > 3) continue;
    if (!tags.every((tg) => SHAPE_ONLY.test(tg))) continue;
    // strip presentation attrs so it looks like a plain master shape element
    elements = tags.map((tg) => tg.replace(/\s+(class|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin)="[^"]*"/gi, ''));
    picked = file.replace(/\.svg$/i, '');
    break;
  }
  assert.ok(picked, 'no suitable lucide file found at runtime');

  const dir = makeSandbox(t);
  writeMaster(dir, 'uji-salinan', elements.join('\n'));

  const res = checkOriginality({
    cwd: dir,
    masterDir: path.join(dir, 'icons', 'master'),
    lucideDir: LUCIDE_DIR,
    outFile: path.join(dir, 'build', 'originality.json'),
  });
  assert.equal(res.checked, 1);
  assert.deepEqual(res.identical, [{ name: 'uji-salinan', lucide: picked }]);
  assert.ok(res.suspect.every((s) => s.name !== 'uji-salinan'), 'identical must not be listed as suspect');

  const cli = runCli(dir);
  assert.equal(cli.status, 1, 'exit code must be 1 when an identical path is found');
  const parsed = JSON.parse(cli.stdout);
  assert.deepEqual(parsed.identical, [{ name: 'uji-salinan', lucide: picked }]);
  const onDisk = JSON.parse(fs.readFileSync(path.join(dir, 'build', 'originality.json'), 'utf8'));
  assert.deepEqual(onDisk.identical, parsed.identical);
});

test('tahan bila icons/master kosong', (t) => {
  const dir = makeSandbox(t);
  const cli = runCli(dir);
  assert.equal(cli.status, 0, cli.stderr);
  const parsed = JSON.parse(cli.stdout);
  assert.equal(parsed.checked, 0);
  assert.deepEqual(parsed.identical, []);
  assert.deepEqual(parsed.suspect, []);
  assert.ok(parsed.lucide > 2000);
  const onDisk = JSON.parse(fs.readFileSync(path.join(dir, 'build', 'originality.json'), 'utf8'));
  assert.deepEqual(onDisk, parsed);
});

test('tahan bila direktori master belum ada sama sekali', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caicon-orig-none-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cli = runCli(dir);
  assert.equal(cli.status, 0, cli.stderr);
  const parsed = JSON.parse(cli.stdout);
  assert.equal(parsed.checked, 0);
  assert.deepEqual(parsed.identical, []);
});
