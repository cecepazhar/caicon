// Unit tests for copy-ready code snippets (W6): SVG, Svelte, Templ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SNIPPET_FORMATS, canUseComponent, pascalCase, snippetFor, svelteSnippet, templSnippet } from '../src/lib/snippets.js';
import { transformSvg } from '../src/lib/transform.js';

const STROKE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-eye="12,12">
  <path data-role="body" d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z"/>
  <path data-role="detail" d="M10 20.5 V14.5 H14 V20.5"/>
</svg>`;

const NEON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" data-theme="neon" data-style="regular" data-eye="12,12">
  <path data-role="body" d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z"/>
</svg>`;

test('W6: pascalCase membuat nama komponen dari nama ikon', () => {
  assert.equal(pascalCase('home'), 'Home');
  assert.equal(pascalCase('arrow-down'), 'ArrowDown');
  assert.equal(pascalCase('shopping-cart'), 'ShoppingCart');
  assert.equal(pascalCase('check'), 'Check');
});

test('W6: Svelte garis default memakai impor @caicon/svelte/garis + props', () => {
  const code = svelteSnippet({ name: 'home', theme: 'garis', style: 'regular', svg: STROKE, settings: {} });
  assert.ok(code.includes('<script>'));
  assert.ok(code.includes("import { Home } from '@caicon/svelte/garis';"));
  assert.ok(code.includes('<Home size={96} color="#e2e8f0" weight="regular" label="home" />'));
  assert.ok(!code.includes('<svg'), 'bukan markup inline');
});

test('W6: Svelte meneruskan size, strokeWidth, dan mengabaikan strokeWidth untuk solid', () => {
  const code = svelteSnippet({
    name: 'home',
    theme: 'garis',
    style: 'regular',
    svg: STROKE,
    settings: { size: 32, strokeWidth: 1.5, color: '#0ea5e9' }
  });
  assert.ok(code.includes('size={32}'));
  assert.ok(code.includes('strokeWidth={1.5}'));
  assert.ok(code.includes('color="#0ea5e9"'));
  assert.ok(code.includes('weight="regular"'));

  const solid = svelteSnippet({ name: 'home', theme: 'garis', style: 'solid', svg: STROKE, settings: { strokeWidth: 3 } });
  assert.ok(solid.includes('weight="solid"'));
  assert.ok(!solid.includes('strokeWidth'), 'solid tidak memakai stroke width');
});

test('W6: Svelte jatuh ke markup inline untuk tema Pro dan pengaturan yang tidak didukung komponen', () => {
  const neon = svelteSnippet({ name: 'bell', theme: 'neon', style: 'regular', svg: NEON, settings: {} });
  assert.ok(!neon.includes('@caicon/svelte'), 'tema Pro tidak mengklaim impor komponen');
  assert.ok(neon.includes('<svg'), 'markup inline');
  assert.ok(neon.includes('<!--'), 'ada catatan varian');

  for (const settings of [{ rotate: 90 }, { flipH: true }, { background: '#0b1020' }, { fixedStroke: true }, { dotRadius: 0.3 }]) {
    const code = svelteSnippet({ name: 'home', theme: 'garis', style: 'regular', svg: STROKE, settings });
    assert.ok(!code.includes('@caicon/svelte'), `markup untuk ${JSON.stringify(settings)}`);
    assert.ok(code.includes('<svg'));
    assert.equal(canUseComponent({ theme: 'garis', style: 'regular', settings }), false);
  }
  // accent pada duotone juga tidak bisa lewat props -> markup
  assert.equal(canUseComponent({ theme: 'garis', style: 'duotone', settings: { accent: '#22d3ee' } }), false);
  assert.equal(canUseComponent({ theme: 'garis', style: 'regular', settings: {} }), true);
});

test('W6: Templ garis memakai komponen Go @garis.<Nama>(caicon.Props{...})', () => {
  const code = templSnippet({
    name: 'arrow-down',
    theme: 'garis',
    style: 'regular',
    svg: STROKE,
    settings: { size: 24, strokeWidth: 1.5, color: '#0ea5e9' }
  });
  assert.ok(code.includes('package komponen'));
  assert.ok(code.includes('caicon "github.com/cecepazhar/caicon/packages/templ"'));
  assert.ok(code.includes('"github.com/cecepazhar/caicon/packages/templ/garis"'));
  assert.ok(code.includes('templ ArrowDown() {'));
  assert.ok(
    code.includes('@garis.ArrowDown(caicon.Props{Size: 24, Color: "#0ea5e9", Weight: "regular", StrokeWidth: "1.5", Label: "arrow-down"})'),
    code
  );
});

test('W6: Templ jatuh ke markup svg yang valid (self-closing diperluas) untuk non-garis', () => {
  const code = templSnippet({ name: 'bell', theme: 'neon', style: 'regular', svg: NEON, settings: {} });
  assert.ok(code.includes('package komponen'));
  assert.ok(!code.includes('@garis.'));
  assert.ok(code.includes('templ Bell() {'));
  assert.ok(code.includes('<svg'));
  assert.ok(code.includes('></path>'), 'tag ditutup eksplisit untuk templ');
  assert.ok(!code.includes('/>'), 'tidak ada self-closing tag');
});

test('W6: snippetFor mengembalikan SVG hasil transform dan menolak format asing', () => {
  const finalSvg = transformSvg(STROKE, { color: '#22d3ee', size: 64 });
  assert.equal(snippetFor('svg', { svg: finalSvg }), finalSvg.trim());
  assert.equal(snippetFor('svelte', { name: 'home', theme: 'garis', style: 'regular', svg: finalSvg, settings: {} }), svelteSnippet({ name: 'home', theme: 'garis', style: 'regular', svg: finalSvg, settings: {} }));
  assert.equal(snippetFor('templ', { name: 'home', theme: 'garis', style: 'regular', svg: finalSvg, settings: {} }), templSnippet({ name: 'home', theme: 'garis', style: 'regular', svg: finalSvg, settings: {} }));
  assert.throws(() => snippetFor('python', {}), /tidak dikenal/);
  assert.deepEqual(SNIPPET_FORMATS.map((f) => f.id), ['svg', 'svelte', 'templ']);
});
