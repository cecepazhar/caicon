// Geometry normalization shared by scripts/originality.mjs and tests/originality.test.mjs.
// Generic SVG shape extraction + numeric canonicalisation only.
// Do NOT store lucide geometry here or in any fixture: this file is pure logic.

export const REL_TOL = 1e-3;
export const SUSPECT_JACCARD = 0.8;

const SHAPE_RE = /<(path|circle|rect|line|ellipse|polyline|polygon)\b([^>]*)>/gi;
const ATTR_RE = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const PATH_TOKEN_RE = /([a-zA-Z])|([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g;

// Parse an attribute string into a lowercase-keyed object.
export function parseAttrs(text) {
  const attrs = {};
  ATTR_RE.lastIndex = 0;
  let m;
  while ((m = ATTR_RE.exec(text || ''))) {
    attrs[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3];
  }
  return attrs;
}

function attrNum(attrs, name, fallback = 0) {
  const raw = attrs[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : fallback;
}

// Tokenise a path `d` into [commandString, number, number, commandString, ...].
// Commands are lowercased (case-insensitive); numbers are parsed numerically so
// formatting differences ("1.20" vs "1.2", ".5" vs "0.5", extra whitespace) vanish.
export function pathTokens(d) {
  const out = [];
  PATH_TOKEN_RE.lastIndex = 0;
  let m;
  while ((m = PATH_TOKEN_RE.exec(String(d || '')))) {
    if (m[1]) {
      out.push(m[1].toLowerCase());
    } else {
      const n = Number(m[2]);
      if (Number.isFinite(n)) out.push(n);
    }
  }
  return out;
}

// Extract geometric shapes in document order as flat token arrays.
// Tokens are strings (tag / path command) or numbers (coordinates, radii, sizes).
export function extractShapes(svgText) {
  const shapes = [];
  SHAPE_RE.lastIndex = 0;
  let m;
  while ((m = SHAPE_RE.exec(String(svgText || '')))) {
    const tag = m[1].toLowerCase();
    const attrs = parseAttrs(m[2]);
    let tokens;
    switch (tag) {
      case 'path':
        tokens = ['path', ...pathTokens(attrs.d)];
        break;
      case 'circle':
        tokens = ['circle', attrNum(attrs, 'cx'), attrNum(attrs, 'cy'), attrNum(attrs, 'r')];
        break;
      case 'ellipse':
        tokens = ['ellipse', attrNum(attrs, 'cx'), attrNum(attrs, 'cy'), attrNum(attrs, 'rx'), attrNum(attrs, 'ry')];
        break;
      case 'rect':
        // rx/ry default to 0 so an explicit rx="0" matches an omitted one.
        tokens = [
          'rect',
          attrNum(attrs, 'x'), attrNum(attrs, 'y'),
          attrNum(attrs, 'width'), attrNum(attrs, 'height'),
          attrNum(attrs, 'rx'), attrNum(attrs, 'ry'),
        ];
        break;
      case 'line':
        tokens = ['line', attrNum(attrs, 'x1'), attrNum(attrs, 'y1'), attrNum(attrs, 'x2'), attrNum(attrs, 'y2')];
        break;
      case 'polyline':
      case 'polygon': {
        const nums = [];
        PATH_TOKEN_RE.lastIndex = 0;
        const pts = String(attrs.points || '');
        let pm;
        while ((pm = PATH_TOKEN_RE.exec(pts))) {
          if (!pm[1]) {
            const n = Number(pm[2]);
            if (Number.isFinite(n)) nums.push(n);
          }
        }
        tokens = [tag, ...nums];
        break;
      }
      default:
        continue;
    }
    shapes.push({ tag, tokens });
  }
  return shapes;
}

// 4 significant digits: rounding error is <= 5e-4 relative, safely inside REL_TOL (1e-3).
// Used only for hashing / Jaccard token sets; exact tolerance checks use raw numbers.
export function fmtNum(n) {
  if (!Number.isFinite(n)) return String(n);
  if (n === 0) return '0';
  return String(Number(n.toPrecision(4)));
}

// Canonical string for one shape (order of shapes is normalised separately).
export function shapeKey(tokens) {
  return tokens.map((t) => (typeof t === 'number' ? fmtNum(t) : t)).join(' ');
}

// Bucket signature: shape tags + path command letters + how many numbers they carry.
export function signatureOf(tokens) {
  return tokens.map((t) => (typeof t === 'number' ? '#' : t)).join(' ');
}

// Normalise a whole SVG document into an order-independent geometry description.
// Returns { shapes, tokens, numbers, structure }:
//   tokens    flat list (shapes sorted by canonical key, so element order is ignored)
//   numbers   Set of canonical numeric tokens (for Jaccard similarity)
//   structure Set of shape tags / command letters (for "is the same kind of drawing" checks)
export function normalizeSvg(svgText) {
  const shapes = extractShapes(svgText)
    .map((s) => ({ tag: s.tag, tokens: s.tokens, key: shapeKey(s.tokens) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  const tokens = [];
  const numbers = new Set();
  const structure = new Set();
  for (const shape of shapes) {
    for (const t of shape.tokens) {
      tokens.push(t);
      if (typeof t === 'number') numbers.add(fmtNum(t));
      else structure.add(t);
    }
  }
  return { shapes, tokens, numbers, structure };
}

function tolEqual(a, b, tol = REL_TOL) {
  if (a === b) return true;
  const diff = Math.abs(a - b);
  if (diff === 0) return true;
  const scale = Math.max(Math.abs(a), Math.abs(b));
  return diff <= Math.max(tol * scale, 1e-9);
}

// Structural identity of two token streams with relative numeric tolerance.
export function tokensEqual(a, b, tol = REL_TOL) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (typeof x === 'number' && typeof y === 'number') {
      if (!tolEqual(x, y, tol)) return false;
    } else if (x !== y) {
      return false;
    }
  }
  return true;
}

export function jaccard(setA, setB) {
  if (!setA || !setB) return 0;
  const union = setA.size + setB.size;
  if (union === 0) return 1;
  let inter = 0;
  const [small, big] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  for (const v of small) if (big.has(v)) inter++;
  const u = union - inter;
  return u === 0 ? 1 : inter / u;
}
