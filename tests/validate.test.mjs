// CAIcon validator tests — node --test tests/
// Proves every master SVG rule with broken fixtures (fixtures/bad/*.svg),
// metadata rules with broken meta fixtures (fixtures/bad/meta/*.json, called via validateMeta),
// plus the validate.mjs directory/CLI contract (orphans, empty dirs, exit codes, build/validate.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateSvg, validateMeta, CATEGORIES } from '../scripts/lib/svgrules.mjs';
import { validateAll } from '../scripts/validate.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const goodSvgDir = path.join(repo, 'fixtures', 'good');
const badSvgDir = path.join(repo, 'fixtures', 'bad');
const badMetaDir = path.join(repo, 'fixtures', 'bad', 'meta');
const scripts = path.join(repo, 'scripts', 'validate.mjs');

const BAD_SVG_EXPECT = {
  'bad-class.svg': /atribut terlarang di <path>: class$/,
  'bad-child-fill.svg': /atribut terlarang di <path>: fill/,
  'bad-child-stroke-width.svg': /atribut terlarang di <path>: stroke-width/,
  'bad-child-stroke.svg': /atribut terlarang di <path>: stroke$/,
  'bad-circle-out.svg': /area aman/,
  'bad-dasharray.svg': /atribut tidak diizinkan di <path>: stroke-dasharray$/,
  'bad-defs.svg': /elemen tidak diizinkan: <defs>/,
  'bad-depth.svg': /data-depth tidak valid/,
  'bad-double-title.svg': /elemen <title> ganda/,
  'bad-eye-format.svg': /data-eye harus dua angka/,
  'bad-eye-range.svg': /data-eye di luar area aman/,
  'bad-g.svg': /elemen tidak diizinkan: <g>/,
  'bad-half-step.svg': /bukan kelipatan 0\.5/,
  'bad-id.svg': /atribut terlarang di <path>: id$/,
  'bad-linecap.svg': /stroke-linecap harus "round"/,
  'bad-malformed.svg': /tidak bisa diparse/,
  'bad-missing-data-eye.svg': /atribut root wajib hilang: data-eye/,
  'bad-missing-xmlns.svg': /atribut root wajib hilang: xmlns/,
  'bad-multi-root.svg': /tidak bisa diparse/,
  'bad-no-body.svg': /data-role="body"/,
  'bad-no-role.svg': /data-role="body"/,
  'bad-no-shapes.svg': /minimal 1 elemen bentuk/,
  'bad-onclick.svg': /atribut tidak diizinkan di <path>: onclick$/,
  'bad-opacity.svg': /atribut terlarang di <path>: opacity/,
  'bad-out-of-bounds.svg': /area aman/,
  'bad-path-missing-d.svg': /wajib punya atribut d/,
  'bad-precision.svg': /presisi berlebih/,
  'bad-rect-missing.svg': /wajib punya atribut width/,
  'bad-role.svg': /data-role tidak valid/,
  'bad-root-attr.svg': /atribut root tidak diizinkan: version/,
  'bad-root-fill.svg': /fill harus "none"/,
  'bad-root-transform.svg': /atribut terlarang di root: transform/,
  'bad-script.svg': /elemen tidak diizinkan: <script>/,
  'bad-stroke-width.svg': /stroke-width harus "2"/,
  'bad-style.svg': /atribut terlarang di <path>: style$/,
  'bad-text.svg': /elemen tidak diizinkan: <text>/,
  'bad-title-element.svg': /elemen <title> tidak boleh punya elemen anak/,
  'bad-too-many.svg': /melebihi maksimal 12/,
  'bad-transform.svg': /atribut terlarang di <path>: transform/,
  'bad-vector-effect.svg': /atribut tidak diizinkan di <path>: vector-effect$/,
  'bad-viewbox.svg': /viewBox harus "0 0 24 24"/,
};

