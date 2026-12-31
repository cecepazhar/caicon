// Shared SVG transform for the settings panel (W5).
// One pure function (`transformSvg`) is used by the live preview AND by every export
// (SVG download, PNG raster, zip) so "preview === export" by construction.
// No DOM, no browser APIs: safe to import from Node tests and from SSR.

export const ROTATIONS = [0, 90, 180, 270];
export const PNG_SIZES = [64, 128, 256, 512];
export const MIN_SIZE = 16;
export const MAX_SIZE = 512;
// The icon canvas is always 24x24 (viewBox stays fixed, see W5 "garis tidak ikut membesar").
export const VIEWBOX = 24;

export const DEFAULT_SETTINGS = Object.freeze({
  color: '#e2e8f0', // '' -> keep currentColor
  accent: '', // second color for duotone; '' -> falls back to `color`
  size: 96, // exported width/height in px
  strokeWidth: null, // null -> keep the style's own stroke width
  fixedStroke: false, // true -> stroke thickness stays constant in px regardless of size
  rotate: 0, // 0 | 90 | 180 | 270
  flipH: false,
  flipV: false,
  background: '', // '' -> transparent
  dotRadius: null // null -> keep the dot theme's own radius
});

const COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/** Accept only a bare hex color (prevents attribute injection from form fields). */
export function normalizeColor(value) {
  const v = String(value ?? '').trim();
  return COLOR_RE.test(v) ? v.toLowerCase() : '';
}

function round3(n) {
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
}

export function normalizeSettings(input = {}) {
  const raw = { ...DEFAULT_SETTINGS, ...(input || {}) };
  const size = Number(raw.size);
  const rotate = Number(raw.rotate);
  const sw = raw.strokeWidth === null || raw.strokeWidth === '' || raw.strokeWidth === undefined ? null : Number(raw.strokeWidth);
  const dr = raw.dotRadius === null || raw.dotRadius === '' || raw.dotRadius === undefined ? null : Number(raw.dotRadius);
  return {
    color: normalizeColor(raw.color),
    accent: normalizeColor(raw.accent),
    size: Number.isFinite(size) ? Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(size))) : DEFAULT_SETTINGS.size,
    strokeWidth: Number.isFinite(sw) && sw > 0 ? Math.min(8, Math.max(0.25, sw)) : null,
    fixedStroke: !!raw.fixedStroke,
    rotate: ROTATIONS.includes(rotate) ? rotate : 0,
    flipH: !!raw.flipH,
    flipV: !!raw.flipV,
    background: normalizeColor(raw.background),
    dotRadius: Number.isFinite(dr) && dr > 0 ? Math.min(1.2, Math.max(0.05, dr)) : null
  };
}

function parseAttrs(source) {
  const out = [];
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(source))) out.push([m[1], m[2]]);
  return out;
}

function serializeAttrs(attrs) {
  return attrs.map(([k, v]) => ` ${k}="${v}"`).join('');
}

function getAttr(attrs, key) {
  const hit = attrs.find(([k]) => k === key);
  return hit ? hit[1] : undefined;
}

function setAttr(attrs, key, value) {
  const i = attrs.findIndex(([k]) => k === key);
  if (i >= 0) attrs[i] = [key, String(value)];
  else attrs.push([key, String(value)]);
}

/** Split an SVG document into parsed root attributes and the raw inner markup. */
export function splitSvg(svg) {
  const text = String(svg ?? '').trim();
  if (!text.startsWith('<svg')) throw new Error('Bukan SVG: elemen <svg> tidak ditemukan');
  const openEnd = text.indexOf('>');
  const closeStart = text.lastIndexOf('</svg>');
  if (openEnd < 0 || closeStart < 0 || closeStart < openEnd) throw new Error('SVG tidak lengkap');
  return { attrs: parseAttrs(text.slice(4, openEnd)), inner: text.slice(openEnd + 1, closeStart) };
}

/** True when the SVG draws with strokes (garis, neon, pensil, krayon, kertas, isometrik, boneka). */
export function isStrokeSvg(svg) {
  const text = String(svg || '');
  return /stroke="(?:currentColor|var\()/.test(text) || /stroke-width="/.test(text);
}

/** Dot theme id from data-theme, or null. */
export function dotThemeOf(svg) {
  const m = /data-theme="(dot-bulat|dot-kotak)"/.exec(String(svg || ''));
  return m ? m[1] : null;
}

