#!/usr/bin/env node
// T008: review sheets per batch.
//   node scripts/sheet.mjs --batch N [--names a,b] [--themes]
// Writes:
//   review/batch-N.png         master icons of batch N, 10-col grid, 120px cells
//   review/batch-N-themes.png  (with --themes) 10 themes x 7 styles, <=6 icons, 64px cells
// Batch is read from icons/meta/<name>.json; if meta is missing it falls back to
// catalog/names.json (if present), then to --names a,b.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { embedSvg, escapeXml, fmt, renderPng, wrapSvg } from './lib/render.mjs';

export const THEMES = ['garis', 'neon', 'pensil', 'krayon', 'kertas', 'piksel', 'isometrik', 'boneka', 'dot-bulat', 'dot-kotak'];
export const STYLES = ['thin', 'light', 'regular', 'bold', 'solid', 'duotone', 'sharp'];

const GRID = { cols: 10, cell: 120, icon: 84, margin: 24, titleH: 44, labelFont: 12 };
const THEME_GRID = { cell: 64, icon: 44, margin: 24, titleH: 44, labelW: 100, blockTitleH: 28, styleH: 22, blockGap: 18, maxIcons: 6 };
const MAX_COLOR = '#111';

const USAGE = `Pemakaian: node scripts/sheet.mjs --batch N [--names a,b] [--themes]
  --batch N     nomor batch (integer >= 1)
  --names a,b   daftar nama manual (dipakai bila meta & catalog tidak tersedia)
  --themes      tulis juga review/batch-N-themes.png (10 tema x 7 gaya)`;

