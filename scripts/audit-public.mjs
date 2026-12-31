#!/usr/bin/env node
// scripts/audit-public.mjs — audit kebocoran aset Pro di repo publik (T041, PRD 6.4 L4).
//
// Memeriksa dan MELAPORKAN (exit 1 bila ada temuan, 0 bila bersih):
//   1. Tidak ada berkas generator tema Pro (neon, pensil, krayon, kertas, piksel,
//      isometrik, boneka, dot-bulat, dot-kotak) di repo publik selain dist/ yang gitignored.
//   2. dist/ build publik default hanya berisi garis/regular dan garis/solid.
//   3. git ls-files repo publik tidak memuat generator Pro, berkas .env, atau path overrides/.
//   4. Tidak ada secret di git (pola token/api_key/secret panjang); nilai TIDAK dicetak.
//   5. Varian situs hasil generate (site/static/varian, site/build/varian) hanya garis regular+solid.
//
// Pemakaian: node scripts/audit-public.mjs [--clean-dist]
//   --clean-dist  hapus folder tema Pro di dist (dan varian situs hasil generate),
//                 lalu jalankan build default `node scripts/build.mjs` sebelum audit.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

const FREE_THEMES = ['garis'];
const FREE_STYLES = ['regular', 'solid'];
const FREE_PAIRS = new Set(FREE_THEMES.flatMap((t) => FREE_STYLES.map((s) => `${t}/${s}`)));
const PRO_THEMES = [
  'neon', 'pensil', 'krayon', 'kertas', 'piksel',
  'isometrik', 'boneka', 'dot-bulat', 'dot-kotak',
];
const CODE_EXT = new Set(['.mjs', '.js', '.cjs', '.ts', '.mts', '.cts', '.go', '.py', '.rb']);
const SECRET_EXT = new Set(['.pem', '.key', '.p12', '.pfx', '.keystore']);
const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', 'status', 'review', '.svelte-kit', '.vercel', 'coverage',
]);
const DIST_DIR = path.join(ROOT, 'dist');
const VARIANT_DIRS = [
  path.join(ROOT, 'site', 'static', 'varian'),
  path.join(ROOT, 'site', 'build', 'varian'),
];

