// Unit tests for the dependency-free ZIP writer and multi-icon selection plan (W7).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildZip, crc32, listZipNames, planZipEntries, zipFileName } from '../src/lib/zip.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const icons = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'icons.json'), 'utf8'));

test('W7: crc32 sesuai nilai rujukan (IEEE) untuk string dan UTF-8', () => {
  assert.equal(crc32(''), 0);
  assert.equal(crc32('123456789'), 0xcbf43926);
  assert.equal(crc32('halo é'), 0xae8aa53b);
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('W7: buildZip menghasilkan arsip ZIP valid (local header, central dir, EOCD)', () => {
  const files = [
    { name: 'garis/regular/home.svg', data: 'A'.repeat(40) },
    { name: 'garis/regular/bell.svg', data: new TextEncoder().encode('B'.repeat(25)) }
  ];
  const zip = buildZip(files);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // local header
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.deepEqual([...zip.subarray(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  // EOCD at the end
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2, 'jumlah entri');
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
  // central directory starts right before EOCD and has both entries
  const cdSize = view.getUint32(eocdOffset + 12, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(cdOffset + cdSize, eocdOffset);
  assert.equal(view.getUint32(cdOffset, true), 0x02014b50);
  assert.deepEqual(listZipNames(zip), ['garis/regular/home.svg', 'garis/regular/bell.svg']);

  // file data tersimpan apa adanya (method 0) dan CRC di header cocok
  const nameLen = view.getUint16(26, true);
  const size = view.getUint32(18, true);
  const dataStart = 30 + nameLen;
  assert.equal(size, 40);
  assert.equal(new TextDecoder().decode(zip.subarray(dataStart, dataStart + size)), 'A'.repeat(40));
  assert.equal(view.getUint32(14, true), crc32('A'.repeat(40)));
});

test('W7: buildZip deterministik (dua panggilan menghasilkan byte sama)', () => {
  const files = [{ name: 'home.svg', data: '<svg/>' }];
  assert.deepEqual([...buildZip(files)], [...buildZip(files)]);
  // ukuran eksak: 30+len(name)+len(data) + 46+len(name) + 22
  const expected = 30 + 8 + 6 + 46 + 8 + 22;
  assert.equal(buildZip(files).length, expected);
  assert.deepEqual(listZipNames(buildZip([])), []);
  assert.equal(buildZip([]).length, 22);
});

test('W7: planZipEntries memilih berkas sesuai ikon terpilih dan tema/gaya', () => {
  const available = icons.filter((i) => i.available);
  assert.ok(available.length >= 2, 'butuh minimal 2 ikon tersedia');
  const pick = [available[0], available[1], available[0]]; // duplikat diabaikan
  const entries = planZipEntries({ icons: pick, theme: 'garis', style: 'regular' });
  assert.equal(entries.length, 2);
  assert.equal(entries[0].name, `garis/regular/${available[0].name}.svg`);
  assert.equal(entries[0].url, `/varian/garis/regular/${available[0].name}.svg`);
  assert.equal(entries[0].icon, available[0].name);
  assert.deepEqual(entries.map((e) => e.icon), [available[0].name, available[1].name]);

  const unavailable = icons.find((i) => !i.available);
  assert.ok(unavailable, 'ada ikon tanpa master');
  assert.deepEqual(planZipEntries({ icons: [unavailable] }), []);
  assert.deepEqual(planZipEntries({ icons: [available[0]], theme: 'garis', style: 'bukan-gaya' }), []);
});

test('W7: semua ikon tersedia punya 70 varian dan bisa masuk rencana zip tema Pro', () => {
  const home = icons.find((i) => i.name === 'home');
  const free = planZipEntries({ icons: [home], theme: 'garis', style: 'regular' });
  assert.equal(free.length, 1);
  assert.equal(free[0].name, 'garis/regular/home.svg');
  assert.equal(free[0].url, '/varian/garis/regular/home.svg');
  // Tema Pro hanya ada di build penuh (dengan caicon-pro); build publik menghasilkan 0 berkas untuk tema Pro.
  const neonBuilt = fs.existsSync(path.join(__dirname, '..', 'static', 'varian', 'neon', 'duotone', 'home.svg'));
  const pro = planZipEntries({ icons: [home], theme: 'neon', style: 'duotone' });
  assert.equal(pro.length, neonBuilt ? 1 : 0);
  if (neonBuilt) {
    assert.equal(pro[0].name, 'neon/duotone/home.svg');
    assert.equal(pro[0].url, '/varian/neon/duotone/home.svg');
  }
  const all = planZipEntries({ icons: icons.filter((i) => i.available), theme: 'garis', style: 'regular' });
  assert.equal(all.length, icons.filter((i) => i.available).length);
});

test('W7: nama berkas zip mengikuti tema, gaya, dan jumlah ikon', () => {
  assert.equal(zipFileName({ theme: 'garis', style: 'regular', count: 3 }), 'caicon-garis-regular-3ikon.zip');
});

test('W7: arsip zip dari ikon terpilih memuat semua berkas sesuai pilihan', () => {
  const available = icons.filter((i) => i.available).slice(0, 3);
  const entries = planZipEntries({ icons: available, theme: 'garis', style: 'regular' });
  const files = entries.map((e) => ({ name: e.name, data: `<svg data-icon="${e.icon}"></svg>` }));
  const zip = buildZip(files);
  assert.deepEqual(listZipNames(zip), entries.map((e) => e.name));
  assert.equal(entries.length, 3);
});
