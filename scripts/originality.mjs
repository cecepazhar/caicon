// Originality check: compare icons/master/*.svg geometry against lucide-static (read-only).
// Contract: node scripts/originality.mjs
//   - reads all icons/master/*.svg (cwd of the process)
//   - reads every SVG in node_modules/lucide-static/icons/*.svg
//   - writes build/originality.json = { checked, lucide, identical, suspect }
//   - prints the same JSON summary to stdout
//   - exit 1 if any identical path, else exit 0
// Lucide geometry is only inspected in memory; only icon NAMES ever land in the report.
// Never copy lucide path data into the repo, fixtures or bukti.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normalizeSvg,
  tokensEqual,
  jaccard,
  signatureOf,
  SUSPECT_JACCARD,
} from './lib/normalize-path.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));

export function defaultLucideDir() {
  const candidates = [
    path.join(process.cwd(), 'node_modules', 'lucide-static', 'icons'),
    path.resolve(scriptDir, '..', 'node_modules', 'lucide-static', 'icons'),
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return candidates[candidates.length - 1];
}

function readDirSafe(dir) {
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
}

// Normalise every lucide SVG into in-memory structures (never written out).
export function loadLucide(lucideDir) {
  const items = [];
  for (const file of readDirSafe(lucideDir).filter((f) => f.toLowerCase().endsWith('.svg')).sort()) {
    let svg;
    try {
      svg = fs.readFileSync(path.join(lucideDir, file), 'utf8');
    } catch {
      continue;
    }
    const norm = normalizeSvg(svg);
    items.push({
      name: file.replace(/\.svg$/i, ''),
      tokens: norm.tokens,
      numbers: norm.numbers,
      structure: norm.structure,
      signature: signatureOf(norm.tokens),
    });
  }
  return items;
}

export function checkOriginality(options = {}) {
  const cwd = options.cwd || process.cwd();
  const masterDir = options.masterDir || path.join(cwd, 'icons', 'master');
  const lucideDir = options.lucideDir || defaultLucideDir();
  const outFile = options.outFile || path.join(cwd, 'build', 'originality.json');

  const lucide = loadLucide(lucideDir);
  const bySignature = new Map();
  const byNumCount = new Map();
  for (const item of lucide) {
    if (!bySignature.has(item.signature)) bySignature.set(item.signature, []);
    bySignature.get(item.signature).push(item);
    const size = item.numbers.size;
    if (!byNumCount.has(size)) byNumCount.set(size, []);
    byNumCount.get(size).push(item);
  }

  const identical = [];
  const suspect = [];
  const masterFiles = readDirSafe(masterDir)
    .filter((f) => f.toLowerCase().endsWith('.svg'))
    .sort();

  for (const file of masterFiles) {
    const name = file.replace(/\.svg$/i, '');
    let svg;
    try {
      svg = fs.readFileSync(path.join(masterDir, file), 'utf8');
    } catch {
      continue;
    }
    const norm = normalizeSvg(svg);
    const signature = signatureOf(norm.tokens);

    // 1) identical: same shape signature + every number within 1e-3 relative (or zero).
    const identHits = (bySignature.get(signature) || [])
      .filter((c) => tokensEqual(c.tokens, norm.tokens))
      .map((c) => c.name)
      .sort();
    if (identHits.length) {
      identical.push({ name, lucide: identHits[0] });
      continue;
    }

    // 2) suspect: high numeric-token Jaccard (>= 0.8) with similar drawing structure.
    const size = norm.numbers.size;
    if (size < 2 || norm.structure.size === 0) continue;
    const lo = Math.max(1, Math.ceil(size * SUSPECT_JACCARD));
    const hi = Math.floor(size / SUSPECT_JACCARD);
    let best = null;
    for (let sz = lo; sz <= hi; sz++) {
      const bucket = byNumCount.get(sz);
      if (!bucket) continue;
      for (const c of bucket) {
        const numJ = jaccard(norm.numbers, c.numbers);
        if (numJ < SUSPECT_JACCARD) continue;
        const structJ = jaccard(norm.structure, c.structure);
        if (structJ < SUSPECT_JACCARD) continue;
        const score = Math.round(numJ * 1000) / 1000;
        if (!best || score > best.score || (score === best.score && c.name < best.lucide)) {
          best = { name, lucide: c.name, score };
        }
      }
    }
    if (best) suspect.push(best);
  }

  const result = {
    checked: masterFiles.length,
    lucide: lucide.length,
    identical,
    suspect,
  };

  try {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(result, null, 2) + '\n');
  } catch (err) {
    console.error(`originality: cannot write ${outFile}: ${err.message}`);
  }
  return result;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const selfPath = path.resolve(fileURLToPath(import.meta.url));
if (invokedPath && invokedPath.toLowerCase() === selfPath.toLowerCase()) {
  const result = checkOriginality();
  console.log(JSON.stringify(result));
  process.exit(result.identical.length ? 1 : 0);
}
