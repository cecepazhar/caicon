#!/usr/bin/env node
// scripts/build.mjs — pipeline build CAIcon.
// Kontrak (docs/CONTRACTS.md, 04-Arsitektur-Teknis.md):
//   node scripts/build.mjs [--theme <t>] [--style <s>] [--names a,b]
//   default: semua master icons/master, tema garis, gaya regular+solid (gratis).
//   Keluaran: dist/<theme>/<style>/<name>.svg
//   Cache: build/cache.json (hash master + versi generator + tema/gaya).
//   Ringkasan stdout: {"built":N,"skipped":N,"failed":N}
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

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

const MASTER_DIR = path.resolve(process.env.CAICON_MASTER_DIR || path.join(ROOT, 'icons', 'master'));
const DIST_DIR = path.resolve(process.env.CAICON_DIST_DIR || path.join(ROOT, 'dist'));
const CACHE_FILE = path.resolve(
  process.env.CAICON_CACHE_FILE || path.join(ROOT, 'build', 'cache.json'),
);
const PRO_DIR = path.resolve(process.env.CAICON_PRO_DIR || path.join(ROOT, '..', 'caicon-pro'));
const PRO_GEN_DIR = path.join(PRO_DIR, 'generators');

const USAGE = `Pemakaian: node scripts/build.mjs [--theme <t>[,<t>]] [--style <s>[,<s>]] [--names a,b]

  --theme   tema (default: garis). Pilihan: ${THEMES.join(', ')}
  --style   gaya (default: regular,solid untuk tema gratis). Pilihan: ${STYLES.join(', ')}
  --names   daftar nama master dipisah koma (default: semua di icons/master)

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
  const opts = { theme: null, style: null, names: null, help: false };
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

function writeCache(cache) {
  const sorted = {};
  for (const key of Object.keys(cache.entries).sort()) sorted[key] = cache.entries[key];
  const body = JSON.stringify({ version: 1, entries: sorted }, null, 2) + '\n';
  fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
  const tmp = `${CACHE_FILE}.tmp`;
  fs.writeFileSync(tmp, body, 'utf8');
  fs.renameSync(tmp, CACHE_FILE);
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

  // Baca master; yang tidak lolos parse diabaikan.
  const requestedNames = opts.names
    ? [...new Set(opts.names.split(',').map((s) => s.trim()).filter(Boolean))]
    : null;

  const masters = [];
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
      const content = fs.readFileSync(full, 'utf8');
      if (!parseMaster(content)) {
        if (requestedNames) {
          console.error(`CAIcon build: master ${file} tidak lolos parse, dilewati`);
        }
        continue;
      }
      masters.push({ name, content });
    }
  } else if (requestedNames) {
    console.error(`CAIcon build: folder master tidak ada: ${MASTER_DIR}`);
  }

  let built = 0;
  let skipped = 0;
  let failed = 0;

  // Nama yang diminta tapi master validnya tidak ada dihitung gagal.
  if (requestedNames) {
    const found = new Set(masters.map((m) => m.name));
    for (const name of requestedNames) {
      if (!found.has(name)) {
        failed += 1;
        console.error(`CAIcon build: master tidak ditemukan atau tidak valid: ${name}`);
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
        const key = sha256(`${outRel}\0${gen.version}\0${master.content}`);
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
          const out = gen.generate(master.content, style);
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
