// Shared catalog constants and pure helpers (safe to import in Node tests).
export const THEMES = [
  { id: 'garis', label: 'Garis', free: true },
  { id: 'neon', label: 'Neon' },
  { id: 'pensil', label: 'Pensil' },
  { id: 'krayon', label: 'Krayon' },
  { id: 'kertas', label: 'Kertas' },
  { id: 'piksel', label: 'Piksel' },
  { id: 'isometrik', label: 'Isometrik' },
  { id: 'boneka', label: 'Boneka' },
  { id: 'dot-bulat', label: 'Dot Bulat' },
  { id: 'dot-kotak', label: 'Dot Kotak' }
];

export const STYLES = [
  { id: 'thin', label: 'Thin' },
  { id: 'light', label: 'Light' },
  { id: 'regular', label: 'Regular', free: true },
  { id: 'bold', label: 'Bold' },
  { id: 'solid', label: 'Solid', free: true },
  { id: 'duotone', label: 'Duotone' },
  { id: 'sharp', label: 'Sharp' }
];

export const THEME_IDS = THEMES.map((t) => t.id);
export const STYLE_IDS = STYLES.map((s) => s.id);

export const CATEGORY_LABELS = {
  navigation: 'Navigasi',
  arrows: 'Panah',
  actions: 'Aksi',
  'status-security': 'Status & Keamanan',
  'account-people': 'Akun & Orang',
  communication: 'Komunikasi',
  'files-folders': 'Berkas & Folder',
  'editor-text': 'Editor & Teks',
  'media-audio-video': 'Media',
  'device-hardware': 'Perangkat',
  'development-server': 'Pengembangan',
  'data-chart': 'Data & Grafik',
  'business-commerce': 'Bisnis & Dagang',
  finance: 'Keuangan',
  'time-calendar': 'Waktu & Kalender',
  'maps-transport': 'Peta & Transportasi',
  'weather-nature': 'Cuaca & Alam',
  health: 'Kesehatan',
  education: 'Pendidikan',
  'food-drink': 'Makanan & Minuman',
  'home-building': 'Rumah & Bangunan',
  'sport-hobby': 'Olahraga & Hobi',
  'shapes-symbols': 'Bentuk & Simbol',
  'indonesia-daily': 'Keseharian Indonesia'
};

export function categoryLabel(id) {
  return CATEGORY_LABELS[id] || id;
}

export function themeLabel(id) {
  return (THEMES.find((t) => t.id === id) || { label: id }).label;
}

export function styleLabel(id) {
  return (STYLES.find((s) => s.id === id) || { label: id }).label;
}

/** True if the theme is free (garis) and the style is Free (regular/solid). */
export function isFreeVariant(theme, style) {
  return theme === 'garis' && (style === 'regular' || style === 'solid');
}

/** Does this icon have the given variant available in the generated data? */
export function hasVariant(icon, theme, style) {
  return !!(icon && icon.variants && icon.variants[theme] && icon.variants[theme].includes(style));
}

/** Public URL of a variant SVG, or null when it does not exist. */
export function variantUrl(icon, theme, style) {
  if (!hasVariant(icon, theme, style)) return null;
  return `/varian/${theme}/${style}/${icon.name}.svg`;
}

/** Count of available variant files for one icon (max 70). */
export function variantCount(icon) {
  if (!icon || !icon.variants) return 0;
  return Object.values(icon.variants).reduce((n, arr) => n + arr.length, 0);
}

export function normalizeQuery(q) {
  return String(q || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Search name, aliases, keywords (ID + EN). Every whitespace-separated term must match
 * at least one field. Empty query matches everything.
 * W1: 'rumah' -> home.
 */
export function matchesQuery(icon, q) {
  const query = normalizeQuery(q);
  if (!query) return true;
  const terms = query.split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const fields = [icon.name, ...(icon.aliases || []), ...((icon.keywords && icon.keywords.id) || []), ...((icon.keywords && icon.keywords.en) || [])].map(
    normalizeQuery
  );
  return terms.every((term) => fields.some((f) => f.includes(term)));
}

/** Filter icon list by query, category, availability. */
export function filterIcons(icons, { q = '', category = '' } = {}) {
  return icons.filter((icon) => {
    if (category && icon.category !== category) return false;
    return matchesQuery(icon, q);
  });
}

/**
 * Pure virtual-grid window calculation. Given scroll position, viewport height,
 * fixed row height, column count and total item count, return the row range and
 * item slice that must be rendered (plus overscan rows above/below).
 */
export function computeWindow({ scrollTop, viewportH, rowH, cols, total, overscan = 2 }) {
  const safeCols = Math.max(1, cols);
  const rows = Math.ceil(total / safeCols);
  const firstRow = Math.max(0, Math.min(rows, Math.floor(Math.max(0, scrollTop) / rowH) - overscan));
  const lastRow = Math.max(firstRow, Math.min(rows, Math.ceil((Math.max(0, scrollTop) + viewportH) / rowH) + overscan));
  const startIndex = firstRow * safeCols;
  const endIndex = Math.min(total, lastRow * safeCols);
  return { cols: safeCols, rows, firstRow, lastRow, startIndex, endIndex, rendered: endIndex - startIndex };
}