export function parseArgs(argv) {
  const opts = { batch: null, names: null, themes: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--batch' || a === '-b') opts.batch = argv[++i];
    else if (a.startsWith('--batch=')) opts.batch = a.slice('--batch='.length);
    else if (a === '--names') opts.names = argv[++i];
    else if (a.startsWith('--names=')) opts.names = a.slice('--names='.length);
    else if (a === '--themes') opts.themes = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else console.error(`peringatan: argumen tidak dikenal: ${a}`);
  }
  return opts;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function loadCatalog(root) {
  const file = path.join(root, 'catalog', 'names.json');
  if (!fs.existsSync(file)) return null;
  const data = readJson(file);
  const list = Array.isArray(data) ? data : Array.isArray(data && data.names) ? data.names : null;
  if (!list) return null;
  const map = new Map();
  list.forEach((entry, i) => {
    if (entry && typeof entry.name === 'string') map.set(entry.name, { batch: Number(entry.batch), order: i });
  });
  return map;
}

export function selectIcons(root, batch, namesFilter = null) {
  const masterDir = path.join(root, 'icons', 'master');
  const metaDir = path.join(root, 'icons', 'meta');
  const catalog = loadCatalog(root);
  const masters = fs.existsSync(masterDir)
    ? fs.readdirSync(masterDir).filter((f) => f.toLowerCase().endsWith('.svg')).map((f) => f.slice(0, -4))
    : [];
  const wanted = new Set(namesFilter || []);
  for (const n of wanted) {
    if (!masters.includes(n)) console.error(`peringatan: --names ${n} tidak ada di icons/master`);
  }
  const picked = [];
  for (const name of masters) {
    const meta = readJson(path.join(metaDir, `${name}.json`));
    const metaBatch = meta ? Number(meta.batch) : NaN;
    const cat = catalog ? catalog.get(name) : undefined;
    let b = null;
    if (Number.isInteger(metaBatch)) b = metaBatch;
    else if (cat && Number.isInteger(cat.batch)) b = cat.batch;
    else if (wanted.has(name)) b = batch;
    if (b !== batch) continue;
    picked.push({ name, order: cat ? cat.order : Infinity });
  }
  // Batch order from catalog when available; otherwise alphabetical.
  picked.sort((a, b) => (a.order === b.order ? a.name.localeCompare(b.name) : a.order - b.order));
  return picked.map((p) => p.name);
}

function truncateLabel(name, fontSize = GRID.labelFont, maxPx = 108) {
  const maxChars = Math.max(4, Math.floor(maxPx / (fontSize * 0.58)));
  return name.length <= maxChars ? name : `${name.slice(0, maxChars - 1)}…`;
}

export function buildEmptySvg(batch, note = '') {
  const width = 720;
  const height = 200;
  const body = [
    `<text x="${width / 2}" y="92" font-family="Segoe UI" font-size="22" font-weight="600" fill="#111" text-anchor="middle">${escapeXml(
      `tidak ada ikon untuk batch ${batch}`,
    )}</text>`,
  ];
  if (note) {
    body.push(
      `<text x="${width / 2}" y="126" font-family="Segoe UI" font-size="13" fill="#666" text-anchor="middle">${escapeXml(note)}</text>`,
    );
  }
  return wrapSvg(width, height, body.join('\n'));
}

export function buildGridSvg({ batch, names, readMaster }) {
  const { cols, cell, icon, margin, titleH, labelFont } = GRID;
  const count = names.length;
  const rows = Math.max(1, Math.ceil(count / cols));
  const width = margin * 2 + cols * cell;
  const height = margin * 2 + titleH + rows * cell;
  const parts = [];
  parts.push(
    `<text x="${margin}" y="${margin + 22}" font-family="Segoe UI" font-size="20" font-weight="600" fill="#111">${escapeXml(
      `CAIcon batch ${batch} - ${count} ikon`,
    )}</text>`,
  );
  const gridTop = margin + titleH;
  names.forEach((name, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = margin + col * cell;
    const y = gridTop + row * cell;
    parts.push(
      `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#ffffff" stroke="#d4d4d4" stroke-width="1"/>`,
    );
    const svg = readMaster(name);
    if (svg) parts.push(embedSvg(svg, { x: x + (cell - icon) / 2, y: y + 8, size: icon, color: MAX_COLOR }));
    parts.push(
      `<text x="${fmt(x + cell / 2)}" y="${y + 110}" font-family="Segoe UI" font-size="${labelFont}" fill="#333" text-anchor="middle">${escapeXml(
        truncateLabel(name),
      )}</text>`,
    );
  });
  return { svg: wrapSvg(width, height, parts.join('\n')), width, height };
}

export function buildThemesSvg({ batch, names, readVariant }) {
  const { cell, icon, margin, titleH, labelW, blockTitleH, styleH, blockGap } = THEME_GRID;
  const list = names.slice(0, THEME_GRID.maxIcons);
  const gridW = STYLES.length * cell;
  const blockH = blockTitleH + styleH + THEMES.length * cell;
  const n = Math.max(1, list.length);
  const width = margin * 2 + labelW + gridW;
  const height = margin * 2 + titleH + n * blockH + Math.max(0, n - 1) * blockGap;
  const parts = [];
  parts.push(
    `<text x="${margin}" y="${margin + 22}" font-family="Segoe UI" font-size="20" font-weight="600" fill="#111">${escapeXml(
      `CAIcon batch ${batch} - 10 tema x 7 gaya - ${list.length} ikon`,
    )}</text>`,
  );
  let top = margin + titleH;
  for (const name of list) {
    parts.push(
      `<text x="${margin}" y="${top + 17}" font-family="Segoe UI" font-size="14" font-weight="600" fill="#111">${escapeXml(name)}</text>`,
    );
    const headTop = top + blockTitleH;
    STYLES.forEach((style, c) => {
      const cx = margin + labelW + c * cell + cell / 2;
      parts.push(
        `<text x="${fmt(cx)}" y="${headTop + 15}" font-family="Segoe UI" font-size="11" fill="#555" text-anchor="middle">${escapeXml(
          style,
        )}</text>`,
      );
    });
    const rowsTop = headTop + styleH;
    THEMES.forEach((theme, r) => {
      const y = rowsTop + r * cell;
      parts.push(
        `<text x="${margin + labelW - 8}" y="${fmt(y + cell / 2 + 4)}" font-family="Segoe UI" font-size="11" fill="#333" text-anchor="end">${escapeXml(
          theme,
        )}</text>`,
      );
      STYLES.forEach((style, c) => {
        const x = margin + labelW + c * cell;
        parts.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#ffffff" stroke="#e0e0e0" stroke-width="1"/>`,
        );
        const svg = readVariant(name, theme, style);
        if (svg) {
          parts.push(
            embedSvg(svg, { x: x + (cell - icon) / 2, y: y + (cell - icon) / 2, size: icon, color: MAX_COLOR }),
          );
        } else {
          parts.push(
            `<text x="${fmt(x + cell / 2)}" y="${fmt(y + cell / 2 + 5)}" font-family="Segoe UI" font-size="14" fill="#b0b0b0" text-anchor="middle">-</text>`,
          );
        }
      });
    });
    top += blockH + blockGap;
  }
  return { svg: wrapSvg(width, height, parts.join('\n')), width, height };
}

