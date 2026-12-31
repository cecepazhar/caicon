// Generate site/src/lib/icons.json + site/static/varian/* from repo sources.
// Sources: catalog/names.json (2450 names), icons/meta/*.json, icons/master/*.svg, dist/<theme>/<style>/<name>.svg
// Run from site/: node scripts/generate-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(__dirname, '..');
const ROOT = path.resolve(SITE, '..');

export const THEMES = ['garis', 'neon', 'pensil', 'krayon', 'kertas', 'piksel', 'isometrik', 'boneka', 'dot-bulat', 'dot-kotak'];
export const STYLES = ['thin', 'light', 'regular', 'bold', 'solid', 'duotone', 'sharp'];

const namesPath = path.join(ROOT, 'catalog', 'names.json');
const metaDir = path.join(ROOT, 'icons', 'meta');
const masterDir = path.join(ROOT, 'icons', 'master');
const distDir = path.join(ROOT, 'dist');
const outJson = path.join(SITE, 'src', 'lib', 'icons.json');
const staticVar = path.join(SITE, 'static', 'varian');

if (!fs.existsSync(namesPath)) {
  console.error('Missing ' + namesPath);
  process.exit(1);
}
const names = JSON.parse(fs.readFileSync(namesPath, 'utf8'));

// fresh static/varian so stale variants never leak into the build
fs.rmSync(staticVar, { recursive: true, force: true });

let availableCount = 0;
let variantFiles = 0;
const icons = [];

for (const entry of names) {
  const name = entry.name;
  const metaPath = path.join(metaDir, name + '.json');
  const masterPath = path.join(masterDir, name + '.svg');
  let meta = null;
  if (fs.existsSync(metaPath) && fs.existsSync(masterPath)) {
    try {
      meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch {
      meta = null;
    }
  }
  const available = !!meta;
  const base = {
    name,
    category: (meta && meta.category) || entry.category,
    keywords: (meta && meta.keywords) || entry.keywords,
    aliases: (meta && meta.aliases) || entry.aliases || [],
    batch: (meta && meta.batch) || entry.batch,
    available
  };

  if (!available) {
    icons.push({ ...base, svgInline: null, path: null, variants: {} });
    continue;
  }

  // variants available in dist for this icon
  const variants = {};
  let fallbackSvg = null;
  for (const theme of THEMES) {
    for (const style of STYLES) {
      const src = path.join(distDir, theme, style, name + '.svg');
      if (!fs.existsSync(src)) continue;
      if (!variants[theme]) variants[theme] = [];
      variants[theme].push(style);
      // copy into site/static/varian so the static build serves them
      const dst = path.join(staticVar, theme, style, name + '.svg');
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      variantFiles++;
      if (!fallbackSvg) fallbackSvg = fs.readFileSync(src, 'utf8').trim();
    }
  }
  // prefer garis/regular as the inline preview
  const regular = path.join(distDir, 'garis', 'regular', name + '.svg');
  let svgInline = null;
  if (fs.existsSync(regular)) svgInline = fs.readFileSync(regular, 'utf8').trim();
  else if (fallbackSvg) svgInline = fallbackSvg;
  else svgInline = fs.readFileSync(masterPath, 'utf8').trim();

  const hasRegular = (variants.garis || []).includes('regular');
  icons.push({
    ...base,
    svgInline,
    path: hasRegular ? `/varian/garis/regular/${name}.svg` : null,
    variants
  });
  availableCount++;
}

fs.mkdirSync(path.dirname(outJson), { recursive: true });
const json = JSON.stringify(icons);
fs.writeFileSync(outJson, json + '\n');

const categories = [...new Set(names.map((n) => n.category))].sort();
console.log(
  `generated ${path.relative(ROOT, outJson)}: ${icons.length} icons, ${availableCount} available, ` +
    `${variantFiles} variant files copied, ${categories.length} categories, ${(json.length / 1024).toFixed(1)} KB`
);
