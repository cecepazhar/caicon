// Unit tests for the shared transform (W5): one function for preview + export.
// Run from site/: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SETTINGS,
  PNG_SIZES,
  buildExportSvg,
  buildPreviewSvg,
  baseStrokeWidth,
  dotBaseRadius,
  dotThemeOf,
  isStrokeSvg,
  normalizeColor,
  normalizeSettings,
  svgForPng,
  transformSvg
} from '../src/lib/transform.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const icons = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'icons.json'), 'utf8'));

const STROKE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-eye="12,12">
  <path data-role="body" d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z"/>
  <path data-role="detail" d="M10 20.5 V14.5 H14 V20.5"/>
</svg>`;

const NESTED = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-theme="neon" data-eye="12,12">
  <defs>
    <filter id="ca-neon-glow" filterUnits="userSpaceOnUse" x="-6" y="-6" width="36" height="36">
      <feGaussianBlur in="SourceGraphic" stdDeviation="2.03" result="blur"/>
    </filter>
  </defs>
  <g filter="url(#ca-neon-glow)" stroke="currentColor" stroke-width="3" opacity="0.62">
    <path data-role="body" d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z"/>
  </g>
  <g stroke="currentColor" stroke-width="2">
    <path data-role="detail" d="M10 20.5 V14.5 H14 V20.5"/>
  </g>
</svg>`;

const DUOTONE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-style="duotone" data-eye="12,12">
  <path data-role="body" d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z" fill="var(--ca-accent,currentColor)" fill-opacity="0.25"/>
  <path data-role="detail" d="M10 20.5 V14.5 H14 V20.5"/>
</svg>`;

const DOT_BULAT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" data-theme="dot-bulat" data-style="regular" data-eye="12,12">
  <path d="M11 3a.44.44 0 11.001 0m1 0a.44.44 0 11.001 0m-2 1a.44.44 0 11.001 0"/>
</svg>`;

const DOT_KOTAK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" stroke="none" data-style="regular" data-theme="dot-kotak" data-eye="12,12">
  <path d="M11.302 2.302h.396v.396h-.396zm1 0h.396v.396h-.396zM10.302 3.302h.396v.396h-.396z"/>
