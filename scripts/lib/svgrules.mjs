// CAIcon — master SVG & metadata rules.
// Source of truth: docs/CONTRACTS.md ("Master SVG", "Metadata"), 03-Spesifikasi-Desain.md,
// 12-Katalog-2000.md (24 categories). Pure functions, no I/O, no dependencies beyond svgmini.
import { parseSvg } from './svgmini.mjs';

export const CATEGORIES = [
  'navigation', 'arrows', 'actions', 'status-security', 'account-people', 'communication',
  'files-folders', 'editor-text', 'media-audio-video', 'device-hardware', 'development-server',
  'data-chart', 'business-commerce', 'finance', 'time-calendar', 'maps-transport',
  'weather-nature', 'health', 'education', 'food-drink', 'home-building', 'sport-hobby',
  'shapes-symbols', 'indonesia-daily',
];

export const ALLOWED_ELEMENTS = ['path', 'circle', 'rect', 'line', 'ellipse', 'title'];
export const SHAPE_ELEMENTS = ['path', 'circle', 'rect', 'line', 'ellipse'];
export const KNOWN_FORBIDDEN_ELEMENTS = [
  'g', 'defs', 'linearGradient', 'radialGradient', 'text', 'tspan', 'textPath', 'script',
  'image', 'use', 'mask', 'clipPath', 'filter', 'style', 'pattern', 'symbol', 'marker',
  'foreignObject', 'animate', 'animateTransform', 'set',
];
export const MAX_SHAPES = 12;
export const SAFE_MIN = 2;
export const SAFE_MAX = 22;
export const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const ROOT_REQUIRED = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': '2',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
};
const ROOT_ALLOWED = new Set([...Object.keys(ROOT_REQUIRED), 'data-eye', 'width', 'height', 'class']);
const ROOT_FORBIDDEN = new Set(['transform', 'style', 'id', 'opacity', 'filter']);
const CHILD_FORBIDDEN = new Set(['transform', 'style', 'id', 'class', 'opacity', 'filter', 'stroke', 'stroke-width']);
// Whitelist atribut anak (shape): selain ini ditolak, termasuk onclick, vector-effect, stroke-dasharray, dll.
const CHILD_ALLOWED = new Set([
  'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
  'width', 'height', 'points', 'data-role', 'data-depth',
  'fill', 'fill-rule', 'clip-rule',
]);
const CHILD_FILL_ALLOWED = new Set(['none', 'currentColor']);
const NUM_RE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/** Parse a numeric attribute string. Returns {v, dec} or null. */
export function parseNum(raw) {
  if (typeof raw !== 'string') return null;
  const t = raw.trim();
  if (!NUM_RE.test(t)) return null;
  const v = Number(t);
  if (!Number.isFinite(v)) return null;
  const eIdx = t.search(/[eE]/);
  let dec = 0;
  if (eIdx === -1) {
    const dot = t.indexOf('.');
    if (dot !== -1) dec = t.slice(dot + 1).replace(/0+$/, '').length;
  } else {
    // scientific notation: treat as >3 decimals unless the value is exactly on 0.001 grid
    dec = Math.abs(Math.abs(v) * 1000 - Math.round(Math.abs(v) * 1000)) < 1e-9 ? 0 : 4;
  }
  return { v, dec, raw: t };
}

export const isHalfStep = (v) => Math.abs(v * 2 - Math.round(v * 2)) < 1e-9;

const trimNum = (v) => String(Math.round(v * 1000) / 1000);

// ---------------------------------------------------------------------------
// Master SVG
// ---------------------------------------------------------------------------

