#!/usr/bin/env node
// scripts/build.mjs — pipeline build CAIcon.
// Kontrak (docs/CONTRACTS.md, 04-Arsitektur-Teknis.md):
//   node scripts/build.mjs [--theme <t>] [--style <s>] [--names a,b]
//   default: semua master icons/master, tema garis, gaya regular+solid (gratis).
//   Keluaran: dist/<theme>/<style>/<name>.svg
//   Cache: build/cache.json (hash master + versi generator + tema/gaya).
//   Ringkasan stdout: {"built":N,"skipped":N,"failed":N}
//   Gerbang validasi: master yang gagal validate (build/validate.json bila ada,
//   atau validasi internal via svgrules) ditolak -> exit 3 (kecuali --force).
//   Varian Pro yang diminta tanpa folder ../caicon-pro/generators -> exit 2.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  THEMES,
  STYLES,
  GENERATOR_VERSION as GARIS_VERSION,
  parseMaster,
  isFreeVariant,
} from './lib/garis-core.mjs';
import { validateSvg } from './lib/svgrules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

const MASTER_DIR = path.resolve(process.env.CAICON_MASTER_DIR || path.join(ROOT, 'icons', 'master'));
const DIST_DIR = path.resolve(process.env.CAICON_DIST_DIR || path.join(ROOT, 'dist'));
const CACHE_FILE = path.resolve(
  process.env.CAICON_CACHE_FILE || path.join(ROOT, 'build', 'cache.json'),
);
const VALIDATE_FILE = path.resolve(
  process.env.CAICON_VALIDATE_FILE || path.join(ROOT, 'build', 'validate.json'),
);
const PRO_DIR = path.resolve(process.env.CAICON_PRO_DIR || path.join(ROOT, '..', 'caicon-pro'));
const PRO_GEN_DIR = path.join(PRO_DIR, 'generators');
const PRO_OVERRIDE_DIR = path.join(PRO_DIR, 'overrides');
const EXIT_GATE = 3;

const USAGE = `Pemakaian: node scripts/build.mjs [--theme <t>[,<t>]] [--style <s>[,<s>]] [--names a,b] [--force]

  --theme   tema (default: garis). Pilihan: ${THEMES.join(', ')}
  --style   gaya (default: regular,solid untuk tema gratis). Pilihan: ${STYLES.join(', ')}
  --names   daftar nama master dipisah koma (default: semua di icons/master)
  --force   tetap bangun master yang gagal validasi (gerbang validate dilewati)

Gerbang validasi menolak master yang tercantum di build/validate.json (atau gagal
validasi internal bila laporan belum ada) dengan exit 3, tanpa menulis dist-nya.
Varian gratis di repo publik: garis/regular dan garis/solid.
Varian lain (termasuk tema Pro) membutuhkan generator di ${PRO_GEN_DIR}.`;

function fail(message) {
  console.error(`CAIcon build: ${message}`);
  process.exit(2);
}

function parseList(value, label, allowed) {
  const items = value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length === 0) fail(`daftar ${label} kosong`);
  for (const item of items) {
    if (!allowed.includes(item)) {
      fail(`${label} tidak dikenal: "${item}". Pilihan: ${allowed.join(', ')}`);
    }
  }
  return items;
}

function parseArgs(argv) {
  const opts = { theme: null, style: null, names: null, help: false, force: false };
  for (let i = 0; i < argv.length; i += 1) {
    let arg = argv[i];
    let value;
    const eq = arg.indexOf('=');
    if (arg.startsWith('--') && eq !== -1) {
      value = arg.slice(eq + 1);
      arg = arg.slice(0, eq);
    }
    const takeValue = () => {
      if (value !== undefined) return value;
      i += 1;
      if (i >= argv.length) fail(`opsi ${arg} butuh nilai`);
      return argv[i];
    };
    switch (arg) {
      case '--theme':
        opts.theme = takeValue();
        break;
      case '--style':
        opts.style = takeValue();
        break;
      case '--names':
        opts.names = takeValue();
        break;
      case '--force':
        opts.force = true;
        break;
      case '--help':
      case '-h':
        opts.help = true;
        break;
      default:
        fail(`argumen tidak dikenal: ${arg}\n\n${USAGE}`);
    }
  }
  return opts;
}

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function readCache() {
  try {
    const raw = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    if (raw && typeof raw.entries === 'object' && raw.entries !== null) return raw;
  } catch {
    // cache rusak / belum ada -> mulai kosong
  }
  return { version: 1, entries: {} };
}

function readValidateReport() {
  let raw;
  try {
    raw = fs.readFileSync(VALIDATE_FILE, 'utf8');
  } catch {
    return null;
  }
  try {
    const data = JSON.parse(raw);
    if (
      data &&
      typeof data === 'object' &&
      data.failed &&
      typeof data.failed === 'object' &&
      !Array.isArray(data.failed)
    ) {
      return { source: VALIDATE_FILE, failed: data.failed };
    }
  } catch {
    // laporan rusak -> jatuh ke validasi internal
  }
  return null;
}

