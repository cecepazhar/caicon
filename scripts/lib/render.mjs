// T008: shared SVG -> PNG helpers for CAIcon review sheets.
// Uses @resvg/resvg-js resolved from THIS repo (not from the caller's cwd),
// so scripts can be run from a temp workspace in tests.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const requireFromRepo = createRequire(path.join(repoRoot, 'package.json'));

let ResvgCtor = null;
export function getResvg() {
  if (!ResvgCtor) {
    const mod = requireFromRepo('@resvg/resvg-js');
    ResvgCtor = mod.Resvg || (mod.default && mod.default.Resvg);
    if (!ResvgCtor) throw new Error('@resvg/resvg-js: Resvg constructor not found');
  }
  return ResvgCtor;
}

// 'Segoe UI' system font files (regular / light / semibold / bold).
// Explicit files avoid fontconfig surprises; fall back to system scan elsewhere.
const FONT_FILES = ['segoeui.ttf', 'segoeuisl.ttf', 'seguisb.ttf', 'segoeuib.ttf'];

export function fontOptions() {
  const dirs = [];
  if (process.env.WINDIR) dirs.push(path.join(process.env.WINDIR, 'Fonts'));
  dirs.push('C:/Windows/Fonts', '/usr/share/fonts', '/usr/local/share/fonts', '/Library/Fonts');
  const files = [];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of FONT_FILES) {
      const p = path.join(dir, f);
      if (!files.includes(p) && fs.existsSync(p)) files.push(p);
    }
  }
  if (files.length) return { fontFiles: files, loadSystemFonts: false, defaultFontFamily: 'Segoe UI' };
  return { loadSystemFonts: true, defaultFontFamily: 'Segoe UI' };
}

export function renderPng(svg, { width } = {}) {
  const Resvg = getResvg();
  const options = { font: fontOptions(), background: '#ffffff' };
  if (width) options.fitTo = { mode: 'width', value: width };
  const resvg = new Resvg(svg, options);
  return resvg.render().asPng();
}

export function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const fmt = (n) => String(Math.round(n * 1000) / 1000);

function parseAttrs(str) {
  const out = {};
  const re = /([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(str))) out[m[1]] = m[2] !== undefined ? m[2] : (m[3] ?? '');
  return out;
}

// Parse a single-root SVG document (master or dist variant) into root attrs + inner markup.
export function parseSvg(svgText) {
  if (!svgText) return null;
  const text = String(svgText).replace(/^\uFEFF/, '');
  const m = text.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg\s*>/i);
  if (!m) return null;
  const attrs = parseAttrs(m[1]);
  let vb = String(attrs.viewBox || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb.some((n) => !Number.isFinite(n)) || vb[2] <= 0 || vb[3] <= 0) vb = [0, 0, 24, 24];
  const num = (v, d) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : d;
  };
  const inner = m[2].replace(/<title\b[^>]*>[\s\S]*?<\/title\s*>/gi, '');
  return {
    attrs,
    inner,
    viewBox: vb,
    fill: attrs.fill || 'none',
    stroke: attrs.stroke || 'currentColor',
    strokeWidth: num(attrs['stroke-width'], 2),
    linecap: attrs['stroke-linecap'] || 'round',
    linejoin: attrs['stroke-linejoin'] || 'round',
  };
}

// Embed an SVG document at (x, y) scaled to `size` px; currentColor -> `color`.
export function embedSvg(svgText, { x, y, size, color = '#111' } = {}) {
  const p = parseSvg(svgText);
  if (!p) return '';
  const [vx, vy, vw, vh] = p.viewBox;
  const s = size / Math.max(vw, vh);
  const tx = x + (size - vw * s) / 2 - vx * s;
  const ty = y + (size - vh * s) / 2 - vy * s;
  const paint = (v) => String(v).replace(/currentColor/gi, color);
  return (
    `<g transform="translate(${fmt(tx)} ${fmt(ty)}) scale(${fmt(s)})"` +
    ` fill="${escapeXml(paint(p.fill))}" stroke="${escapeXml(paint(p.stroke))}"` +
    ` stroke-width="${fmt(p.strokeWidth)}" stroke-linecap="${escapeXml(p.linecap)}"` +
    ` stroke-linejoin="${escapeXml(p.linejoin)}">${paint(p.inner)}</g>`
  );
}

export function wrapSvg(width, height, body) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n` +
    `<rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"/>\n` +
    `${body}\n</svg>\n`
  );
}