export function validateSvg(text) {
  const reasons = [];
  let root;
  try {
    root = parseSvg(text);
  } catch (e) {
    return [`SVG tidak bisa diparse: ${e.message}`];
  }
  if (root.name !== 'svg') return [`root harus <svg>, ditemukan <${root.name}>`];

  const A = root.attrs;
  for (const a of Object.keys(A)) {
    if (ROOT_FORBIDDEN.has(a)) reasons.push(`atribut terlarang di root: ${a}`);
    else if (!ROOT_ALLOWED.has(a)) reasons.push(`atribut root tidak diizinkan: ${a}`);
  }
  for (const [k, want] of Object.entries(ROOT_REQUIRED)) {
    if (!(k in A)) { reasons.push(`atribut root wajib hilang: ${k}`); continue; }
    const got = k === 'viewBox' ? A[k].trim().split(/\s+/).join(' ') : A[k].trim();
    if (got !== want) reasons.push(`${k} harus "${want}", ditemukan "${A[k]}"`);
  }
  if (root.text.trim()) reasons.push('root <svg> tidak boleh berisi teks langsung');

  if (!('data-eye' in A)) {
    reasons.push('atribut root wajib hilang: data-eye');
  } else {
    const m = /^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*,\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*$/.exec(A['data-eye']);
    if (!m) {
      reasons.push(`data-eye harus dua angka "x,y", ditemukan "${A['data-eye']}"`);
    } else {
      const ex = Number(m[1]);
      const ey = Number(m[2]);
      if (!(ex >= SAFE_MIN && ex <= SAFE_MAX && ey >= SAFE_MIN && ey <= SAFE_MAX)) {
        reasons.push(`data-eye di luar area aman [${SAFE_MIN},${SAFE_MAX}]: "${A['data-eye']}"`);
      }
    }
  }

  let shapeCount = 0;
  let bodyCount = 0;
  let titleCount = 0;
  for (const child of root.children) {
    const tag = child.name;
    if (!ALLOWED_ELEMENTS.includes(tag)) {
      const banned = KNOWN_FORBIDDEN_ELEMENTS.includes(tag) ? ' (dilarang)' : '';
      reasons.push(`elemen tidak diizinkan: <${tag}>${banned}`);
      continue;
    }
    for (const [a, val] of Object.entries(child.attrs)) {
      if (CHILD_FORBIDDEN.has(a)) { reasons.push(`atribut terlarang di <${tag}>: ${a}`); continue; }
      if (!CHILD_ALLOWED.has(a)) {
        reasons.push(`atribut tidak diizinkan di <${tag}>: ${a}`);
        continue;
      }
      if (a === 'fill' && !CHILD_FILL_ALLOWED.has(val.trim())) {
        reasons.push(`atribut terlarang di <${tag}>: fill (hanya fill="none" atau fill="currentColor" yang boleh)`);
      }
    }
    if (tag === 'title') {
      titleCount++;
      if (titleCount > 1) reasons.push(`elemen <title> ganda (maksimal 1)`);
      if (Object.keys(child.attrs).length) {
        reasons.push(`elemen <title> tidak boleh punya atribut: ${Object.keys(child.attrs).join(', ')}`);
      }
      if (child.children.length) reasons.push('elemen <title> tidak boleh punya elemen anak');
      if (!child.text.trim()) reasons.push('elemen <title> harus berisi teks');
      continue;
    }

    shapeCount++;
    if (child.children.length || child.text.trim()) {
      reasons.push(`elemen <${tag}> tidak boleh punya elemen/teks anak`);
    }
    const role = child.attrs['data-role'];
    if (role !== undefined) {
      if (role === 'body') bodyCount++;
      else if (role !== 'detail') {
        reasons.push(`data-role tidak valid di <${tag}>: "${role}" (hanya body|detail)`);
      }
    }
    const depth = child.attrs['data-depth'];
    if (depth !== undefined && depth !== 'back' && depth !== 'front') {
      reasons.push(`data-depth tidak valid di <${tag}>: "${depth}" (hanya back|front)`);
    }
    reasons.push(...checkShapeGeometry(tag, child.attrs));
  }

  if (shapeCount < 1) reasons.push('jumlah elemen bentuk 0 (minimal 1 elemen bentuk)');
  if (shapeCount > MAX_SHAPES) reasons.push(`jumlah elemen bentuk ${shapeCount} melebihi maksimal ${MAX_SHAPES}`);
  if (bodyCount < 1) reasons.push('tidak ada elemen bentuk dengan data-role="body"');

  return reasons;
}

