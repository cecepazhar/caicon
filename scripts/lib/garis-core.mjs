// garis-core.mjs — parser/serializer master SVG yang ketat tapi tanpa dependensi.
// Dipakai oleh scripts/generators/garis.mjs dan scripts/build.mjs.
// Master hanya boleh berisi elemen shape (path, circle, rect, line, ellipse) dan title.

export const GENERATOR_VERSION = '1.0.0';

export const THEMES = [
  'garis', 'neon', 'pensil', 'krayon', 'kertas',
  'piksel', 'isometrik', 'boneka', 'dot-bulat', 'dot-kotak',
];

export const STYLES = ['thin', 'light', 'regular', 'bold', 'solid', 'duotone', 'sharp'];

// Tema/gaya yang boleh dibangun di repo publik tanpa generator Pro.
export const FREE_VARIANTS = {
  garis: ['regular', 'solid'],
};

export const SHAPE_ELEMENTS = new Set(['path', 'circle', 'rect', 'line', 'ellipse']);
export const ALLOWED_CHILDREN = new Set([...SHAPE_ELEMENTS, 'title']);
const GEOMETRY_ATTRS = new Set([
  'd', 'cx', 'cy', 'r', 'rx', 'ry',
  'x', 'y', 'width', 'height',
  'x1', 'y1', 'x2', 'y2', 'points',
]);

const NAME_RE = /^[A-Za-z_][\w:.-]*$/;
const ATTR_RE = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const TAG_RE = /<\s*(\/?)\s*([A-Za-z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)\s*>/g;

function parseAttrs(source) {
  const attrs = [];
  let rest = source;
  ATTR_RE.lastIndex = 0;
  let m;
  while ((m = ATTR_RE.exec(source))) {
    const name = m[1];
    if (!NAME_RE.test(name)) return null;
    const value = m[2] !== undefined ? m[2] : m[3];
    attrs.push([name, value]);
    rest = rest.replace(m[0], '');
  }
  if (rest.trim() !== '') return null; // atribut tanpa kutip / sisa sampah
  return attrs;
}

function stripProlog(svg) {
  let s = svg.replace(/^\uFEFF/, '').trim();
  s = s.replace(/^<\?xml[\s\S]*?\?>\s*/i, '');
  s = s.replace(/^(?:<!--[\s\S]*?-->\s*)+/, '');
  s = s.replace(/<!DOCTYPE[\s\S]*?>\s*/i, '');
  return s;
}

/**
 * Parse master SVG. Mengembalikan null bila struktur tidak lolos parse.
 * Hasil: { attrs: [[name, value]], children: [{ name, attrs, selfClosing }] }
 */
export function parseMaster(svg) {
  if (typeof svg !== 'string') return null;
  const source = stripProlog(svg);
  if (!/^<svg\b/.test(source) || !/<\/svg>\s*$/.test(source)) return null;
  if (/<!--/.test(source)) return null; // komentar di dalam badan tidak didukung master

  const rootEnd = source.indexOf('>');
  if (rootEnd === -1) return null;
  const rootOpen = source.slice(0, rootEnd + 1);
  const rootTag = /^<svg((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>$/.exec(rootOpen);
  if (!rootTag) return null;
  const rootAttrs = parseAttrs(rootTag[1]);
  if (!rootAttrs) return null;

  const attrMap = new Map(rootAttrs);
  if (attrMap.has('transform') || attrMap.has('style') || attrMap.has('id')) return null;
  const viewBox = attrMap.get('viewBox');
  if (viewBox !== '0 0 24 24') return null;

  const body = source.slice(rootEnd + 1, source.length - '</svg>'.length);
  const children = [];
  let depth = 0;
  let openName = null;
  let titleText = false;
  TAG_RE.lastIndex = 0;
  let cursor = 0;
  let m;
  while ((m = TAG_RE.exec(body))) {
    const between = body.slice(cursor, m.index);
    cursor = m.index + m[0].length;
    if (titleText) {
      // teks di dalam <title>...</title> diizinkan
      if (m[1] === '/' && m[2] === 'title') {
        children[children.length - 1].text = between;
        titleText = false;
        openName = null;
        depth -= 1;
        continue;
      }
      return null; // tag di dalam title tidak diizinkan
    }
    if (between.trim() !== '') return null; // teks liar di luar title
    const closing = m[1] === '/';
    const name = m[2];
    const selfClosing = m[4] === '/';
    if (closing) {
      if (selfClosing) return null;
      if (depth !== 1 || openName !== name) return null;
      depth = 0;
      openName = null;
      continue;
    }
    if (depth !== 0) return null; // tidak boleh bersarang
    if (!ALLOWED_CHILDREN.has(name)) return null;
    const attrs = parseAttrs(m[3]);
    if (!attrs) return null;
    for (const [k] of attrs) {
      if (k === 'transform' || k === 'style' || k === 'id') return null;
      if (k === 'onload' || k.startsWith('on')) return null;
    }
    children.push({ name, attrs, selfClosing });
    if (name === 'title') {
      if (selfClosing) continue;
      depth = 1;
      openName = 'title';
      titleText = true;
      continue;
    }
    if (!selfClosing) {
      depth = 1;
      openName = name;
    }
  }
  if (cursor !== body.length) {
    if (body.slice(cursor).trim() !== '') return null;
  }
  if (depth !== 0) return null;

  const shapes = children.filter((c) => SHAPE_ELEMENTS.has(c.name));
  if (shapes.length === 0 || shapes.length > 12) return null;

  return { attrs: rootAttrs, children };
}

export function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Ambil atribut yang boleh dipertahankan pada elemen anak (urutan asli). */
export function childAttrs(el, extra = []) {
  const out = [];
  const seen = new Set();
  for (const [k, v] of el.attrs) {
    if (!GEOMETRY_ATTRS.has(k) && !k.startsWith('data-') && k !== 'fill-rule' && k !== 'clip-rule') continue;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push([k, v]);
  }
  for (const [k, v] of extra) {
    if (seen.has(k)) continue;
    seen.add(k);
    out.push([k, v]);
  }
  return out;
}

export function serializeAttrs(attrs) {
  return attrs.map(([k, v]) => ` ${k}="${escapeAttr(v)}"`).join('');
}

/** Serialize satu elemen anak; title butuh isi teks. */
export function serializeChild(el, extra = [], indent = '  ') {
  const attrs = serializeAttrs(childAttrs(el, extra));
  if (el.name === 'title') {
    return `${indent}<title${attrs}>${escapeAttr(el.text || '')}</title>`;
  }
  return `${indent}<${el.name}${attrs}/>`;
}

/** Tag pembuka <svg> dengan atribut kanonik. */
export function svgOpen(attrs) {
  return `<svg${serializeAttrs(attrs)}>`;
}

export function rootAttr(parsed, name) {
  const hit = parsed.attrs.find(([k]) => k === name);
  return hit ? hit[1] : undefined;
}

/** Ambil atribut root yang relevan untuk dipertahankan (data-eye, width, height). */
export function preservedRootAttrs(parsed) {
  const out = [];
  for (const name of ['data-eye', 'width', 'height']) {
    const v = rootAttr(parsed, name);
    if (v !== undefined) out.push([name, v]);
  }
  return out;
}

export function isFreeVariant(theme, style) {
  const styles = FREE_VARIANTS[theme];
  return Array.isArray(styles) && styles.includes(style);
}