/** Stroke width declared on the root element, or 2 (SVG default for these themes). */
export function baseStrokeWidth(svg) {
  try {
    const { attrs } = splitSvg(svg);
    const v = parseFloat(getAttr(attrs, 'stroke-width'));
    return Number.isFinite(v) && v > 0 ? v : 2;
  } catch {
    return 2;
  }
}

// dot-bulat draws each dot as a near-full circle arc: a<R><R> 0 11.001 0 (radius twice, compact or spaced)
const NUM = String.raw`(\.\d+|\d+(?:\.\d+)?)`;
const DOT_ARC = new RegExp(String.raw`a\s*${NUM}[ ,]?\s*${NUM}\s+0\s+11\.001\s+0`, 'g');
// A dot grid has tiny dots only; solid/large merged shapes are not a "dot size" grid.
export const MAX_DOT_RADIUS = 1;

/** Largest dot radius in the SVG (dot-bulat arcs / dot-kotak rects), or null when not a dot grid. */
export function dotBaseRadius(svg) {
  const kind = dotThemeOf(svg);
  const text = String(svg || '');
  if (kind === 'dot-bulat') {
    const radii = [...text.matchAll(new RegExp(DOT_ARC.source, 'g'))].map((m) => parseFloat(m[1]));
    if (!radii.length) return null;
    const max = Math.max(...radii);
    return max <= MAX_DOT_RADIUS ? max : null;
  }
  if (kind === 'dot-kotak') {
    const dims = [...text.matchAll(/h(-?[\d.]+)v(-?[\d.]+)h(-?[\d.]+)z/g)].map((m) =>
      Math.max(Math.abs(parseFloat(m[1])), Math.abs(parseFloat(m[2])))
    );
    if (!dims.length) return null;
    const max = Math.max(...dims) / 2;
    return max <= MAX_DOT_RADIUS ? max : null;
  }
  return null;
}

function replaceAccent(text, accentValue) {
  return text.replace(/var\(--ca-accent\s*,\s*[^)]*\)/g, accentValue);
}

function applyColors(text, color, accent) {
  let out = text;
  const accentValue = accent || color;
  if (accentValue) out = replaceAccent(out, accentValue);
  if (color) out = out.replace(/currentColor/g, color);
  return out;
}

function rewriteDotArcs(inner, newRadius) {
  const re = new RegExp(DOT_ARC.source, 'g');
  const radii = [...inner.matchAll(re)].map((m) => parseFloat(m[1]));
  if (!radii.length) return inner;
  const k = newRadius / Math.max(...radii);
  return inner.replace(re, (m, r1, r2) => `a${round3(parseFloat(r1) * k)} ${round3(parseFloat(r2) * k)} 0 11.001 0`);
}

// dot-kotak draws its dots as axis-aligned rect subpaths: [Mm]x y h<w> v<h> h-<w> z
const DOT_RECT_CHUNK = /([Mm])(-?[\d.]+)\s+(-?[\d.]+)\s*(h-?[\d.]+v-?[\d.]+h-?[\d.]+z)/g;

function rewriteDotRects(inner, newRadius) {
  const chunks = [];
  const re = new RegExp(DOT_RECT_CHUNK.source, 'g');
  let m;
  let cursor = { x: 0, y: 0 };
  while ((m = re.exec(inner))) {
    const rel = m[1] === 'm';
    const x = rel ? cursor.x + parseFloat(m[2]) : parseFloat(m[2]);
    const y = rel ? cursor.y + parseFloat(m[3]) : parseFloat(m[3]);
    cursor = { x, y };
    const shape = /^h(-?[\d.]+)v(-?[\d.]+)h-?[\d.]+z$/.exec(m[4]);
    if (!shape) continue;
    const w = parseFloat(shape[1]);
    const h = parseFloat(shape[2]);
    chunks.push({ start: m.index, end: m.index + m[0].length, x, y, w, h });
  }
  if (!chunks.length) return inner;
  const refRadius = Math.max(...chunks.map((c) => Math.max(Math.abs(c.w), Math.abs(c.h)))) / 2;
  const k = newRadius / refRadius;
  let out = inner;
  for (let i = chunks.length - 1; i >= 0; i--) {
    const c = chunks[i];
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;
    const nw = c.w * k;
    const nh = c.h * k;
    const nx = cx - nw / 2;
    const ny = cy - nh / 2;
    const replacement = `M${round3(nx)} ${round3(ny)}h${round3(nw)}v${round3(nh)}h${round3(-nw)}z`;
    out = out.slice(0, c.start) + replacement + out.slice(c.end);
  }
  return out;
}