const BAD_META_EXPECT = {
  'bad-aliases-item.json': /aliases harus array string/,
  'bad-aliases.json': /aliases wajib array/,
  'bad-batch-string.json': /batch harus bilangan bulat positif/,
  'bad-batch.json': /batch harus bilangan bulat positif/,
  'bad-category.json': /category tidak dikenal/,
  'bad-json.json': /meta JSON tidak valid/,
  'bad-name.json': /name bukan kebab-case/,
  'dup-keywords.json': /mengandung duplikat/,
  'empty-keyword.json': /mengandung string kosong/,
  'few-keywords.json': /keywords\.id butuh minimal 2 kata kunci unik/,
  'keywords-not-array.json': /keywords\.id wajib array/,
  'missing-keywords.json': /keywords wajib objek/,
  'mismatch-name.json': /tidak sama dengan nama berkas/,
  'not-object.json': /meta harus objek JSON/,
};

const goodMeta = (name, over = {}) => ({
  name,
  category: 'navigation',
  keywords: { id: ['rumah', 'beranda'], en: ['house', 'main'] },
  aliases: [],
  batch: 1,
  ...over,
});

const GOOD_SVG = fs.readFileSync(path.join(goodSvgDir, 'home.svg'), 'utf8');

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'caicon-val-'));
}

// ---------------------------------------------------------------------------
// Master SVG fixtures
// ---------------------------------------------------------------------------

test('fixtures/good: semua SVG bagus lolos validateSvg', () => {
  const files = fs.readdirSync(goodSvgDir).filter((f) => f.endsWith('.svg'));
  assert.ok(files.length >= 4, 'butuh minimal 4 fixture bagus');
  for (const f of files) {
    const text = fs.readFileSync(path.join(goodSvgDir, f), 'utf8');
    assert.deepEqual(validateSvg(text), [], `${f} seharusnya lolos`);
  }
});

test('fixtures/bad: semua SVG rusak ditolak dengan alasan yang diharapkan', () => {
  const files = fs.readdirSync(badSvgDir).filter((f) => f.endsWith('.svg')).sort();
  assert.ok(files.length >= 15, 'butuh fixture rusak lengkap');
  for (const f of files) {
    assert.ok(BAD_SVG_EXPECT[f], `fixture ${f} belum punya ekspektasi di BAD_SVG_EXPECT`);
    const text = fs.readFileSync(path.join(badSvgDir, f), 'utf8');
    const reasons = validateSvg(text);
    assert.ok(reasons.length > 0, `${f} seharusnya gagal`);
    assert.ok(
      reasons.some((r) => BAD_SVG_EXPECT[f].test(r)),
      `${f}: alasan ${JSON.stringify(reasons)} tidak cocok ${BAD_SVG_EXPECT[f]}`,
    );
  }
  for (const f of Object.keys(BAD_SVG_EXPECT)) {
    assert.ok(files.includes(f), `fixture ${f} hilang dari fixtures/bad`);
  }
});

test('aturan tiap kategori terbukti oleh minimal satu fixture rusak', () => {
  const files = fs.readdirSync(badSvgDir).filter((f) => f.endsWith('.svg'));
  const reasonsByFile = Object.fromEntries(files.map((f) => [f, validateSvg(fs.readFileSync(path.join(badSvgDir, f), 'utf8')).join(' | ')]));
  const all = Object.values(reasonsByFile).join('\n');
  const must = [
    /viewBox/,
    /stroke-width/,
    /transform/,
    /elemen tidak diizinkan: <g>/,
    /area aman/,
    /presisi berlebih/,
    /kelipatan 0\.5/,
    /maksimal 12/,
    /data-role="body"/,
  ];
  for (const re of must) assert.match(all, re, `aturan ${re} belum ditolak fixture mana pun`);
});

test('batas: 12 elemen bentuk masih lolos, 13 ditolak; data-eye di 2 dan 22 lolos', () => {
  const lines = (n) => Array.from({ length: n }, (_, i) =>
    `<line data-role="detail" x1="4" y1="${3 + i * 1.5}" x2="20" y2="${3 + i * 1.5}"/>`).join('\n  ');
  const svg = (n) => GOOD_SVG_ROOT(`  <path data-role="body" d="M4 4h16v16H4z"/>\n  ${lines(n)}`);
  assert.deepEqual(validateSvg(svg(11)), [], '1 body + 11 detail = 12 bentuk harus lolos');
  const tooMany = validateSvg(svg(12));
  assert.ok(tooMany.some((r) => /maksimal 12/.test(r)), '13 bentuk harus ditolak');
  const eyeEdge = GOOD_SVG_ROOT('  <path data-role="body" d="M4 4h16v16H4z"/>', 'data-eye="2,22"');
  assert.deepEqual(validateSvg(eyeEdge), []);
});

