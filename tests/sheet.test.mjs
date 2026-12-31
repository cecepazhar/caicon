// T008: tests for scripts/sheet.mjs (review sheet per batch).
// Test 1 uses temporary valid masters in the repo (removed in finally) and requires
// review/batch-99.png to exist with size > 2KB. Other tests run in isolated temp
// workspaces so the repo tree stays clean.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHEET = path.join(ROOT, 'scripts', 'sheet.mjs');
const TEST_BATCH = 99;
const TEST_ICON_COUNT = 12;

// Valid master per docs/CONTRACTS.md (so a concurrent validate run never breaks).
const VALID_MASTER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-eye="12,11">
  <path data-role="body" d="M4 11 12 3l8 8h-2v9H6v-9z"/>
  <path data-role="detail" d="M9.5 20v-5h5v5"/>
</svg>
`;

function validMeta(name, batch) {
  return `${JSON.stringify({
    name,
    category: 'navigation',
    keywords: { id: ['uji', 'lembar'], en: ['test', 'sheet'] },
    aliases: [],
    batch,
  })}\n`;
}

function runSheet(args, cwd) {
  return spawnSync(process.execPath, [SHEET, ...args], { cwd, encoding: 'utf8', timeout: 120000 });
}

function pngInfo(buffer) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buffer.subarray(0, 8).equals(sig), 'PNG magic bytes');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function makeTempWorkspace() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'caicon-sheet-'));
}

function writeMaster(workspace, name, batch, { meta = true } = {}) {
  const masterDir = path.join(workspace, 'icons', 'master');
  fs.mkdirSync(masterDir, { recursive: true });
  fs.writeFileSync(path.join(masterDir, `${name}.svg`), VALID_MASTER);
  if (meta) {
    const metaDir = path.join(workspace, 'icons', 'meta');
    fs.mkdirSync(metaDir, { recursive: true });
    fs.writeFileSync(path.join(metaDir, `${name}.json`), validMeta(name, batch));
  }
}

test('batch grid renders review/batch-99.png from temporary masters (> 2KB)', () => {
  const created = [];
  const outPng = path.join(ROOT, 'review', `batch-${TEST_BATCH}.png`);
  const names = Array.from({ length: TEST_ICON_COUNT }, (_, i) => `zzq-sheet-${String(i + 1).padStart(2, '0')}`);
  try {
    fs.rmSync(outPng, { force: true });
    for (const name of names) {
      writeMaster(ROOT, name, TEST_BATCH);
      created.push(path.join(ROOT, 'icons', 'master', `${name}.svg`));
      created.push(path.join(ROOT, 'icons', 'meta', `${name}.json`));
    }
    const res = runSheet(['--batch', String(TEST_BATCH)], ROOT);
    assert.equal(res.status, 0, `sheet exit 0 (stderr: ${res.stderr})`);
    const summary = JSON.parse(res.stdout.trim().split(/\r?\n/).pop());
    assert.equal(summary.batch, TEST_BATCH);
    assert.equal(summary.icons, TEST_ICON_COUNT);
    assert.ok(fs.existsSync(outPng), 'review/batch-99.png exists');
    const buffer = fs.readFileSync(outPng);
    assert.ok(buffer.length > 2 * 1024, `size > 2KB (got ${buffer.length})`);
    const info = pngInfo(buffer);
    // 10 cols, 120px cells, 2 rows for 12 icons.
    assert.equal(info.width, 24 * 2 + 10 * 120);
    assert.equal(info.height, 24 * 2 + 44 + Math.ceil(TEST_ICON_COUNT / 10) * 120);
  } finally {
    for (const file of created) fs.rmSync(file, { force: true });
  }
});

test('batch with no icons writes a PNG message and exits 0', () => {
  const emptyBatch = 987654;
  const outPng = path.join(ROOT, 'review', `batch-${emptyBatch}.png`);
  try {
    fs.rmSync(outPng, { force: true });
    const res = runSheet(['--batch', String(emptyBatch)], ROOT);
    assert.equal(res.status, 0, `exit 0 (stderr: ${res.stderr})`);
    assert.ok(fs.existsSync(outPng), 'empty-batch PNG exists');
    const buffer = fs.readFileSync(outPng);
    assert.ok(buffer.length > 0, 'PNG is not empty');
    pngInfo(buffer);
  } finally {
    fs.rmSync(outPng, { force: true });
  }
});

test('falls back to --names when meta and catalog are absent (temp workspace)', () => {
  const workspace = makeTempWorkspace();
  try {
    writeMaster(workspace, 'alpha', 0, { meta: false });
    writeMaster(workspace, 'beta', 0, { meta: false });
    const res = runSheet(['--batch', '5', '--names', 'beta,alpha', '--themes'], workspace);
    assert.equal(res.status, 0, `exit 0 (stderr: ${res.stderr})`);
    const summary = JSON.parse(res.stdout.trim().split(/\r?\n/).pop());
    assert.equal(summary.icons, 2);
    // --names order is not a batch order; without catalog/order fallback is alphabetical.
    assert.deepEqual(summary.names, ['alpha', 'beta']);
    const gridPng = path.join(workspace, 'review', 'batch-5.png');
    const themesPng = path.join(workspace, 'review', 'batch-5-themes.png');
    assert.ok(fs.existsSync(gridPng), 'batch-5.png exists');
    assert.ok(fs.existsSync(themesPng), 'batch-5-themes.png exists');
    assert.ok(fs.readFileSync(gridPng).length > 2 * 1024, 'grid PNG > 2KB');
    assert.ok(fs.readFileSync(themesPng).length > 2 * 1024, 'themes PNG > 2KB');
    const info = pngInfo(fs.readFileSync(themesPng));
    // 2 icon blocks: margin*2 + title + 2*blockH + gap; width = margin*2 + labelW + 7*64.
    assert.equal(info.width, 24 * 2 + 100 + 7 * 64);
    assert.equal(info.height, 24 * 2 + 44 + 2 * (28 + 22 + 10 * 64) + 18);
    assert.equal(summary.themes.icons, 2);
    assert.equal(summary.themes.variants, 0);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('--themes matrix reads dist/<tema>/<gaya>/<nama>.svg and marks missing cells', () => {
  const workspace = makeTempWorkspace();
  try {
    for (let i = 1; i <= 8; i++) writeMaster(workspace, `ikon-${String(i).padStart(2, '0')}`, 7);
    // Only the first 6 icons must appear; seed 2 variants for icon-01 and 1 for icon-02.
    const variants = [
      ['garis', 'regular', 'ikon-01'],
      ['garis', 'bold', 'ikon-01'],
      ['neon', 'thin', 'ikon-02'],
    ];
    for (const [theme, style, name] of variants) {
      const dir = path.join(workspace, 'dist', theme, style);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${name}.svg`), VALID_MASTER);
    }
    const res = runSheet(['--batch', '7', '--themes'], workspace);
    assert.equal(res.status, 0, `exit 0 (stderr: ${res.stderr})`);
    const summary = JSON.parse(res.stdout.trim().split(/\r?\n/).pop());
    assert.equal(summary.icons, 8, 'summary lists all batch icons');
    assert.equal(summary.themes.icons, 6, 'themes matrix caps at 6 icons');
    assert.equal(summary.themes.cells, 6 * 10 * 7);
    assert.equal(summary.themes.variants, 3);
    const buffer = fs.readFileSync(path.join(workspace, 'review', 'batch-7-themes.png'));
    assert.ok(buffer.length > 2 * 1024, 'themes PNG > 2KB');
    const info = pngInfo(buffer);
    assert.equal(info.height, 24 * 2 + 44 + 6 * (28 + 22 + 10 * 64) + 5 * 18);
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});