function applyStrokeWidth(attrs, body, settings, rawSvg) {
  const base = baseStrokeWidth(rawSvg);
  // fixedStroke: keep the visible thickness in px constant while the viewBox stays 24.
  const scale = settings.fixedStroke ? VIEWBOX / settings.size : 1;
  const target = (settings.strokeWidth !== null ? settings.strokeWidth : base) * scale;
  const ratio = target / base;
  const scaledBody = body.replace(/stroke-width="([\d.]+)"/g, (m, n) => `stroke-width="${round3(parseFloat(n) * ratio)}"`);
  for (const pair of attrs) {
    if (pair[0] === 'stroke-width') pair[1] = String(round3(parseFloat(pair[1]) * ratio));
  }
  setAttr(attrs, 'stroke-width', String(round3(target)));
  return scaledBody;
}

function applyDotRadius(body, settings, dotKind) {
  if (settings.dotRadius === null || !dotKind) return body;
  if (dotKind === 'dot-bulat') return rewriteDotArcs(body, settings.dotRadius);
  if (dotKind === 'dot-kotak') return rewriteDotRects(body, settings.dotRadius);
  return body;
}

function wrapBody(body, settings) {
  let defs = '';
  let rest = body;
  const defsMatch = /^\s*(<defs[\s\S]*?<\/defs>)/.exec(rest);
  if (defsMatch) {
    defs = defsMatch[1];
    rest = rest.slice(defsMatch[0].length);
  }
  const transforms = [];
  if (settings.rotate) transforms.push(`rotate(${settings.rotate} ${VIEWBOX / 2} ${VIEWBOX / 2})`);
  if (settings.flipH || settings.flipV) {
    const tx = settings.flipH ? VIEWBOX : 0;
    const ty = settings.flipV ? VIEWBOX : 0;
    const sx = settings.flipH ? -1 : 1;
    const sy = settings.flipV ? -1 : 1;
    transforms.push(`translate(${tx} ${ty}) scale(${sx} ${sy})`);
  }
  let out = '';
  if (settings.background) {
    out += `<rect x="0" y="0" width="${VIEWBOX}" height="${VIEWBOX}" fill="${settings.background}"/>`;
  }
  out += defs;
  if (transforms.length) out += `<g transform="${transforms.join(' ')}">${rest}</g>`;
  else out += rest;
  return out;
}

/**
 * Apply the settings panel to a raw SVG string and return the final SVG.
 * Deterministic and pure: preview, SVG download, PNG raster and zip all call this.
 */
export function transformSvg(svg, input = {}) {
  const settings = normalizeSettings(input);
  const raw = String(svg ?? '').trim();
  const { attrs, inner } = splitSvg(raw);
  const strokeTheme = isStrokeSvg(raw);
  const dotKind = dotThemeOf(raw);

  // 1. colors (root attributes can carry stroke="currentColor" / fill="currentColor")
  let body = applyColors(inner, settings.color, settings.accent);
  for (const pair of attrs) pair[1] = applyColors(pair[1], settings.color, settings.accent);

  // 2. stroke width / "garis tidak ikut membesar"
  if (strokeTheme && (settings.strokeWidth !== null || settings.fixedStroke)) {
    body = applyStrokeWidth(attrs, body, settings, raw);
  }

  // 3. dot radius for dot themes (only when the variant really is a dot grid)
  if (dotKind && settings.dotRadius !== null && dotBaseRadius(raw) !== null) {
    body = applyDotRadius(body, settings, dotKind);
  }

  // 4. background + rotate/flip wrapper (viewBox stays 0 0 24 24)
  body = wrapBody(body, settings);

  // 5. size -> width/height attributes, viewBox untouched
  setAttr(attrs, 'width', String(settings.size));
  setAttr(attrs, 'height', String(settings.size));

  return `<svg${serializeAttrs(attrs)}>${body}</svg>`;
}

/** Preview markup: same function as export, kept as a named alias for the contract. */
export function buildPreviewSvg(svg, settings) {
  return transformSvg(svg, settings);
}

/** Export SVG: same function as the preview. */
export function buildExportSvg(svg, settings) {
  return transformSvg(svg, settings);
}

/** SVG for a specific PNG export size (same transform, size overridden) -> crisp raster. */
export function svgForPng(svg, settings, size) {
  return transformSvg(svg, { ...(settings || {}), size });
}