function GOOD_SVG_ROOT(inner, eye = 'data-eye="12,11"') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${eye}>\n${inner}\n</svg>\n`;
}

test('path lengkung dan busur boleh 3 desimal; garis lurus wajib kelipatan 0.5', () => {
  const curve = GOOD_SVG_ROOT('  <path data-role="body" d="M6 12c0.125 2 1.375 4 3.125 4s2 1 3 1z"/>');
  assert.deepEqual(validateSvg(curve), []);
  const arc = GOOD_SVG_ROOT('  <path data-role="body" d="M4 12a8 8 0 0 1 16 0 8 8 0 0 1-16 0z"/>');
  assert.deepEqual(validateSvg(arc), []);
  const line = GOOD_SVG_ROOT('  <path data-role="body" d="M4 4 12.25 4H20v16H4z"/>');
  const reasons = validateSvg(line);
  assert.ok(reasons.some((r) => /kelipatan 0\.5/.test(r)));
  const fourDp = GOOD_SVG_ROOT('  <path data-role="body" d="M6 12c0.1255 2 1 4 3 4z"/>');
  assert.ok(validateSvg(fourDp).some((r) => /presisi berlebih/.test(r)));
  const rectHalf = GOOD_SVG_ROOT('  <path data-role="body" d="M4 4h16v16H4z"/>\n  <rect data-role="detail" x="6" y="6" width="12.25" height="4"/>');
  assert.ok(validateSvg(rectHalf).some((r) => /kelipatan 0\.5/.test(r)));
});

test('fill="none" dan fill-rule/clip-rule di anak diizinkan; atribut terlarang lain ditolak', () => {
  assert.deepEqual(validateSvg(GOOD_SVG_ROOT('  <path data-role="body" fill="none" fill-rule="evenodd" clip-rule="evenodd" d="M4 4h16v16H4z"/>')), []);
  for (const attr of ['transform="translate(1 1)"', 'style="x"', 'id="a"', 'class="c"', 'opacity="0.5"', 'fill="red"', 'stroke="currentColor"', 'stroke-width="2"', 'filter="url(#f)"']) {
    const r = validateSvg(GOOD_SVG_ROOT(`  <path data-role="body" ${attr} d="M4 4h16v16H4z"/>`));
    assert.ok(r.length > 0, `atribut ${attr} harus ditolak`);
  }
});

test('parsing: komentar, deklarasi XML, dan <title> tidak mengganggu; tag rusak ditolak', () => {
  const withExtras = '<?xml version="1.0" encoding="UTF-8"?>\n<!-- ikon contoh -->\n' + GOOD_SVG;
  assert.deepEqual(validateSvg(withExtras), []);
  assert.ok(validateSvg('<svg').some((r) => /tidak bisa diparse/.test(r)));
  assert.ok(validateSvg('').some((r) => /tidak bisa diparse/.test(r)));
  assert.ok(validateSvg('<div></div>').some((r) => /root harus <svg>/.test(r)));
});

// ---------------------------------------------------------------------------
// Whitelist atribut anak + aturan <title> (QA-1 T004/T005: validator terlalu longgar)
// ---------------------------------------------------------------------------

test('whitelist atribut anak: onclick, stroke-dasharray, vector-effect, class, dst ditolak', () => {
  const attrs = [
    'onclick="alert(1)"',
    'onload="x()"',
    'stroke-dasharray="2 2"',
    'vector-effect="non-scaling-stroke"',
    'stroke-linecap="butt"',
    'stroke-linejoin="miter"',
    'stroke-miterlimit="4"',
    'fill-opacity="0.2"',
    'stroke-opacity="0.2"',
    'pointer-events="none"',
    'pathLength="10"',
    'data-foo="bar"',
    'role="img"',
    'aria-label="x"',
    'class="c"',
    'transform="translate(1 1)"',
    'style="x"',
    'opacity="0.5"',
  ];
  for (const attr of attrs) {
    const r = validateSvg(GOOD_SVG_ROOT(`  <path data-role="body" ${attr} d="M4 4h16v16H4z"/>`));
    const key = attr.split('=')[0];
    assert.ok(
      r.some((x) => x.includes(key)),
      `atribut ${attr} harus ditolak, alasan: ${JSON.stringify(r)}`,
    );
  }
  // Titik masuk lewat elemen lain juga ditolak (bukan cuma <path>).
  const onRect = validateSvg(GOOD_SVG_ROOT('  <rect data-role="body" x="4" y="4" width="16" height="16" onclick="x()"/>'));
  assert.ok(onRect.some((r) => /atribut tidak diizinkan di <rect>: onclick/.test(r)));
  const dashCircle = validateSvg(GOOD_SVG_ROOT('  <circle data-role="body" cx="12" cy="12" r="8" stroke-dasharray="2 2"/>'));
  assert.ok(dashCircle.some((r) => /atribut tidak diizinkan di <circle>: stroke-dasharray/.test(r)));
});

test('whitelist atribut anak: atribut yang diizinkan lolos, fill hanya none/currentColor', () => {
  // Semua atribut whitelist pada elemen yang semestinya.
  assert.deepEqual(
    validateSvg(GOOD_SVG_ROOT(
      [
        '  <path data-role="body" data-depth="back" fill="none" fill-rule="evenodd" clip-rule="evenodd" d="M4 4h16v16H4z"/>',
        '  <circle data-role="detail" data-depth="front" cx="12" cy="12" r="1.5" fill="currentColor"/>',
        '  <rect data-role="detail" x="8" y="8" width="4" height="4" rx="1" ry="1"/>',
        '  <line data-role="detail" x1="8" y1="12" x2="16" y2="12"/>',
        '  <ellipse data-role="detail" cx="12" cy="12" rx="2.5" ry="1.5"/>',
      ].join('\n'),
    )),
    [],
  );
  // fill selain none/currentColor ditolak; nilai currentColor diterima.
  for (const badFill of ['fill="red"', 'fill="#000"', 'fill="url(#g)"', 'fill=""']) {
    const r = validateSvg(GOOD_SVG_ROOT(`  <path data-role="body" ${badFill} d="M4 4h16v16H4z"/>`));
    assert.ok(r.some((x) => /atribut terlarang di <path>: fill/.test(x)), `${badFill} harus ditolak`);
  }
  assert.deepEqual(
    validateSvg(GOOD_SVG_ROOT('  <path data-role="body" fill="currentColor" d="M4 4h16v16H4z"/>')),
    [],
  );
});

test('<title>: maksimal satu, hanya teks, tanpa atribut, tanpa anak elemen', () => {
  // Satu title teks biasa: lolos.
  assert.deepEqual(
    validateSvg(GOOD_SVG_ROOT('  <title>Rumah</title>\n  <path data-role="body" d="M4 4h16v16H4z"/>')),
    [],
  );
  // Dua title: ditolak.
  const dup = validateSvg(GOOD_SVG_ROOT(
    '  <title>satu</title>\n  <title>dua</title>\n  <path data-role="body" d="M4 4h16v16H4z"/>',
  ));
  assert.ok(dup.some((r) => /elemen <title> ganda/.test(r)));
  // Title dengan anak elemen: ditolak (entah elemen diizinkan atau tidak).
  for (const inner of ['<title>a<tspan>b</tspan></title>', '<title>a<path d="M4 4h16v16H4z"/></title>']) {
    const r = validateSvg(GOOD_SVG_ROOT(`  ${inner}\n  <path data-role="body" d="M4 4h16v16H4z"/>`));
    assert.ok(r.some((x) => /elemen <title> tidak boleh punya elemen anak/.test(x)), `${inner} harus ditolak`);
  }
  // Title dengan atribut atau tanpa teks: ditolak.
  const attrTitle = validateSvg(GOOD_SVG_ROOT('  <title id="t">a</title>\n  <path data-role="body" d="M4 4h16v16H4z"/>'));
  assert.ok(attrTitle.length > 0);
  const emptyTitle = validateSvg(GOOD_SVG_ROOT('  <title></title>\n  <path data-role="body" d="M4 4h16v16H4z"/>'));
  assert.ok(emptyTitle.some((r) => /elemen <title> harus berisi teks/.test(r)));
});

// ---------------------------------------------------------------------------
// Metadata fixtures (called directly via validateMeta — never via icons/meta)
// ---------------------------------------------------------------------------

test('fixtures/bad/meta: semua meta rusak ditolak dengan alasan yang diharapkan', () => {
  const files = fs.readdirSync(badMetaDir).filter((f) => f.endsWith('.json')).sort();
  assert.ok(files.length >= 10, 'butuh fixture meta rusak lengkap');
  for (const f of files) {
    assert.ok(BAD_META_EXPECT[f], `fixture meta ${f} belum punya ekspektasi di BAD_META_EXPECT`);
    const base = f.slice(0, -5);
    const raw = fs.readFileSync(path.join(badMetaDir, f), 'utf8');
    const reasons = validateMeta(raw, base);
    assert.ok(reasons.length > 0, `${f} seharusnya gagal`);
    assert.ok(
      reasons.some((r) => BAD_META_EXPECT[f].test(r)),
      `${f}: alasan ${JSON.stringify(reasons)} tidak cocok ${BAD_META_EXPECT[f]}`,
    );
  }
  for (const f of Object.keys(BAD_META_EXPECT)) {
    assert.ok(files.includes(f), `fixture meta ${f} hilang dari fixtures/bad/meta`);
  }
});

test('meta valid lolos untuk semua 24 kategori', () => {
  assert.equal(CATEGORIES.length, 24, 'harus ada 24 kategori dari 12-Katalog-2000.md');
  for (const category of CATEGORIES) {
    const reasons = validateMeta(goodMeta('home', { category }), 'home');
    assert.deepEqual(reasons, [], `kategori ${category} seharusnya diterima`);
  }
  assert.deepEqual(validateMeta(goodMeta('arrow-left', { aliases: ['panah kiri', 'back'] }), 'arrow-left'), []);
  assert.deepEqual(validateMeta(JSON.stringify(goodMeta('x')), 'x'), []);
});

test('meta: nama file harus sama dengan name; keywords minimal 2 unik; batch bilangan bulat positif', () => {
  assert.ok(validateMeta(goodMeta('home'), 'rumah').some((r) => /tidak sama dengan nama berkas/.test(r)));
  assert.ok(validateMeta(goodMeta('home', { keywords: { id: ['rumah', 'rumah'], en: ['house', 'main'] } }), 'home').length > 0);
  assert.ok(validateMeta(goodMeta('home', { keywords: { id: ['rumah', 'beranda'], en: ['house'] } }), 'home').some((r) => /keywords\.en butuh minimal 2/.test(r)));
  assert.ok(validateMeta(goodMeta('home', { batch: 1.5 }), 'home').some((r) => /batch/.test(r)));
  assert.ok(validateMeta(goodMeta('home', { batch: -1 }), 'home').some((r) => /batch/.test(r)));
  assert.ok(validateMeta(goodMeta('home', { batch: '1' }), 'home').some((r) => /batch/.test(r)));
});

// ---------------------------------------------------------------------------
// validateAll + CLI contract
// ---------------------------------------------------------------------------

test('validateAll: direktori kosong atau tidak ada -> passed kosong, failed kosong', () => {
  const base = tmpDir();
  const r1 = validateAll({ masterDir: path.join(base, 'm'), metaDir: path.join(base, 'e') });
  assert.deepEqual(r1, { passed: [], failed: {} });
  fs.mkdirSync(path.join(base, 'm'), { recursive: true });
  fs.mkdirSync(path.join(base, 'e'), { recursive: true });
  const r2 = validateAll({ masterDir: path.join(base, 'm'), metaDir: path.join(base, 'e') });
  assert.deepEqual(r2, { passed: [], failed: {} });
});

test('validateAll: pasangan valid lolos; master tanpa meta dan meta tanpa master dilaporkan', () => {
  const base = tmpDir();
  const mDir = path.join(base, 'master');
  const eDir = path.join(base, 'meta');
  fs.mkdirSync(mDir, { recursive: true });
  fs.mkdirSync(eDir, { recursive: true });

  fs.writeFileSync(path.join(mDir, 'home.svg'), GOOD_SVG);
  fs.writeFileSync(path.join(eDir, 'home.json'), JSON.stringify(goodMeta('home')));

  // master tanpa meta
  fs.writeFileSync(path.join(mDir, 'orphan-master.svg'), GOOD_SVG);
  // meta tanpa master
  fs.writeFileSync(path.join(eDir, 'orphan-meta.json'), JSON.stringify(goodMeta('orphan-meta')));
  // master rusak dengan meta benar
  fs.writeFileSync(path.join(mDir, 'broken.svg'), fs.readFileSync(path.join(badSvgDir, 'bad-viewbox.svg'), 'utf8'));
  fs.writeFileSync(path.join(eDir, 'broken.json'), JSON.stringify(goodMeta('broken')));

  const r = validateAll({ masterDir: mDir, metaDir: eDir });
  assert.deepEqual(r.passed, ['home']);
  assert.deepEqual(Object.keys(r.failed).sort(), ['broken', 'orphan-master', 'orphan-meta']);
  assert.ok(r.failed['orphan-master'].some((x) => /meta tidak ditemukan/.test(x)));
  assert.ok(r.failed['orphan-meta'].some((x) => /master tidak ditemukan/.test(x)));
  assert.ok(r.failed.broken.some((x) => /viewBox/.test(x)));
});

test('CLI: build/validate.json berisi {passed, failed}; stdout JSON; exit 1 bila gagal, 0 bila kosong', () => {
  const base = tmpDir();
  const emptyM = path.join(base, 'empty-master');
  const emptyE = path.join(base, 'empty-meta');
  fs.mkdirSync(emptyM, { recursive: true });
  fs.mkdirSync(emptyE, { recursive: true });

  // empty dirs -> exit 0
  const outOk = path.join(base, 'out', 'validate.json');
  const ok = spawnSync(process.execPath, [scripts, '--master', emptyM, '--meta', emptyE, '--out', outOk], { cwd: repo, encoding: 'utf8' });
  assert.equal(ok.status, 0, `exit 0 diharapkan, stderr=${ok.stderr}`);
  const okSummary = JSON.parse(ok.stdout.trim().split('\n').pop());
  assert.deepEqual(okSummary, { total: 0, passed: 0, failed: 0, ok: true });
  assert.deepEqual(JSON.parse(fs.readFileSync(outOk, 'utf8')), { passed: [], failed: {} });

  // failing set -> exit 1, report written, reasons present
  const mDir = path.join(base, 'master');
  const eDir = path.join(base, 'meta');
  fs.mkdirSync(mDir, { recursive: true });
  fs.mkdirSync(eDir, { recursive: true });
  fs.writeFileSync(path.join(mDir, 'home.svg'), GOOD_SVG);
  fs.writeFileSync(path.join(eDir, 'home.json'), JSON.stringify(goodMeta('home')));
  fs.writeFileSync(path.join(mDir, 'broken.svg'), fs.readFileSync(path.join(badSvgDir, 'bad-transform.svg'), 'utf8'));
  fs.writeFileSync(path.join(eDir, 'broken.json'), JSON.stringify(goodMeta('broken')));
  fs.writeFileSync(path.join(mDir, 'lonely.svg'), GOOD_SVG);

  const outBad = path.join(base, 'out', 'validate-bad.json');
  const bad = spawnSync(process.execPath, [scripts, '--master', mDir, '--meta', eDir, '--out', outBad], { cwd: repo, encoding: 'utf8' });
  assert.equal(bad.status, 1, `exit 1 diharapkan, stdout=${bad.stdout} stderr=${bad.stderr}`);
  const summary = JSON.parse(bad.stdout.trim().split('\n').pop());
  assert.deepEqual(summary, { total: 3, passed: 1, failed: 2, ok: false });
  const report = JSON.parse(fs.readFileSync(outBad, 'utf8'));
  assert.deepEqual(report.passed, ['home']);
  assert.deepEqual(Object.keys(report.failed).sort(), ['broken', 'lonely']);
  assert.ok(Array.isArray(report.failed.broken) && report.failed.broken.some((x) => /transform/.test(x)));
  assert.ok(report.failed.lonely.some((x) => /meta tidak ditemukan/.test(x)));
});

test('CLI: argumen tidak dikenal -> exit 2 (tidak crash diam-diam)', () => {
  const r = spawnSync(process.execPath, [scripts, '--bogus'], { cwd: repo, encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /argumen tidak dikenal/);
});