/** Pola secret. Hanya label yang dicetak; nilai yang cocok tidak pernah ditampilkan. */
const SECRET_PATTERNS = [
  { label: 'bot token assignment', re: /\bTELEGRAM_BOT_TOKEN\s*=\s*\S{8,}/ },
  { label: 'kunci generik = nilai panjang', re: /\b(?:api[_-]?key|apikey|secret|token|password|passwd|pwd|client[_-]?secret)\s*[:=]\s*["']?[A-Za-z0-9_\-./+]{16,}["']?/i },
  { label: 'github token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/ },
  { label: 'openai-style key', re: /\bsk-[A-Za-z0-9_-]{16,}\b/ },
  { label: 'slack token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { label: 'jwt', re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}\b/ },
  { label: 'private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { label: 'aws access key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: 'bearer token', re: /\bBearer\s+[A-Za-z0-9._-]{20,}\b/ },
];

const findings = [];
const notes = [];
const checks = [];

function record(title, problems, detail) {
  const ok = problems.length === 0;
  checks.push({ ok, title, detail: detail || '' });
  if (!ok) findings.push(`${title}${detail ? ` — ${detail}` : ''}`);
}

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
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

function walk(dir, visitFile) {
  if (!isDir(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(full, visitFile);
    } else if (entry.isFile()) {
      visitFile(full, entry.name);
    }
  }
}

function gitZ(args) {
  const out = execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'buffer',
    maxBuffer: 256 * 1024 * 1024,
  });
  return out
    .toString('utf8')
    .split('\0')
    .map((s) => s.trim())
    .filter(Boolean);
}

function stemOf(name) {
  const ext = path.extname(name);
  return { stem: name.slice(0, name.length - ext.length), ext: ext.toLowerCase() };
}

function parseArgs(argv) {
  const opts = { cleanDist: false, help: false };
  for (const arg of argv) {
    if (arg === '--clean-dist') opts.cleanDist = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else {
      console.error(`CAIcon audit: argumen tidak dikenal: ${arg}`);
      console.error('Pemakaian: node scripts/audit-public.mjs [--clean-dist]');
      process.exit(2);
    }
  }
  return opts;
}

const USAGE = `Pemakaian: node scripts/audit-public.mjs [--clean-dist]

  --clean-dist  hapus folder tema Pro di dist (dan varian situs hasil generate),
                lalu jalankan build default \`node scripts/build.mjs\`.
  Keluaran: laporan periksa PASS/TEMUAN; exit 0 bersih, exit 1 ada temuan.`;

/** Hapus subdir yang bukan varian gratis di bawah sebuah folder varian. */
function pruneVariants(dir) {
  const removed = [];
  if (!isDir(dir)) return removed;
  for (const themeEntry of fs.readdirSync(dir, { withFileTypes: true })) {
    const themePath = path.join(dir, themeEntry.name);
    if (!themeEntry.isDirectory()) {
      fs.rmSync(themePath, { force: true });
      removed.push(rel(themePath));
      continue;
    }
    if (!FREE_THEMES.includes(themeEntry.name)) {
      fs.rmSync(themePath, { recursive: true, force: true });
      removed.push(`${rel(themePath)}/`);
      continue;
    }
    for (const styleEntry of fs.readdirSync(themePath, { withFileTypes: true })) {
      const stylePath = path.join(themePath, styleEntry.name);
      if (!styleEntry.isDirectory() || !FREE_STYLES.includes(styleEntry.name)) {
        fs.rmSync(stylePath, { recursive: true, force: true });
        removed.push(`${rel(stylePath)}/`);
      }
    }
  }
  return removed;
}

function cleanDist() {
  const removed = pruneVariants(DIST_DIR);
  for (const vdir of VARIANT_DIRS) removed.push(...pruneVariants(vdir));
  console.log('--- clean-dist ---');
  if (removed.length === 0) {
    console.log('dist: tidak ada folder tema/gaya Pro untuk dihapus');
  } else {
    console.log(`${removed.length} path Pro dihapus dari dist/ dan varian situs:`);
    for (const p of removed.slice(0, 20)) console.log(`  - ${p}`);
    if (removed.length > 20) console.log(`  ... dan ${removed.length - 20} lainnya`);
  }
  console.log('$ node scripts/build.mjs');
  try {
    const out = execFileSync(process.execPath, [path.join('scripts', 'build.mjs')], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    process.stdout.write(out);
    console.log('build default: exit 0');
  } catch (err) {
    if (err.stdout) process.stdout.write(String(err.stdout));
    if (err.stderr) process.stderr.write(String(err.stderr));
    const code = err.status === undefined ? 1 : err.status;
    console.log(`build default: exit ${code}`);
    findings.push(`build default gagal setelah clean-dist (exit ${code})`);
  }
  console.log('');
}

// 1. Generator tema Pro di working tree publik (di luar dist/ yang gitignored).
function checkProGeneratorsInTree() {
  const title = '1. Tidak ada berkas generator tema Pro di repo publik';
  const hits = [];
  walk(ROOT, (full, name) => {
    const { stem, ext } = stemOf(name);
    if (!PRO_THEMES.includes(stem)) return;
    if (CODE_EXT.has(ext)) hits.push(rel(full));
    else if (full.split(path.sep).includes('generators') && ext === '.svg') hits.push(rel(full));
  });
  // Direktori generator: hanya garis.mjs yang boleh ada.
  const genDir = path.join(ROOT, 'scripts', 'generators');
  if (isDir(genDir)) {
    for (const name of fs.readdirSync(genDir)) {
      if (name !== 'garis.mjs' && !hits.includes(rel(path.join(genDir, name)))) {
        hits.push(rel(path.join(genDir, name)));
      }
    }
  }
  for (const hit of hits) notes.push(`  generator Pro ditemukan: ${hit}`);
  record(title, hits, hits.length ? `${hits.length} berkas: ${hits.join(', ')}` : 'hanya scripts/generators/garis.mjs');
}

// 2. dist/ hanya berisi garis/regular dan garis/solid.
function checkDist() {
  const title = '2. dist/ build publik hanya garis/regular dan garis/solid';
  if (!isDir(DIST_DIR)) {
    notes.push('  dist/ belum ada; jalankan `node scripts/build.mjs` atau audit dengan --clean-dist');
    record(title, [], 'dist belum ada (tidak ada temuan)');
    return;
  }
  const bad = [];
  const counts = {};
  for (const themeEntry of fs.readdirSync(DIST_DIR, { withFileTypes: true })) {
    const themePath = path.join(DIST_DIR, themeEntry.name);
    if (!themeEntry.isDirectory()) {
      bad.push(rel(themePath));
      continue;
    }
    if (!FREE_THEMES.includes(themeEntry.name)) {
      let n = 0;
      walk(themePath, () => { n += 1; });
      bad.push(`${rel(themePath)}/ (${n} berkas)`);
      continue;
    }
    for (const styleEntry of fs.readdirSync(themePath, { withFileTypes: true })) {
      const stylePath = path.join(themePath, styleEntry.name);
      if (!styleEntry.isDirectory()) {
        bad.push(rel(stylePath));
        continue;
      }
      const key = `${themeEntry.name}/${styleEntry.name}`;
      if (!FREE_PAIRS.has(key)) {
        let n = 0;
        walk(stylePath, () => { n += 1; });
        bad.push(`${rel(stylePath)}/ (${n} berkas)`);
        continue;
      }
      counts[key] = fs.readdirSync(stylePath).filter((f) => f.endsWith('.svg')).length;
    }
  }
  for (const b of bad) notes.push(`  varian Pro di dist: ${b}`);
  const okSummary = Object.entries(counts)
    .sort()
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');
  record(title, bad, bad.length ? `temuan: ${bad.join('; ')}` : okSummary || 'kosong');
}

// 3. git ls-files bersih dari generator Pro, .env, overrides/.
function checkTrackedFiles(tracked) {
  const title = '3. git ls-files tidak memuat generator Pro, .env, atau path overrides/';
  const bad = [];
  for (const file of tracked) {
    const base = path.posix.basename(file);
    const { stem, ext } = stemOf(base);
    const segments = file.split('/');
    if (PRO_THEMES.includes(stem) && (CODE_EXT.has(ext) || (segments.includes('generators') && ext === '.svg'))) {
      bad.push(`${file} (generator Pro)`);
      continue;
    }
    if (segments.includes('overrides')) {
      bad.push(`${file} (overrides/)`);
      continue;
    }
    if (base === '.env' || base.startsWith('.env.') || base === 'id_rsa' || base === 'id_ed25519') {
      bad.push(`${file} (kunci rahasia)`);
      continue;
    }
    if (SECRET_EXT.has(ext)) bad.push(`${file} (kunci rahasia)`);
  }
  for (const b of bad) notes.push(`  ter-track di git: ${b}`);
  record(title, bad, bad.length ? `${bad.length} path: ${bad.join(', ')}` : `${tracked.length} berkas tracked bersih`);
}

// 4. Scan secret di git ls-files; nilai tidak pernah dicetak.
function checkSecrets(tracked) {
  const title = '4. Tidak ada secret di git (pola token/api_key/secret)';
  const hits = [];
  let scanned = 0;
  for (const file of tracked) {
    const full = path.join(ROOT, file);
    if (!isFile(full)) continue;
    let stat;
    try {
      stat = fs.statSync(full);
    } catch {
      continue;
    }
    if (stat.size > 1024 * 1024) continue;
    let buf;
    try {
      buf = fs.readFileSync(full);
    } catch {
      continue;
    }
    const head = buf.subarray(0, Math.min(buf.length, 8000));
    if (head.includes(0)) continue; // biner
    const text = buf.toString('utf8');
    scanned += 1;
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      for (const pattern of SECRET_PATTERNS) {
        if (pattern.re.test(line)) {
          // Jangan pernah mencetak isi baris/nilai; hanya lokasi + label pola.
          hits.push({ file, line: i + 1, label: pattern.label });
          break;
        }
      }
    }
  }
  for (const h of hits) notes.push(`  kandidat secret: ${h.file}:${h.line} [${h.label}] (nilai disembunyikan)`);
  record(
    title,
    hits,
    hits.length
      ? `${hits.length} kandidat: ${hits.map((h) => `${h.file}:${h.line} [${h.label}]`).join(', ')} (nilai tidak ditampilkan)`
      : `${scanned} berkas teks dipindai, 0 kandidat`,
  );
}

// 5. Varian situs hasil generate (gitignored) hanya garis regular+solid.
function checkSiteVariants() {
  const title = '5. Varian situs (site/static/varian, site/build/varian) hanya garis regular+solid';
  const bad = [];
  const present = [];
  for (const dir of VARIANT_DIRS) {
    if (!isDir(dir)) continue;
    present.push(rel(dir));
    for (const themeEntry of fs.readdirSync(dir, { withFileTypes: true })) {
      const themePath = path.join(dir, themeEntry.name);
      if (!themeEntry.isDirectory()) {
        bad.push(rel(themePath));
        continue;
      }
      if (!FREE_THEMES.includes(themeEntry.name)) {
        let n = 0;
        walk(themePath, () => { n += 1; });
        bad.push(`${rel(themePath)}/ (${n} berkas)`);
        continue;
      }
      for (const styleEntry of fs.readdirSync(themePath, { withFileTypes: true })) {
        const stylePath = path.join(themePath, styleEntry.name);
        if (!styleEntry.isDirectory() || !FREE_STYLES.includes(styleEntry.name)) {
          let n = 0;
          if (styleEntry.isDirectory()) walk(stylePath, () => { n += 1; });
          bad.push(`${rel(stylePath)}/ (${n} berkas)`);
        }
      }
    }
  }
  for (const b of bad) notes.push(`  varian Pro di situs: ${b}`);
  record(
    title,
    bad,
    bad.length
      ? `temuan: ${bad.join('; ')} (jalankan ulang \`npm run build\` di site/ setelah dist bersih)`
      : present.length
        ? `bersih di ${present.join(', ')}`
        : 'folder varian situs belum ada',
  );
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }

  console.log('CAIcon audit publik (T041) — PRD 6.4 L4: aset Pro tidak ada di build publik');
  console.log(`repo: ${ROOT}`);
  console.log('');

  if (opts.cleanDist) cleanDist();

  let tracked;
  try {
    tracked = gitZ(['ls-files', '-z']);
  } catch (err) {
    console.error(`CAIcon audit: gagal menjalankan git ls-files: ${err.message}`);
    return 2;
  }

  checkProGeneratorsInTree();
  checkDist();
  checkTrackedFiles(tracked);
  checkSecrets(tracked);
  checkSiteVariants();

  console.log('--- hasil ---');
  for (const c of checks) {
    console.log(`${c.ok ? 'PASS' : 'TEMUAN'}  ${c.title}`);
    if (c.detail) console.log(`      ${c.detail}`);
  }
  if (notes.length) {
    console.log('');
    console.log('--- rincian ---');
    for (const n of notes) console.log(n);
  }
  console.log('');
  if (findings.length === 0) {
    console.log('KESIMPULAN: BERSIH — 0 temuan (5/5 pemeriksaan PASS). Exit 0.');
    return 0;
  }
  console.log(`KESIMPULAN: ${findings.length} TEMUAN — exit 1.`);
  for (const f of findings) console.log(`  - ${f}`);
  return 1;
}

process.exitCode = main();
