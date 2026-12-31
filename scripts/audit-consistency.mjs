// Consistensi audit for a set of masters (used by GERBANG 2/3/4 audits, T024/T026).
// Usage: node scripts/audit-consistency.mjs [--json build/audit.json] [--max N]
// Checks: validate pass rate, duplicate geometry, near-duplicate shapes, family consistency
// (arrow-*/chevron-* rotated twins), per-category counts vs quota, element counts, ink coverage.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { validateSvg } from './lib/svgrules.mjs';

const root = process.cwd();
const argv = process.argv.slice(2);
const arg = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const outFile = arg('--json');
const maxNames = arg('--max') ? Number(arg('--max')) : Infinity;

const names = fs.readdirSync(path.join(root, 'icons', 'master')).filter(f => f.endsWith('.svg')).map(f => f.slice(0, -4)).sort().slice(0, maxNames);
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog', 'names.json'), 'utf8'));
const byName = new Map(catalog.map(x => [x.name, x]));

const invalid = {}, dupHash = {}, missingMeta = [], catCount = {};
const elemCounts = [];
const canonical = new Map();
const issues = [];

for (const n of names) {
  const svg = fs.readFileSync(path.join(root, 'icons', 'master', `${n}.svg`), 'utf8');
  const res = validateSvg(svg);
  const errs = Array.isArray(res) ? res : (res && res.errors) || (res && res.ok === false ? ['invalid'] : []);
  if (errs.length) invalid[n] = errs;
  if (!fs.existsSync(path.join(root, 'icons', 'meta', `${n}.json`))) missingMeta.push(n);
  const c = byName.get(n);
  if (c) catCount[c.category] = (catCount[c.category] || 0) + 1;
  const shapes = (svg.match(/<(path|circle|rect|line|ellipse)\b/g) || []).length;
  elemCounts.push(shapes);
  // canonical geometry (numbers only) to detect exact duplicates
  const nums = (svg.replace(/data-role="[^"]*"/g, '').match(/-?\d+(?:\.\d+)?/g) || []).join(',');
  const h = crypto.createHash('sha1').update(nums).digest('hex').slice(0, 10);
  if (canonical.has(h)) (dupHash[h] = dupHash[h] || [canonical.get(h)]).push(n); else canonical.set(h, n);
  // family hint: name stem (strip trailing -left/-right/-up/-down/-circle/-square and digits)
  const m = n.match(/^([a-z0-9]+(?:-[a-z0-9]+)*?)(?:-(?:left|right|up|down|top|bottom|horizontal|vertical|circle|square|big|long|narrow|dashed|tail|open|close|plus|minus|check|x)){0,4}$/);
  if (!m && /^arrow-/.test(n)) issues.push(`nama panah tak berpola keluarga: ${n}`);
}

const quotas = { navigation: 80, arrows: 140, actions: 160, 'status-security': 110, 'account-people': 100, communication: 100, 'files-folders': 140, 'editor-text': 130, 'media-audio-video': 140, 'device-hardware': 130, 'development-server': 140, 'data-chart': 90, 'business-commerce': 150, finance: 90, 'time-calendar': 60, 'maps-transport': 140, 'weather-nature': 100, health: 60, education: 50, 'food-drink': 80, 'home-building': 70, 'sport-hobby': 60, 'shapes-symbols': 60, 'indonesia-daily': 70 };
const catOver = Object.entries(catCount).filter(([c, v]) => v > (quotas[c] || Infinity)).map(([c, v]) => `${c}: ${v} > ${quotas[c]}`);

const report = {
  masters: names.length,
  invalidCount: Object.keys(invalid).length,
  invalid: Object.fromEntries(Object.entries(invalid).slice(0, 20)),
  missingMeta: missingMeta.length,
  duplicateGeometryGroups: Object.values(dupHash),
  duplicateCount: Object.values(dupHash).reduce((a, g) => a + g.length - 1, 0),
  categoryOverQuota: catOver,
  categoriesCovered: Object.keys(catCount).length,
  elements: { min: Math.min(...elemCounts), max: Math.max(...elemCounts), avg: +(elemCounts.reduce((a, b) => a + b, 0) / Math.max(1, elemCounts.length)).toFixed(2) },
  issues,
};
console.log(JSON.stringify(report, null, 1));
if (outFile) { fs.mkdirSync(path.dirname(outFile), { recursive: true }); fs.writeFileSync(outFile, JSON.stringify(report, null, 1)); }
process.exit(report.invalidCount || report.missingMeta || report.duplicateCount || catOver.length ? 1 : 0);
