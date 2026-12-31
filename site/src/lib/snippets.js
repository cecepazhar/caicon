// Copy-ready code snippets (W6): SVG, Svelte and Templ.
// Pure functions so the exact snippets can be unit-tested in Node.
import { normalizeSettings } from './transform.js';

export const SNIPPET_FORMATS = [
  { id: 'svg', label: 'SVG' },
  { id: 'svelte', label: 'Svelte' },
  { id: 'templ', label: 'Templ' }
];

const GARIS_STYLES = ['thin', 'light', 'regular', 'bold', 'solid', 'duotone', 'sharp'];

/** 'arrow-down' -> 'ArrowDown' (component name in both @caicon/svelte and @caicon/templ). */
export function pascalCase(name) {
  return String(name || '')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join('');
}

function settingFlags(settings) {
  return {
    rotate: !!settings.rotate,
    flip: !!(settings.flipH || settings.flipV),
    background: !!settings.background,
    dot: settings.dotRadius !== null,
    fixedStroke: !!settings.fixedStroke
  };
}

/**
 * The generated component packages only ship the Free theme (garis) and do not
 * expose rotate/flip/background/dot/constant-stroke props, so those cases fall back
 * to inline markup instead of pretending a component call would produce the preview.
 */
export function canUseComponent({ theme, style, settings }) {
  if (theme !== 'garis' || !GARIS_STYLES.includes(style)) return false;
  const s = normalizeSettings(settings);
  const flags = settingFlags(s);
  if (flags.rotate || flags.flip || flags.background || flags.dot || flags.fixedStroke) return false;
  if (style === 'duotone' && s.accent) return false;
  return true;
}

function propsList({ settings, style, label }) {
  const s = normalizeSettings(settings);
  const props = [`size={${s.size}}`];
  if (s.color) props.push(`color="${s.color}"`);
  props.push(`weight="${style}"`);
  if (s.strokeWidth !== null && style !== 'solid') props.push(`strokeWidth={${s.strokeWidth}}`);
  if (label) props.push(`label="${label}"`);
  return props;
}

export function svelteSnippet({ name, theme = 'garis', style = 'regular', svg = '', settings = {} }) {
  const component = pascalCase(name);
  const s = normalizeSettings(settings);
  if (canUseComponent({ theme, style, settings: s })) {
    const props = propsList({ settings: s, style, label: name });
    return [
      '<script>',
      `  import { ${component} } from '@caicon/svelte/garis';`,
      '</script>',
      '',
      `<${component} ${props.join(' ')} />`
    ].join('\n');
  }
  const note = theme === 'garis' ? `garis/${style}` : `${theme}/${style}`;
  return [
    `<!-- Ikon ${name} (${note}) dengan pengaturan aktif: markup inline, tanpa impor paket. -->`,
    String(svg || '').trim()
  ].join('\n');
}

function closeSelfClosingTags(markup) {
  return markup.replace(/<([a-zA-Z][\w-]*)([^>]*?)\/>/g, '<$1$2></$1>');
}

function indentBlock(text, pad = '\t\t') {
  return String(text)
    .split('\n')
    .map((line) => pad + line)
    .join('\n');
}

export function templSnippet({ name, theme = 'garis', style = 'regular', svg = '', settings = {} }) {
  const component = pascalCase(name);
  const s = normalizeSettings(settings);
  if (canUseComponent({ theme, style, settings: s })) {
    const propsArgs = [];
    propsArgs.push(`Size: ${s.size}`);
    if (s.color) propsArgs.push(`Color: "${s.color}"`);
    propsArgs.push(`Weight: "${style}"`);
    if (s.strokeWidth !== null && style !== 'solid') propsArgs.push(`StrokeWidth: "${s.strokeWidth}"`);
    propsArgs.push(`Label: "${name}"`);
    return [
      `// ikon_${name}.templ — komponen Templ CAIcon (tema garis, gaya ${style})`,
      'package komponen',
      '',
      'import (',
      '\tcaicon "github.com/cecepazhar/caicon/packages/templ"',
      '\t"github.com/cecepazhar/caicon/packages/templ/garis"',
      ')',
      '',
      `templ ${component}() {`,
      `\t@garis.${component}(caicon.Props{${propsArgs.join(', ')}})`,
      '}'
    ].join('\n');
  }
  const markup = closeSelfClosingTags(String(svg || '').trim());
  const note = theme === 'garis' ? `garis/${style}` : `${theme}/${style}`;
  return [
    `// ikon_${name}.templ — markup inline (${note}); paket komponen publik hanya tema garis.`,
    'package komponen',
    '',
    `templ ${component}() {`,
    indentBlock(markup),
    '}'
  ].join('\n');
}

export function svgSnippet({ svg = '' }) {
  return String(svg || '').trim();
}

/** Dispatch for the copy tabs. Unknown formats throw so callers cannot silently copy nothing. */
export function snippetFor(format, context = {}) {
  switch (format) {
    case 'svg':
      return svgSnippet(context);
    case 'svelte':
      return svelteSnippet(context);
    case 'templ':
      return templSnippet(context);
    default:
      throw new Error(`Format kode tidak dikenal: ${format}`);
  }
}
