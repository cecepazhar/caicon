// Merge catalog/parts/part-*.json -> catalog/names.json (ordered, batch-assigned).
// Batch 1 = the 50 pilot names of catalog/07-Daftar-Ikon.csv (in CSV order);
// batches 2..N = sequential chunks of 50 from the remaining catalog order.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const QUOTA = {
  navigation: 80, arrows: 140, actions: 160, 'status-security': 110, 'account-people': 100,
  communication: 100, 'files-folders': 140, 'editor-text': 130, 'media-audio-video': 140,
  'device-hardware': 130, 'development-server': 140, 'data-chart': 90, 'business-commerce': 150,
  finance: 90, 'time-calendar': 60, 'maps-transport': 140, 'weather-nature': 100, health: 60,
  education: 50, 'food-drink': 80, 'home-building': 70, 'sport-hobby': 60, 'shapes-symbols': 60,
  'indonesia-daily': 70,
};
const partsDir = path.join(root, 'catalog', 'parts');
const parts = fs.readdirSync(partsDir).filter(f => /^part-\d+\.json$/.test(f)).sort();
if (!parts.length) { console.error('no parts'); process.exit(1); }
const byCat = new Map();
const seen = new Map();
for (const p of parts) {
  const d = JSON.parse(fs.readFileSync(path.join(partsDir, p), 'utf8'));
  for (const c of d.categories || []) {
    const cat = c.category;
    if (!(cat in QUOTA)) throw new Error(`unknown category ${cat} in ${p}`);
    if (byCat.has(cat)) throw new Error(`category ${cat} appears twice (${p})`);
    byCat.set(cat, c.icons);
  }
}
const errors = [];
for (const [cat, quota] of Object.entries(QUOTA)) {
  const list = byCat.get(cat);
  if (!list) { errors.push(`missing category ${cat}`); continue; }
  if (list.length !== quota) errors.push(`${cat}: ${list.length} != ${quota}`);
  for (const ic of list) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(ic.name)) errors.push(`${cat}: bad name ${ic.name}`);
    if (seen.has(ic.name)) errors.push(`duplicate name ${ic.name} (${seen.get(ic.name)} & ${cat})`);
    seen.set(ic.name, cat);
    if (!ic.keywords || !Array.isArray(ic.keywords.id) || ic.keywords.id.length < 2) errors.push(`${ic.name}: keywords.id < 2`);
    if (!ic.keywords || !Array.isArray(ic.keywords.en) || ic.keywords.en.length < 2) errors.push(`${ic.name}: keywords.en < 2`);
  }
}
// pilot order
const csv = fs.readFileSync(path.join(root, 'catalog', '07-Daftar-Ikon.csv'), 'utf8').trim().split(/\r?\n/).slice(1);
const pilot = csv.map(l => l.split(',')[1]);
for (const n of pilot) if (!seen.has(n)) errors.push(`pilot name missing from catalog: ${n}`);
if (errors.length) { console.error(errors.slice(0, 40).join('\n')); console.error(`TOTAL ERRORS ${errors.length}`); process.exit(1); }

const order = [];
const push = (cat, ic) => order.push({ name: ic.name, category: cat, keywords: ic.keywords, aliases: ic.aliases || [] });
for (const n of pilot) { const cat = seen.get(n); push(cat, byCat.get(cat).find(x => x.name === n)); }
for (const cat of Object.keys(QUOTA)) for (const ic of byCat.get(cat)) if (!pilot.includes(ic.name)) push(cat, ic);

const out = order.map((ic, i) => ({ ...ic, batch: i < 50 ? 1 : 1 + Math.ceil((i - 49) / 50) }));
fs.writeFileSync(path.join(root, 'catalog', 'names.json'), JSON.stringify(out, null, 0));
const batches = new Set(out.map(x => x.batch));
console.log(JSON.stringify({ total: out.length, categories: Object.keys(QUOTA).length, batches: batches.size, lastBatch: Math.max(...batches) }));
