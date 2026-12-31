import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, '..', 'src', 'icons', 'home.svelte'), 'utf8');
const out = compile(src, { filename: 'home.svelte', generate: 'server' });
console.log('warnings:', out.warnings.map(w => w.message));
const modPath = path.join(here, 'home.mjs');
fs.writeFileSync(modPath, out.js.code, 'utf8');
const mod = await import(pathToFileURL(modPath).href);
const Comp = mod.default;
for (const props of [{}, { size: 32, color: '#f00', strokeWidth: 1.5 }, { weight: 'thin' }, { weight: 'sharp' }, { weight: 'solid' }, { weight: 'duotone' }, { label: 'Rumah' }, { label: 'Rumah', weight: 'solid' }]) {
  const r = render(Comp, { props });
  console.log('PROPS', JSON.stringify(props));
  console.log(r.body.slice(0, 600));
}