</svg>`;

test('W5: transform default mempertahankan viewBox 24 dan ukuran mengatur width/height', () => {
  const out = transformSvg(STROKE, {});
  assert.match(out, /^<svg [^>]*viewBox="0 0 24 24"/);
  assert.match(out, /width="96"/);
  assert.match(out, /height="96"/);
  assert.ok(out.endsWith('</svg>'));
  assert.ok(out.includes('d="M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z"'), 'geometri tidak berubah');

  const big = transformSvg(STROKE, { size: 512 });
  assert.match(big, /width="512"/);
  assert.match(big, /height="512"/);
  assert.match(big, /viewBox="0 0 24 24"/, 'viewBox tetap saat ukuran berubah');
  assert.equal(DEFAULT_SETTINGS.size, 96);
  assert.deepEqual(PNG_SIZES, [64, 128, 256, 512]);
});

test('W5: warna utama mengganti currentColor; warna kosong mempertahankan currentColor', () => {
  const colored = transformSvg(STROKE, { color: '#ff0066' });
  assert.ok(!colored.includes('currentColor'), 'tidak ada currentColor tersisa');
  assert.ok(colored.includes('stroke="#ff0066"'));
  const kept = transformSvg(STROKE, { color: '' });
  assert.ok(kept.includes('stroke="currentColor"'));
});

test('W5: warna kedua (accent) untuk duotone; fallback ke warna utama', () => {
  const accented = transformSvg(DUOTONE, { color: '#111111', accent: '#22d3ee' });
  assert.ok(accented.includes('fill="#22d3ee"'), 'body duotone memakai accent');
  assert.ok(accented.includes('stroke="#111111"'));
  assert.ok(!accented.includes('var(--ca-accent'), 'tidak ada var tersisa');

  const fallback = transformSvg(DUOTONE, { color: '#111111' });
  assert.ok(fallback.includes('fill="#111111"'), 'tanpa accent, pakai warna utama');
});

test('W5: tebal garis menimpa stroke-width root dan turunannya secara proporsional', () => {
  const out = transformSvg(STROKE, { strokeWidth: 3 });
  assert.match(out, /stroke-width="3"/);
  const nested = transformSvg(NESTED, { strokeWidth: 4 }); // base 2 -> rasio 2
  assert.equal(baseStrokeWidth(NESTED), 2);
  assert.match(nested, /^<svg [^>]*stroke-width="4"/);
  assert.match(nested, /stroke-width="6"/, 'g dalam ikut berskala (3 * 2)');
  assert.match(nested, /stroke-width="4"\/>|stroke-width="4">/, 'detail ikut berskala (2 * 2)');
});

test('W5: garis tidak ikut membesar (fixedStroke) -> tebal visual tetap, viewBox tetap', () => {
  const base = 2;
  for (const size of [24, 48, 96, 256, 512]) {
    const out = transformSvg(STROKE, { size, fixedStroke: true });
    const rootWidth = parseFloat(/stroke-width="([\d.]+)"/.exec(out)[1]);
    const renderedPx = (rootWidth * size) / 24; // viewBox 24 -> px
    assert.ok(Math.abs(renderedPx - base) < 0.01, `size ${size}: tebal visual ${renderedPx} harus ${base}`);
    assert.match(out, /viewBox="0 0 24 24"/);
  }
  // tanpa fixedStroke, tebal ikut membesar bersama ukuran
  const scaling = transformSvg(STROKE, { size: 48 });
  const scalingWidth = parseFloat(/stroke-width="([\d.]+)"/.exec(scaling)[1]);
  assert.equal(scalingWidth, 2);
  assert.equal((scalingWidth * 48) / 24, 4, 'biasa: 2 user unit pada 48px = 4px');
  // fixedStroke + strokeWidth eksplisit: 3px tetap
  const fixed3 = transformSvg(STROKE, { size: 96, strokeWidth: 3, fixedStroke: true });
  const w3 = parseFloat(/stroke-width="([\d.]+)"/.exec(fixed3)[1]);
  assert.equal(w3, 0.75);
  assert.equal((w3 * 96) / 24, 3);
});

test('W5: putar 0/90/180/270 memakai rotasi tengah 12,12 dan menolak nilai lain', () => {
  for (const deg of [90, 180, 270]) {
    const out = transformSvg(STROKE, { rotate: deg });
    assert.ok(out.includes(`<g transform="rotate(${deg} 12 12)">`), `rotate ${deg}`);
    assert.ok(out.includes('</g></svg>'));
    assert.ok(!out.includes('currentColor'));
  }
  assert.ok(!transformSvg(STROKE, { rotate: 0 }).includes('<g transform='));
  assert.ok(!transformSvg(STROKE, { rotate: 45 }).includes('<g transform='), 'nilai ilegal diabaikan');
});

test('W5: balik H/V dan kombinasinya berada di dalam amplop transform yang sama', () => {
  const h = transformSvg(STROKE, { flipH: true });
  assert.ok(h.includes('translate(24 0) scale(-1 1)'));
  const v = transformSvg(STROKE, { flipV: true });
  assert.ok(v.includes('translate(0 24) scale(1 -1)'));
  const both = transformSvg(STROKE, { flipH: true, flipV: true, rotate: 90 });
  assert.ok(both.includes('rotate(90 12 12) translate(24 24) scale(-1 -1)'));
});

test('W5: latar menambah rect penuh di luar grup rotasi', () => {
  const out = transformSvg(STROKE, { background: '#0b1020', rotate: 90 });
  const rect = '<rect x="0" y="0" width="24" height="24" fill="#0b1020"/>';
  assert.ok(out.includes(rect));
  assert.ok(out.indexOf(rect) < out.indexOf('<g transform='), 'latar tidak ikut diputar');
  assert.ok(!transformSvg(STROKE, { background: '' }).includes('<rect'));
});

test('W5: defs tetap di luar grup transform dan ikut dipertahankan', () => {
  const out = transformSvg(NESTED, { rotate: 180, strokeWidth: 3 });
  assert.ok(out.includes('id="ca-neon-glow"'));
  assert.ok(out.indexOf('</defs>') < out.indexOf('<g transform='), 'defs di luar grup');
});

test('W5: ukuran titik (dot-bulat) mengubah radius semua arc, posisi titik tetap', () => {
  assert.equal(dotThemeOf(DOT_BULAT), 'dot-bulat');
  assert.equal(dotBaseRadius(DOT_BULAT), 0.44);
  assert.equal(isStrokeSvg(DOT_BULAT), false);
  const out = transformSvg(DOT_BULAT, { dotRadius: 0.2 });
  const radii = [...out.matchAll(/a([\d.]+) ([\d.]+) 0 11\.001 0/g)].map((m) => parseFloat(m[1]));
  assert.equal(radii.length, 3);
  assert.ok(radii.every((r) => Math.abs(r - 0.2) < 1e-9), `radii ${radii}`);
  assert.equal(dotBaseRadius(out), 0.2);
  assert.ok(out.includes('M11 3a'), 'pusat titik tidak bergeser');
  // tanpa dotRadius: arc tidak diubah
  assert.equal((DOT_BULAT.match(/a\.44\.44/g) || []).length, 3);
  assert.ok(transformSvg(DOT_BULAT, {}).includes('a.44.44 0 11.001 0'));
});

test('W5: ukuran titik (dot-kotak) mengubah sisi kotak dan mempertahankan pusat tiap titik', () => {
  assert.equal(dotThemeOf(DOT_KOTAK), 'dot-kotak');
  assert.ok(Math.abs(dotBaseRadius(DOT_KOTAK) - 0.198) < 1e-9);
  const out = transformSvg(DOT_KOTAK, { dotRadius: 0.25 }); // sisi = 0.5
  // pusat (11.5,2.5) -> kiri atas 11.25 2.25; pusat (12.5,2.5) -> 12.25 2.25; pusat (10.5,3.5) -> 10.25 3.25
  assert.ok(out.includes('M11.25 2.25h0.5v0.5h-0.5z'), out);
  assert.ok(out.includes('M12.25 2.25h0.5v0.5h-0.5z'), out);
  assert.ok(out.includes('M10.25 3.25h0.5v0.5h-0.5z'), out);
  assert.equal(dotBaseRadius(out), 0.25);
  // tema non-dot mengabaikan dotRadius
  assert.ok(!transformSvg(STROKE, { dotRadius: 0.5 }).includes('0.5v'));
});

test('W5: ukuran titik diabaikan untuk gaya solid tema dot (bukan grid titik)', () => {
  const SOLID_KOTAK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" stroke="none" data-style="solid" data-theme="dot-kotak" data-eye="12,12">
  <path d="M11 2h2v1h-2zM10 3h4v1h-4z"/>
</svg>`;
  assert.equal(dotThemeOf(SOLID_KOTAK), 'dot-kotak');
  assert.equal(dotBaseRadius(SOLID_KOTAK), null, 'bukan grid titik');
  const out = transformSvg(SOLID_KOTAK, { dotRadius: 0.25 });
  assert.ok(out.includes('M11 2h2v1h-2zM10 3h4v1h-4z'), 'geometri solid tidak diubah');
  // radius multi-digit: "a.44.44" tidak boleh terbaca ".44.4" + "4"
  const resized = transformSvg(DOT_BULAT, { dotRadius: 0.25 });
  assert.ok(resized.includes('a0.25 0.25 0 11.001 0'), resized);
  assert.ok(!/a0\.25 [^0]/.test(resized), 'kedua radius sama');
});

