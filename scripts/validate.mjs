#!/usr/bin/env node
// CAIcon validator — reads icons/master/*.svg + icons/meta/*.json, writes build/validate.json:
//   { "passed": [name...], "failed": { name: [reason...] } }
// Prints a JSON summary to stdout. Exit 1 if anything failed, 0 otherwise (including empty dirs).
//
// Optional flags (defaults are the contract paths, relative to cwd):
//   --master <dir>   master SVG directory (default icons/master)
//   --meta <dir>     metadata directory   (default icons/meta)
//   --out <file>     report path          (default build/validate.json)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateSvg, validateMeta } from './lib/svgrules.mjs';

function listFiles(dir, ext) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    if (e && (e.code === 'ENOENT' || e.code === 'ENOTDIR')) return [];
    throw e;
  }
  return entries
    .filter((d) => d.isFile() && d.name.toLowerCase().endsWith(ext))
    .map((d) => d.name)
    .sort();
}

/**
 * Validate a pair of master/meta directories.
 * @returns {{passed: string[], failed: Record<string, string[]>}}
 */
export function validateAll({ masterDir, metaDir, labels = {} } = {}) {
  const mDir = masterDir || path.join(process.cwd(), 'icons', 'master');
  const eDir = metaDir || path.join(process.cwd(), 'icons', 'meta');
  const masterLabel = labels.master || 'icons/master';
  const metaLabel = labels.meta || 'icons/meta';

  const masterFiles = listFiles(mDir, '.svg');
  const metaFiles = listFiles(eDir, '.json');
  const masterNames = new Map(masterFiles.map((f) => [f.slice(0, -4), f]));
  const metaNames = new Map(metaFiles.map((f) => [f.slice(0, -5), f]));
  const allNames = [...new Set([...masterNames.keys(), ...metaNames.keys()])].sort();

  const passed = [];
  const failed = {};

  for (const name of allNames) {
    const reasons = [];
    if (masterNames.has(name)) {
      const file = path.join(mDir, masterNames.get(name));
      try {
        const text = fs.readFileSync(file, 'utf8');
        reasons.push(...validateSvg(text));
      } catch (e) {
        reasons.push(`master tidak bisa dibaca: ${e.message}`);
      }
    } else {
      reasons.push(`master tidak ditemukan: ${masterLabel}/${name}.svg`);
    }
    if (metaNames.has(name)) {
      const file = path.join(eDir, metaNames.get(name));
      try {
        const text = fs.readFileSync(file, 'utf8');
        reasons.push(...validateMeta(text, name));
      } catch (e) {
        reasons.push(`meta tidak bisa dibaca: ${e.message}`);
      }
    } else {
      reasons.push(`meta tidak ditemukan: ${metaLabel}/${name}.json`);
    }
    if (reasons.length) failed[name] = reasons;
    else passed.push(name);
  }

  return { passed, failed };
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--master' || a === '--meta' || a === '--out') {
      const v = argv[i + 1];
      if (!v) throw new Error(`opsi ${a} butuh nilai`);
      opts[a.slice(2)] = v;
      i++;
    } else if (a === '--help' || a === '-h') {
      opts.help = true;
    } else {
      throw new Error(`argumen tidak dikenal: ${a}`);
    }
  }
  return opts;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  if (opts.help) {
    console.log('pemakaian: node scripts/validate.mjs [--master <dir>] [--meta <dir>] [--out <file>]');
    return;
  }
  const cwd = process.cwd();
  const masterDir = opts.master ? path.resolve(cwd, opts.master) : path.join(cwd, 'icons', 'master');
  const metaDir = opts.meta ? path.resolve(cwd, opts.meta) : path.join(cwd, 'icons', 'meta');
  const outFile = opts.out ? path.resolve(cwd, opts.out) : path.join(cwd, 'build', 'validate.json');

  const result = validateAll({
    masterDir,
    metaDir,
    labels: { master: opts.master || 'icons/master', meta: opts.meta || 'icons/meta' },
  });
  const failedNames = Object.keys(result.failed).sort();
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(result, null, 2) + '\n');

  const summary = {
    total: result.passed.length + failedNames.length,
    passed: result.passed.length,
    failed: failedNames.length,
    ok: failedNames.length === 0,
  };
  console.log(JSON.stringify(summary));
  process.exitCode = failedNames.length ? 1 : 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) main();