function checkShapeGeometry(tag, attrs) {
  const out = [];
  const num = (key, { required = false, half = false } = {}) => {
    const raw = attrs[key];
    if (raw === undefined) {
      if (required) out.push(`<${tag}> wajib punya atribut ${key}`);
      return null;
    }
    const p = parseNum(raw);
    if (!p) { out.push(`<${tag}> ${key} bukan angka valid: "${raw}"`); return null; }
    if (p.dec > 3) out.push(`presisi berlebih di <${tag}> ${key}="${raw}" (maksimal 3 desimal)`);
    if (half && !isHalfStep(p.v)) out.push(`<${tag}> ${key}="${raw}" bukan kelipatan 0.5`);
    return p.v;
  };
  const range = (label, v, lo = SAFE_MIN, hi = SAFE_MAX) => {
    if (v === null) return;
    if (!(v >= lo && v <= hi)) out.push(`<${tag}> ${label}=${trimNum(v)} di luar area aman [${SAFE_MIN},${SAFE_MAX}]`);
  };

  switch (tag) {
    case 'circle': {
      const cx = num('cx', { required: true, half: true });
      const cy = num('cy', { required: true, half: true });
      const r = num('r', { required: true, half: true });
      if (r !== null && r <= 0) out.push('<circle> r harus > 0');
      range('cx', cx); range('cy', cy);
      if (cx !== null && r !== null) { range('cx-r', cx - r); range('cx+r', cx + r); }
      if (cy !== null && r !== null) { range('cy-r', cy - r); range('cy+r', cy + r); }
      break;
    }
    case 'ellipse': {
      const cx = num('cx', { required: true, half: true });
      const cy = num('cy', { required: true, half: true });
      const rx = num('rx', { required: true, half: true });
      const ry = num('ry', { required: true, half: true });
      if (rx !== null && rx <= 0) out.push('<ellipse> rx harus > 0');
      if (ry !== null && ry <= 0) out.push('<ellipse> ry harus > 0');
      range('cx', cx); range('cy', cy);
      if (cx !== null && rx !== null) { range('cx-rx', cx - rx); range('cx+rx', cx + rx); }
      if (cy !== null && ry !== null) { range('cy-ry', cy - ry); range('cy+ry', cy + ry); }
      break;
    }
    case 'rect': {
      const x = num('x', { required: true, half: true });
      const y = num('y', { required: true, half: true });
      const w = num('width', { required: true, half: true });
      const h = num('height', { required: true, half: true });
      if (w !== null && w <= 0) out.push('<rect> width harus > 0');
      if (h !== null && h <= 0) out.push('<rect> height harus > 0');
      if ('rx' in attrs) num('rx', { half: false });
      if ('ry' in attrs) num('ry', { half: false });
      range('x', x); range('y', y);
      if (x !== null && w !== null) range('x+width', x + w);
      if (y !== null && h !== null) range('y+height', y + h);
      break;
    }
    case 'line': {
      const x1 = num('x1', { required: true, half: true });
      const y1 = num('y1', { required: true, half: true });
      const x2 = num('x2', { required: true, half: true });
      const y2 = num('y2', { required: true, half: true });
      range('x1', x1); range('y1', y1); range('x2', x2); range('y2', y2);
      break;
    }
    case 'path': {
      const d = attrs.d;
      if (typeof d !== 'string' || !d.trim()) { out.push('<path> wajib punya atribut d'); break; }
      checkPathD(d, out);
      break;
    }
    default:
      break;
  }
  return out;
}

// Path commands: arg counts per single coordinate set.
const PATH_ARITY = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