test('W5: pratinjau dan ekspor identik karena memakai fungsi yang sama', () => {
  const settings = {
    color: '#f8fafc',
    accent: '#22d3ee',
    size: 128,
    strokeWidth: 2.5,
    fixedStroke: true,
    rotate: 90,
    flipH: true,
    background: '#0b1020',
    dotRadius: 0.3
  };
  for (const raw of [STROKE, DUOTONE, NESTED, DOT_BULAT, DOT_KOTAK]) {
    const preview = buildPreviewSvg(raw, settings);
    const exported = buildExportSvg(raw, settings);
    assert.equal(preview, exported, 'pratinjau === ekspor');
    assert.equal(preview, transformSvg(raw, settings));
    assert.ok(preview.startsWith('<svg ') && preview.endsWith('</svg>'));
  }
  // determinisme: dua panggilan identik
  assert.equal(transformSvg(STROKE, settings), transformSvg(STROKE, settings));
});

test('W5: svgForPng memakai transform yang sama dengan ukuran target 64..512', () => {
  const settings = { color: '#0ea5e9', rotate: 180, background: '#ffffff' };
  for (const size of PNG_SIZES) {
    const out = svgForPng(DUOTONE, settings, size);
    assert.match(out, new RegExp(`width="${size}"`));
    assert.match(out, new RegExp(`height="${size}"`));
    assert.match(out, /viewBox="0 0 24 24"/);
    assert.ok(out.includes('rotate(180 12 12)'));
    assert.ok(out.includes('fill="#0ea5e9"'));
    assert.equal(out, transformSvg(DUOTONE, { ...settings, size }));
  }
});

test('W5: masukan berbahaya dinetralkan (hanya warna hex yang diterima)', () => {
  assert.equal(normalizeColor('#GGG'), '');
  assert.equal(normalizeColor('" onload="alert(1)'), '');
  assert.equal(normalizeColor('#0EA5E9'), '#0ea5e9');
  const out = transformSvg(STROKE, { color: '" onload="alert(1)', background: 'javascript:alert(1)', size: 99999 });
  assert.ok(!out.includes('onload'));
  assert.ok(!out.includes('javascript:'));
  assert.match(out, /width="512"/, 'ukuran dijepit ke batas atas');
  assert.equal(normalizeSettings({ rotate: 33, size: 1, strokeWidth: -4 }).rotate, 0);
  assert.equal(normalizeSettings({ size: 1 }).size, 16);
  assert.equal(normalizeSettings({ strokeWidth: -4 }).strokeWidth, null);
});

test('W5: transform bekerja pada SVG asli dari katalog (icons.json)', () => {
  const home = icons.find((i) => i.name === 'home');
  assert.ok(home && home.svgInline, 'home.svgInline tersedia');
  const out = transformSvg(home.svgInline, { color: '#22d3ee', size: 64, rotate: 90 });
  assert.match(out, /width="64"/);
  assert.match(out, /height="64"/);
  assert.ok(out.includes('#22d3ee'));
  assert.ok(!out.includes('currentColor'));
  assert.ok(out.includes('rotate(90 12 12)'));
  assert.ok(out.includes('M3.5 11 L12 3.5 L20.5 11 H18 V20.5 H6 V11 Z'), 'path asli utuh');
  assert.equal(dotThemeOf(home.svgInline), null);
});
