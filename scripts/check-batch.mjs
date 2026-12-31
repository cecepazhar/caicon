// Per-batch master checker (does NOT touch build/validate.json, safe to run in parallel).
// Usage: node scripts/check-batch.mjs --batch N [--names a,b] [--verbose]
//   exit 0 = all masters of the batch exist and pass the master rules
//   exit 1 = at least one missing or invalid
import fs from 'node:fs';
import path from 'node:path';
import { validateSvg } from './lib/svgrules.mjs';

const root = process.cwd();
const argv = process.argv.slice(2);
const arg = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null; };
const verbose = argv.includes('--verbose');
let names = [];
if (arg('--names')) names = arg('--names').split(',').map(s => s.trim()).filter(Boolean);
else {
  const batch = Number(arg('--batch'));
  if (!batch) { console.error('pakai: node scripts/check-batch.mjs --batch N | --names a,b'); process.exit(2); }
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog', 'names.json'), 'utf8'));
  names = catalog.filter(x => x.batch === batch).map(x => x.name);
}
const missing = [], invalid = {};
for (const n of names) {
  const f = path.join(root, 'icons', 'master', `${n}.svg`);
  if (!fs.existsSync(f)) { missing.push(n); continue; }
  const res = validateSvg(fs.readFileSync(f, 'utf8'));
  const errs = Array.isArray(res) ? res : (res && res.errors) || (res && res.ok === false ? ['invalid'] : []);
  if (errs.length) invalid[n] = errs;
}
const total = names.length, ok = total - missing.length - Object.keys(invalid).length;
console.log(JSON.stringify({ names: total, ok, missing: missing.length, invalid: Object.keys(invalid).length }));
if (missing.length) console.log('missing: ' + missing.join(' '));
if (verbose || Object.keys(invalid).length) {
  for (const [n, e] of Object.entries(invalid)) console.log(`${n}: ${e.join('; ')}`);
}
process.exit(missing.length || Object.keys(invalid).length ? 1 : 0);