function writePng(file, buffer) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buffer);
}

function rel(root, file) {
  return path.relative(root, file).split(path.sep).join('/');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE);
    return;
  }
  const batch = opts.batch === null ? 1 : Number(opts.batch);
  if (!Number.isInteger(batch) || batch < 1) {
    console.error(`--batch harus bilangan bulat positif (dapat: ${opts.batch})`);
    process.exit(2);
  }
  const root = process.cwd();
  const namesFilter = opts.names
    ? opts.names
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : null;
  const names = selectIcons(root, batch, namesFilter);
  const outMain = path.join(root, 'review', `batch-${batch}.png`);
  const outThemes = path.join(root, 'review', `batch-${batch}-themes.png`);
  const summary = { batch, icons: names.length, names };

  if (names.length === 0) {
    const mainPng = renderPng(buildEmptySvg(batch, `letakkan master di icons/master dan icons/meta/<nama>.json dengan "batch": ${batch}`));
    writePng(outMain, mainPng);
    summary.main = { file: rel(root, outMain), bytes: mainPng.length };
    if (opts.themes) {
      const themePng = renderPng(buildEmptySvg(batch, 'mode tema x gaya: tidak ada ikon untuk dirender'));
      writePng(outThemes, themePng);
      summary.themes = { file: rel(root, outThemes), bytes: themePng.length };
    }
    console.log(JSON.stringify(summary));
    return;
  }

  const masterDir = path.join(root, 'icons', 'master');
  const grid = buildGridSvg({
    batch,
    names,
    readMaster: (name) => {
      const file = path.join(masterDir, `${name}.svg`);
      try {
        return fs.readFileSync(file, 'utf8');
      } catch {
        return null;
      }
    },
  });
  const gridPng = renderPng(grid.svg, { width: grid.width });
  writePng(outMain, gridPng);
  summary.main = { file: rel(root, outMain), bytes: gridPng.length, width: grid.width, height: grid.height };

  if (opts.themes) {
    const limited = names.slice(0, THEME_GRID.maxIcons);
    const variantCache = new Map();
    const readVariant = (name, theme, style) => {
      const file = path.join(root, 'dist', theme, style, `${name}.svg`);
      if (!variantCache.has(file)) {
        let svg = null;
        try {
          svg = fs.readFileSync(file, 'utf8');
        } catch {
          svg = null;
        }
        variantCache.set(file, svg);
      }
      return variantCache.get(file);
    };
    const themes = buildThemesSvg({ batch, names: limited, readVariant });
    const themesPng = renderPng(themes.svg, { width: themes.width });
    writePng(outThemes, themesPng);
    const totalCells = limited.length * THEMES.length * STYLES.length;
    const filled = [...new Set(limited.flatMap((name) => THEMES.flatMap((t) => STYLES.map((s) => `${t}/${s}/${name}`))))].filter((key) => {
      const [t, s, name] = key.split('/');
      return readVariant(name, t, s) !== null;
    }).length;
    summary.themes = {
      file: rel(root, outThemes),
      bytes: themesPng.length,
      width: themes.width,
      height: themes.height,
      icons: limited.length,
      variants: filled,
      cells: totalCells,
    };
  }
  console.log(JSON.stringify(summary));
}

const invokedDirectly = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  try {
    main();
  } catch (err) {
    console.error(`sheet.mjs gagal: ${err && err.stack ? err.stack : err}`);
    process.exit(1);
  }
}
