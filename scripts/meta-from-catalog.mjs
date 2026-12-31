// Generate/refresh icons/meta/<name>.json from catalog/names.json for every existing master.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const cat = JSON.parse(fs.readFileSync(path.join(root, 'catalog', 'names.json'), 'utf8'));
const byName = new Map(cat.map(x => [x.name, x]));
const masters = fs.readdirSync(path.join(root, 'icons', 'master')).filter(f => f.endsWith('.svg')).map(f => f.slice(0, -4));
fs.mkdirSync(path.join(root, 'icons', 'meta'), { recursive: true });
let written = 0, missing = [];
const uniq = a => [...new Set(a.map(s => String(s).trim().toLowerCase()).filter(Boolean))];
for (const name of masters) {
  const c = byName.get(name);
  if (!c) { missing.push(name); continue; }
  const meta = {
    name, category: c.category,
    keywords: { id: uniq(c.keywords.id), en: uniq(c.keywords.en) },
    aliases: c.aliases || [], batch: c.batch,
  };
  const f = path.join(root, 'icons', 'meta', name + '.json');
  fs.writeFileSync(f, JSON.stringify(meta) + '\n');
  written++;
}
console.log(JSON.stringify({ masters: masters.length, metaWritten: written, noCatalogEntry: missing }));
if (missing.length) process.exitCode = 1;