function writeCache(cache) {
  const sorted = {};
  for (const key of Object.keys(cache.entries).sort()) sorted[key] = cache.entries[key];
  const body = JSON.stringify({ version: 1, entries: sorted }, null, 2) + '\n';
  fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
  const tmp = `${CACHE_FILE}.tmp`;
  fs.writeFileSync(tmp, body, 'utf8');
  fs.renameSync(tmp, CACHE_FILE);
}

// Override manual: caicon-pro/overrides/<tema>/<nama>-<gaya>.svg dipakai apa adanya.
// Dianggap lolos validasi minimal bila tidak kosong, berisi <svg, dan viewBox="0 0 24 24".
function readOverride(theme, style, name) {
  const file = path.join(PRO_OVERRIDE_DIR, theme, `${name}-${style}.svg`);
  if (!isFile(file)) return null;
  let content;
  try {
    content = fs.readFileSync(file, 'utf8');
  } catch (err) {
    return { file, error: `tidak bisa dibaca: ${err.message}` };
  }
  if (content.trim() === '') return { file, error: 'berkas kosong' };
  if (!content.includes('<svg')) return { file, error: 'tidak berisi <svg' };
  if (!/viewBox\s*=\s*["']0 0 24 24["']/.test(content)) {
    return { file, error: 'viewBox="0 0 24 24" tidak ada' };
  }
  return { file, content };
}

async function loadGenerator(theme, needsPro) {
  if (theme === 'garis') {
    const mod = await import('./generators/garis.mjs');
    if (typeof mod.generate !== 'function') fail('generator garis tidak mengekspor generate()');
    return { generate: mod.generate, version: mod.GENERATOR_VERSION || GARIS_VERSION };
  }
  if (!/^[a-z][a-z0-9-]*$/.test(theme)) fail(`nama tema tidak valid: ${theme}`);
  const file = path.join(PRO_GEN_DIR, `${theme}.mjs`);
  if (!isFile(file)) {
    fail(
      `generator untuk tema "${theme}" tidak ditemukan di ${PRO_GEN_DIR} (berkas ${theme}.mjs tidak ada).` +
        (needsPro ? ' Varian Pro hanya tersedia bila repo privat caicon-pro terpasang.' : ''),
    );
  }
  let mod;
  try {
    mod = await import(pathToFileURL(file).href);
  } catch (err) {
    fail(`gagal memuat generator tema "${theme}" dari ${file}: ${err.message}`);
  }
  if (typeof mod.generate !== 'function') {
    fail(`generator tema "${theme}" (${file}) tidak mengekspor generate()`);
  }
  return { generate: mod.generate, version: mod.GENERATOR_VERSION || '0' };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }

  const themes = opts.theme ? parseList(opts.theme, 'tema', THEMES) : ['garis'];
  const styles = opts.style
    ? parseList(opts.style, 'gaya', STYLES)
    : themes.includes('garis')
      ? ['regular', 'solid']
      : [...STYLES];

  // Gerbang Pro: varian apa pun di luar garis/regular dan garis/solid butuh folder generator Pro.
  const proVariants = [];
  for (const theme of themes) {
    for (const style of styles) {
      if (!isFreeVariant(theme, style)) proVariants.push(`${theme}/${style}`);
    }
  }
  if (proVariants.length > 0 && !isDir(PRO_GEN_DIR)) {
    console.error(
      `CAIcon build: varian Pro diminta (${proVariants.join(', ')}), tetapi folder generator Pro\n` +
        `  ${PRO_GEN_DIR}\n` +
        `tidak ditemukan. Build publik hanya mendukung garis/regular dan garis/solid.\n` +
        `Pasang repo privat caicon-pro di sebelah repo ini (atau set CAICON_PRO_DIR) lalu ulangi.`,
    );
    return 2;
  }

  // Muat generator yang dibutuhkan.
  const generators = new Map();
  for (const theme of themes) {
    generators.set(theme, await loadGenerator(theme, proVariants.length > 0));
  }

  // Baca master; gerbang validasi menolak yang tidak valid, parseMaster menyaring sisanya.
  const requestedNames = opts.names
    ? [...new Set(opts.names.split(',').map((s) => s.trim()).filter(Boolean))]
    : null;

  const candidates = [];
  if (isDir(MASTER_DIR)) {
    const files = fs
      .readdirSync(MASTER_DIR)
      .filter((f) => f.toLowerCase().endsWith('.svg'))
      .sort();
    for (const file of files) {
      const name = file.slice(0, -4);
      if (requestedNames && !requestedNames.includes(name)) continue;
      const full = path.join(MASTER_DIR, file);
      if (!isFile(full)) continue;
      candidates.push({ name, file, content: fs.readFileSync(full, 'utf8') });
    }
  } else if (requestedNames) {
    console.error(`CAIcon build: folder master tidak ada: ${MASTER_DIR}`);
  }

  // Gerbang validasi: pakai build/validate.json bila ada, jika tidak validasi internal cepat.
  const report = readValidateReport();
  const gateSource = report ? report.source : 'validasi internal svgrules';
  const rejected = [];
  const allowed = [];
  for (const c of candidates) {
    let reasons;
    if (report) {
      const entry = Object.prototype.hasOwnProperty.call(report.failed, c.name)
        ? report.failed[c.name]
        : null;
      reasons = entry ? (Array.isArray(entry) && entry.length ? entry : ['tercantum di failed']) : [];
    } else {
      reasons = validateSvg(c.content);
    }
    if (reasons.length === 0) {
      allowed.push(c);
    } else if (opts.force) {
      console.error(`CAIcon build: --force: master tidak valid tetap dibangun: ${c.name} (${reasons[0]})`);
      allowed.push(c);
    } else {
      rejected.push({ name: c.name, reasons });
    }
  }
  if (rejected.length > 0) {
    const lines = rejected
      .map((r) => `  - ${r.name}: ${r.reasons.join('; ')}`)
      .join('\n');
    console.error(
      `CAIcon build: master tidak valid ditolak (${gateSource}):\n${lines}\n` +
        `Perbaiki master atau jalankan ulang dengan --force untuk memaksa build.`,
    );
  }

  const masters = [];
  for (const c of allowed) {
    if (!parseMaster(c.content)) {
      if (requestedNames) {
        console.error(`CAIcon build: master ${c.file} tidak lolos parse, dilewati`);
      }
      continue;
    }
    masters.push(c);
  }

  let built = 0;
  let skipped = 0;
  let failed = 0;

  // Nama yang diminta tapi masternya tidak ada dihitung gagal.
  if (requestedNames) {
    const present = new Set(candidates.map((m) => m.name));
    for (const name of requestedNames) {
      if (!present.has(name)) {
        failed += 1;
        console.error(`CAIcon build: master tidak ditemukan: ${name}`);
      }
    }
  }

  const cache = readCache();
  let cacheChanged = false;

  for (const theme of themes) {
    const gen = generators.get(theme);
    for (const style of styles) {
      for (const master of masters) {
        const outRel = `${theme}/${style}/${master.name}.svg`;
        const outAbs = path.join(DIST_DIR, theme, style, `${master.name}.svg`);
        const override = readOverride(theme, style, master.name);
        if (override && override.error) {
          failed += 1;
          console.error(`CAIcon build: override tidak valid: ${override.file} (${override.error})`);
          continue;
        }
        const overrideHash = override ? sha256(override.content) : '';
        const key = sha256(`${outRel}\0${gen.version}\0${master.content}\0${overrideHash}`);
        const entry = cache.entries[key];

        // Cache hit: master + versi generator sama dan berkas dist utuh -> lewati.
        if (
          entry &&
          entry.out === outRel &&
          typeof entry.hash === 'string' &&
          isFile(outAbs) &&
          sha256(fs.readFileSync(outAbs)) === entry.hash
        ) {
          skipped += 1;
          continue;
        }

        try {
          let out;
          if (override) {
            console.error(`CAIcon build: override dipakai: ${override.file}`);
            out = override.content;
          } else {
            out = gen.generate(master.content, style);
          }
          if (typeof out !== 'string' || out.trim() === '') {
            throw new Error('generator mengembalikan string kosong');
          }
          const outHash = sha256(out);
          let existing = null;
          try {
            existing = fs.readFileSync(outAbs);
          } catch {
            existing = null;
          }
          const record = { hash: outHash, out: outRel };
          if (existing && sha256(existing) === outHash) {
            skipped += 1;
            if (!entry || entry.hash !== outHash || entry.out !== outRel) {
              cache.entries[key] = record;
              cacheChanged = true;
            }
            continue;
          }
          fs.mkdirSync(path.dirname(outAbs), { recursive: true });
          fs.writeFileSync(outAbs, out, 'utf8');
          cache.entries[key] = record;
          cacheChanged = true;
          built += 1;
        } catch (err) {
          failed += 1;
          console.error(`CAIcon build: gagal ${outRel}: ${err.message}`);
        }
      }
    }
  }

  // Buang entri cache yang berkas keluarannya sudah tidak ada (mis. dist dihapus).
  for (const [key, entry] of Object.entries(cache.entries)) {
    if (!entry || typeof entry.out !== 'string' || !isFile(path.join(DIST_DIR, entry.out))) {
      delete cache.entries[key];
      cacheChanged = true;
    }
  }

  if (cacheChanged || !isFile(CACHE_FILE)) {
    writeCache(cache);
  }

  console.log(JSON.stringify({ built, skipped, failed }));
  if (rejected.length > 0) return EXIT_GATE;
  return failed > 0 ? 1 : 0;
}

main()
  .then((code) => {
    if (typeof code === 'number' && code !== 0) process.exitCode = code;
  })
  .catch((err) => {
    console.error(`CAIcon build: ${err && err.stack ? err.stack : err}`);
    process.exitCode = 1;
  });