function tokenizePath(d, out) {
  const tokens = [];
  let i = 0;
  const CMD = /[MmLlHhVvCcSsQqTtAaZz]/;
  const NUMTOK = /^[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/;
  while (i < d.length) {
    const ch = d[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === ',' || ch === '\f') { i++; continue; }
    if (CMD.test(ch)) { tokens.push({ c: ch }); i++; continue; }
    const m = NUMTOK.exec(d.slice(i));
    if (!m) {
      out.push(`path d mengandung karakter tidak valid: "${ch}"`);
      return null;
    }
    tokens.push({ n: m[0] });
    i += m[0].length;
  }
  return tokens;
}

function checkPathD(d, out) {
  const tokens = tokenizePath(d, out);
  if (!tokens) return;

  let k = 0;
  let active = null;
  let curX = 0, curY = 0;
  let startX = 0, startY = 0;
  let moved = false;

  const inBounds = (label, x, y) => {
    if (!(x >= SAFE_MIN && x <= SAFE_MAX) || !(y >= SAFE_MIN && y <= SAFE_MAX)) {
      out.push(`path d: ${label} di (${trimNum(x)},${trimNum(y)}) di luar area aman [${SAFE_MIN},${SAFE_MAX}]`);
    }
  };
  const halfCheck = (raw, cmd, axis) => {
    const p = parseNum(raw);
    if (p && !isHalfStep(p.v)) {
      out.push(`path d: koordinat ${axis}=${raw} pada perintah ${cmd} bukan kelipatan 0.5`);
    }
  };

  while (k < tokens.length) {
    if (tokens[k].c) {
      active = tokens[k].c;
      k++;
      if (active === 'Z' || active === 'z') {
        curX = startX; curY = startY;
        active = null;
        continue;
      }
    } else if (!active) {
      out.push('path d: angka tanpa perintah');
      return;
    }
    const cmd = active;
    const upper = cmd.toUpperCase();
    const arity = PATH_ARITY[upper];
    const raws = [];
    while (raws.length < arity && k < tokens.length && tokens[k].n) {
      raws.push(tokens[k].n);
      k++;
    }
    if (raws.length < arity) {
      out.push(`path d: perintah ${cmd} kekurangan angka`);
      return;
    }
    const vals = [];
    for (const r of raws) {
      const p = parseNum(r);
      if (!p) { out.push(`path d: angka tidak valid "${r}"`); return; }
      if (p.dec > 3) out.push(`presisi berlebih di path d: angka "${r}" (maksimal 3 desimal)`);
      vals.push(p.v);
    }
    const rel = cmd !== upper;

    switch (upper) {
      case 'M': {
        const termX = rel ? curX + vals[0] : vals[0];
        const termY = rel ? curY + vals[1] : vals[1];
        halfCheck(raws[0], cmd, 'x');
        halfCheck(raws[1], cmd, 'y');
        curX = termX; curY = termY;
        if (!moved) { startX = curX; startY = curY; moved = true; }
        inBounds(`titik ${cmd}`, curX, curY);
        active = rel ? 'l' : 'L'; // implicit lineto for extra pairs
        break;
      }
      case 'L': case 'T': {
        const termX = rel ? curX + vals[0] : vals[0];
        const termY = rel ? curY + vals[1] : vals[1];
        halfCheck(raws[0], cmd, 'x');
        halfCheck(raws[1], cmd, 'y');
        inBounds(`titik ${cmd}`, termX, termY);
        curX = termX; curY = termY;
        break;
      }
      case 'H': {
        halfCheck(raws[0], cmd, 'x');
        curX = rel ? curX + vals[0] : vals[0];
        inBounds(`titik ${cmd}`, curX, curY);
        break;
      }
      case 'V': {
        halfCheck(raws[0], cmd, 'y');
        curY = rel ? curY + vals[0] : vals[0];
        inBounds(`titik ${cmd}`, curX, curY);
        break;
      }
      case 'C': {
        const pts = [
          [rel ? curX + vals[0] : vals[0], rel ? curY + vals[1] : vals[1]],
          [rel ? curX + vals[2] : vals[2], rel ? curY + vals[3] : vals[3]],
          [rel ? curX + vals[4] : vals[4], rel ? curY + vals[5] : vals[5]],
        ];
        pts.forEach(([x, y], idx) => inBounds(idx === 2 ? `titik ${cmd}` : `kontrol ${cmd}`, x, y));
        curX = pts[2][0]; curY = pts[2][1];
        break;
      }
      case 'S': case 'Q': {
        const p1 = [rel ? curX + vals[0] : vals[0], rel ? curY + vals[1] : vals[1]];
        const p2 = [rel ? curX + vals[2] : vals[2], rel ? curY + vals[3] : vals[3]];
        inBounds(`kontrol ${cmd}`, p1[0], p1[1]);
        inBounds(`titik ${cmd}`, p2[0], p2[1]);
        curX = p2[0]; curY = p2[1];
        break;
      }
      case 'A': {
        const endX = rel ? curX + vals[5] : vals[5];
        const endY = rel ? curY + vals[6] : vals[6];
        inBounds(`titik ${cmd}`, endX, endY);
        curX = endX; curY = endY;
        break;
      }
      default:
        break;
    }
  }

  if (!moved) out.push('path d harus diawali perintah M/m');
}

// ---------------------------------------------------------------------------
// Metadata — icons/meta/<name>.json
// ---------------------------------------------------------------------------

/**
 * Validate a metadata object (or raw JSON text).
 * @param {object|string} input parsed meta or JSON text
 * @param {string|null} fileName base name of the file without extension (expected meta.name)
 * @returns {string[]} list of reasons (empty = valid)
 */
export function validateMeta(input, fileName = null) {
  const reasons = [];
  let meta = input;
  if (typeof input === 'string') {
    try {
      meta = JSON.parse(input.replace(/^\uFEFF/, ''));
    } catch (e) {
      return [`meta JSON tidak valid: ${e.message}`];
    }
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return ['meta harus objek JSON'];

  if (typeof meta.name !== 'string') {
    reasons.push('name wajib string');
  } else {
    if (!NAME_RE.test(meta.name)) reasons.push(`name bukan kebab-case: "${meta.name}"`);
    if (fileName && meta.name !== fileName) {
      reasons.push(`name "${meta.name}" tidak sama dengan nama berkas "${fileName}"`);
    }
  }

  if (!CATEGORIES.includes(meta.category)) {
    reasons.push(`category tidak dikenal: ${JSON.stringify(meta.category)} (harus salah satu dari 24 kategori 12-Katalog-2000.md)`);
  }

  if (!meta.keywords || typeof meta.keywords !== 'object' || Array.isArray(meta.keywords)) {
    reasons.push('keywords wajib objek {id,en}');
  } else {
    for (const lang of ['id', 'en']) {
      const list = meta.keywords[lang];
      if (!Array.isArray(list)) {
        reasons.push(`keywords.${lang} wajib array`);
        continue;
      }
      const seen = new Set();
      for (const item of list) {
        if (typeof item !== 'string' || !item.trim()) {
          reasons.push(`keywords.${lang} mengandung string kosong/bukan string`);
          continue;
        }
        const norm = item.trim().toLowerCase();
        if (seen.has(norm)) reasons.push(`keywords.${lang} mengandung duplikat: "${item}"`);
        seen.add(norm);
      }
      if (seen.size < 2) {
        reasons.push(`keywords.${lang} butuh minimal 2 kata kunci unik non-kosong (ditemukan ${seen.size})`);
      }
    }
  }

  if (!Array.isArray(meta.aliases)) {
    reasons.push('aliases wajib array');
  } else if (meta.aliases.some((a) => typeof a !== 'string')) {
    reasons.push('aliases harus array string');
  }

  if (!Number.isInteger(meta.batch) || meta.batch < 1) {
    reasons.push(`batch harus bilangan bulat positif, ditemukan ${JSON.stringify(meta.batch)}`);
  }

  return reasons;
}
