// scripts/generators/garis.mjs — generator tema "garis" untuk 7 gaya.
// Kontrak: generate(masterSvg, style) -> string SVG (viewBox 0 0 24 24).
// Gaya: thin, light, regular, bold, solid, duotone, sharp.

import {
  GENERATOR_VERSION,
  STYLES,
  parseMaster,
  childAttrs,
  serializeAttrs,
  serializeChild,
  svgOpen,
  preservedRootAttrs,
  SHAPE_ELEMENTS,
} from '../lib/garis-core.mjs';

export { GENERATOR_VERSION, STYLES };

const STROKE_WIDTH = {
  thin: '0.9',
  light: '1.35',
  regular: '2',
  bold: '3',
  sharp: '2',
  duotone: '2',
};

const ACCENT_FILL = 'var(--ca-accent,currentColor)';
const ACCENT_OPACITY = '0.25';
const SOLID_MASK_ID = 'ca-solid-mask';

function roleOf(el) {
  const hit = el.attrs.find(([k]) => k === 'data-role');
  return hit ? hit[1] : undefined;
}

function baseRoot(parsed, overrides) {
  const attrs = [
    ['xmlns', 'http://www.w3.org/2000/svg'],
    ['viewBox', '0 0 24 24'],
    ['fill', 'none'],
    ['stroke', 'currentColor'],
    ['stroke-width', overrides.width],
    ['stroke-linecap', overrides.cap || 'round'],
    ['stroke-linejoin', overrides.join || 'round'],
    ...(overrides.style ? [['data-style', overrides.style]] : []),
    ...preservedRootAttrs(parsed),
  ];
  return svgOpen(attrs);
}

// Sharp: ujung rata, sudut tajam. Gaya lain memakai ujung/sambungan bulat dari master.
const CAP_JOIN = {
  sharp: { cap: 'butt', join: 'miter' },
};

function renderStyled(parsed, style) {
  const lines = [];
  const cj = CAP_JOIN[style] || {};
  lines.push(baseRoot(parsed, { width: STROKE_WIDTH[style], cap: cj.cap, join: cj.join, style }));
  for (const child of parsed.children) {
    if (!SHAPE_ELEMENTS.has(child.name) && child.name !== 'title') continue;
    const extra =
      style === 'duotone' && roleOf(child) === 'body'
        ? [
            ['fill', ACCENT_FILL],
            ['fill-opacity', ACCENT_OPACITY],
          ]
        : [];
    lines.push(serializeChild(child, extra));
  }
  lines.push('</svg>');
  return lines.join('\n') + '\n';
}

function renderSolid(parsed) {
  const shapes = parsed.children.filter((c) => SHAPE_ELEMENTS.has(c.name));
  const bodies = shapes.filter((c) => roleOf(c) !== 'detail');
  const details = shapes.filter((c) => roleOf(c) === 'detail');
  const titles = parsed.children.filter((c) => c.name === 'title');

  // Tanpa body yang bisa diisi, jangan hasilkan bidang kosong: pakai semua shape.
  const fillShapes = bodies.length > 0 ? bodies : shapes;

  const lines = [];
  const rootAttrs = [
    ['xmlns', 'http://www.w3.org/2000/svg'],
    ['viewBox', '0 0 24 24'],
    ['fill', 'currentColor'],
    ['stroke', 'none'],
    ['data-style', 'solid'],
    ...preservedRootAttrs(parsed),
  ];
  lines.push(svgOpen(rootAttrs));
  for (const t of titles) lines.push(serializeChild(t));

  lines.push('  <defs>');
  lines.push(
    `    <mask id="${SOLID_MASK_ID}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">`,
  );
  lines.push('      <g fill="#ffffff" stroke="none">');
  for (const c of fillShapes) lines.push(serializeChild(c, [], '        '));
  lines.push('      </g>');
  if (details.length > 0) {
    lines.push(
      '      <g fill="#000000" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">',
    );
    for (const c of details) lines.push(serializeChild(c, [], '        '));
    lines.push('      </g>');
  }
  lines.push('    </mask>');
  lines.push('  </defs>');
  lines.push(`  <g mask="url(#${SOLID_MASK_ID})">`);
  for (const c of fillShapes) lines.push(serializeChild(c, [], '    '));
  lines.push('  </g>');
  lines.push('</svg>');
  return lines.join('\n') + '\n';
}

/**
 * Ubah master menjadi satu varian tema garis.
 * @param {string} masterSvg isi berkas icons/master/<nama>.svg
 * @param {string} style salah satu dari STYLES
 * @returns {string} SVG valid dengan viewBox 0 0 24 24
 */
export function generate(masterSvg, style) {
  if (typeof masterSvg !== 'string') {
    throw new TypeError('masterSvg harus string');
  }
  if (!STYLES.includes(style)) {
    throw new Error(`gaya tidak dikenal: "${style}" (pilihan: ${STYLES.join(', ')})`);
  }
  const parsed = parseMaster(masterSvg);
  if (!parsed) {
    throw new Error('master SVG tidak dapat di-parse');
  }
  if (style === 'regular') {
    // Master apa adanya (hanya dirapikan ujung barisnya).
    return masterSvg.replace(/^\uFEFF/, '').trim() + '\n';
  }
  if (style === 'solid') {
    return renderSolid(parsed);
  }
  return renderStyled(parsed, style);
}

/** Serialisasi master kanonik (dipakai untuk uji/diagnostik). */
export function normalizeMaster(masterSvg) {
  const parsed = parseMaster(masterSvg);
  if (!parsed) throw new Error('master SVG tidak dapat di-parse');
  const lines = [baseRoot(parsed, { width: '2' })];
  for (const c of parsed.children) lines.push(serializeChild(c));
  lines.push('</svg>');
  return lines.join('\n') + '\n';
}

export { childAttrs, serializeAttrs };
