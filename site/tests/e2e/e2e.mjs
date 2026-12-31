// T037 e2e untuk situs statis CAIcon (W1, W2, W4, W5, W6, W7, halaman statis).
// Pakai playwright-core + Edge/Chrome yang sudah terpasang di mesin (tanpa unduh browser).
// Jalankan: BASE_URL=http://localhost:4319 node tests/e2e/e2e.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.join(ROOT, 'e2e');
const DL_DIR = path.join(OUT_DIR, 'downloads');
fs.mkdirSync(DL_DIR, { recursive: true });

const BASE = (process.env.BASE_URL || 'http://localhost:4319').replace(/\/$/, '');

const BROWSER_CANDIDATES = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
].filter(Boolean);

function findBrowser() {
  for (const p of BROWSER_CANDIDATES) if (fs.existsSync(p)) return p;
  throw new Error('Tidak menemukan chrome.exe / msedge.exe di mesin.');
}

const results = [];
function record(id, name, pass, details) {
  results.push({ id, name, pass: !!pass, details });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${id} ${name}`);
  for (const k of Object.keys(details || {})) {
    const v = details[k];
    console.log(`      ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
  }
}

function pngInfo(buf) {
  const sig = buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a';
  const width = buf.length >= 24 ? buf.readUInt32BE(16) : 0;
  const height = buf.length >= 24 ? buf.readUInt32BE(20) : 0;
  return { sig, width, height };
}

function zipEntries(buf) {
  const entries = [];
  let off = 0;
  while (off + 30 <= buf.length && buf.readUInt32LE(off) === 0x04034b50) {
    const method = buf.readUInt16LE(off + 8);
    const compSize = buf.readUInt32LE(off + 18);
    const nameLen = buf.readUInt16LE(off + 26);
    const extraLen = buf.readUInt16LE(off + 28);
    const name = buf.slice(off + 30, off + 30 + nameLen).toString('utf8');
    const dataStart = off + 30 + nameLen + extraLen;
    const data = buf.slice(dataStart, dataStart + compSize);
    entries.push({ name, method, size: compSize, data });
    off = dataStart + compSize;
  }
  return entries;
}

const browserPath = findBrowser();
console.log(`BASE_URL=${BASE}`);
console.log(`BROWSER=${browserPath}`);
const browser = await chromium.launch({
  executablePath: browserPath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
const page = await context.newPage();
page.setDefaultTimeout(15000);
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));

async function gotoReady(url) {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(400);
}

async function actWithRetry(action, verify, attempts = 4) {
  for (let i = 0; i < attempts; i++) {
    await action();
    const ok = await page
      .waitForFunction(verify, null, { timeout: 2500 })
      .then(() => true)
      .catch(() => false);
    if (ok) return true;
    await page.waitForTimeout(300);
  }
  return false;
}

async function setInput(selector, value, eventType = 'input') {
  await page.locator(selector).evaluate(
    (el, { value, eventType }) => {
      el.value = value;
      el.dispatchEvent(new Event(eventType, { bubbles: true }));
    },
    { value, eventType }
  );
}

async function readClipboard() {
  return page.evaluate(async () => {
    try {
      return await navigator.clipboard.readText();
    } catch (err) {
      return 'READ_ERROR: ' + String(err);
    }
  });
}

// ---------------------------------------------------------------- (a) W1
try {
  await gotoReady(`${BASE}/`);
  await page.waitForSelector('.grid .cell', { state: 'visible' });
  const gridVisible = await page.locator('.grid .cell').first().isVisible();
  const totalAll = Number(await page.locator('.viewport').getAttribute('data-total'));
  const cellsBefore = await page.locator('.grid .cell').count();
  const renderedAttr = Number(await page.locator('.viewport').getAttribute('data-rendered'));

  const searched = await actWithRetry(
    () => page.fill('#q', 'rumah'),
    () => {
      const names = [...document.querySelectorAll('.grid .cell .name')].map((n) => n.textContent.trim());
      return names.length >= 1 && names.includes('home') && new URL(location.href).searchParams.get('q') === 'rumah';
    }
  );
  const names = await page.locator('.grid .cell .name').allTextContents();
  const urlAfterSearch = page.url();
  const resultBar = (await page.locator('.result-bar').innerText()).replace(/\s+/g, ' ').trim();
  const pass = gridVisible && searched && names.includes('home') && names.length === 1 && urlAfterSearch.includes('q=rumah');
  record('a', "W1 / -> grid tampil; ketik 'rumah' -> hasil memuat 'home'", pass, {
    gridVisible,
    dataTotalDefault: totalAll,
    cellsRenderedBeforeSearch: cellsBefore,
    dataRenderedBeforeSearch: renderedAttr,
    urlAfterSearch,
    resultBar,
    cellsShown: names.length,
    namesShown: names.slice(0, 12).join(', '),
    homeFound: names.includes('home')
  });
} catch (e) {
  record('a', "W1 / -> grid tampil; ketik 'rumah' -> hasil memuat 'home'", false, { error: String(e) });
}

// ---------------------------------------------------------------- (b) W2
try {
  await gotoReady(`${BASE}/`);
  await page.waitForSelector('.grid .cell');
  const okK = await actWithRetry(
    () => page.selectOption('#kategori', 'navigation'),
    () => new URL(location.href).searchParams.get('kategori') === 'navigation'
  );
  const okT = await actWithRetry(
    () => page.selectOption('#tema', 'garis'),
    () => new URL(location.href).searchParams.get('tema') === 'garis'
  );
  const okG = await actWithRetry(
    () => page.selectOption('#gaya', 'regular'),
    () => new URL(location.href).searchParams.get('gaya') === 'regular'
  );
  const url1 = page.url();
  const sel1 = {
    kategori: await page.inputValue('#kategori'),
    tema: await page.inputValue('#tema'),
    gaya: await page.inputValue('#gaya')
  };
  await gotoReady(url1);
  await page.waitForSelector('.grid .cell');
  const sel2 = {
    kategori: await page.inputValue('#kategori'),
    tema: await page.inputValue('#tema'),
    gaya: await page.inputValue('#gaya')
  };
  // kombinasi non-default (neon + bold) untuk memastikan URL ikut berubah
  await page.selectOption('#tema', 'neon');
  await page.waitForFunction(() => new URL(location.href).searchParams.get('tema') === 'neon', null, { timeout: 4000 }).catch(() => {});
  await page.selectOption('#gaya', 'bold');
  await page.waitForFunction(() => new URL(location.href).searchParams.get('gaya') === 'bold', null, { timeout: 4000 }).catch(() => {});
  const url2 = page.url();
  const resultBar2 = (await page.locator('.result-bar').innerText()).replace(/\s+/g, ' ').trim();
  const cats = await page.locator('.grid .cell .cat').allTextContents();
  const allNav = cats.length > 0 && cats.every((c) => c.trim() === 'Navigasi');
  const u1 = new URL(url1);
  const queryOk =
    u1.searchParams.get('kategori') === 'navigation' &&
    u1.searchParams.get('tema') === 'garis' &&
    u1.searchParams.get('gaya') === 'regular';
  const pass =
    okK && okT && okG && queryOk && sel2.kategori === 'navigation' && sel2.tema === 'garis' && sel2.gaya === 'regular' && allNav;
  record('b', 'W2 filter kategori navigation + tema garis + gaya regular -> URL berisi query', pass, {
    url1,
    url2AfterNeonBold: url2,
    selectsBeforeReload: sel1,
    selectsAfterReload: sel2,
    resultBarAfterNeonBold: resultBar2,
    allCellsCategoryNavigation: allNav,
    sampleCellCount: cats.length
  });
} catch (e) {
  record('b', 'W2 filter kategori navigation + tema garis + gaya regular -> URL berisi query', false, { error: String(e) });
}

// ---------------------------------------------------------------- (c) W4
async function inspectDetail(url) {
  const resp = await page.goto(url, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(700);
  const status = resp ? resp.status() : 0;
  const h1 = (await page.locator('h1').first().innerText()).trim();
  const keywordsId = await page
    .locator('.chips-group')
    .filter({ hasText: 'Kata kunci Indonesia' })
    .locator('.chips a')
    .allTextContents();
  const keywordsEn = await page
    .locator('.chips-group')
    .filter({ hasText: 'Kata kunci Inggris' })
    .locator('.chips a')
    .allTextContents();
  const slotCount = await page.locator('.variants .slot').count();
  const filledSlots = await page.locator('.variants button.slot').count();
  const emptySlots = await page.locator('.variants .slot.empty').count();
  const variantSummary = (await page.locator('.meta dl').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  const code = (await page.locator('#snippet-code code').innerText().catch(() => '')).trim();
  return { url, status, h1, keywordsId, keywordsEn, slotCount, filledSlots, emptySlots, variantSummary, codeStartsWithSvg: code.startsWith('<svg') };
}

try {
  const viaHtml = await inspectDetail(`${BASE}/ikon/home.html`);
  await page.screenshot({ path: path.join(OUT_DIR, 'detail-home-html.png') }).catch(() => {});
  const clean = await inspectDetail(`${BASE}/ikon/home`);
  await page.screenshot({ path: path.join(OUT_DIR, 'detail-home.png') }).catch(() => {});
  const htmlOk = viaHtml.status === 200 && viaHtml.h1 === 'home' && viaHtml.keywordsId.includes('rumah') && viaHtml.slotCount === 70;
  const cleanOk =
    clean.status === 200 && clean.h1 === 'home' && clean.keywordsId.includes('rumah') && clean.slotCount === 70 && clean.filledSlots === 70;
  record('c', 'W4 /ikon/home.html -> nama, kata kunci, 70 slot varian', htmlOk, {
    urlHtml: viaHtml.url,
    htmlHttpStatus: viaHtml.status,
    htmlH1AfterHydration: viaHtml.h1,
    htmlKeywordsId: viaHtml.keywordsId.join(', '),
    htmlSlotCount: viaHtml.slotCount,
    urlClean: clean.url,
    cleanHttpStatus: clean.status,
    cleanH1: clean.h1,
    cleanKeywordsId: clean.keywordsId.join(', '),
    cleanKeywordsEn: clean.keywordsEn.join(', '),
    cleanSlotCount: clean.slotCount,
    cleanFilledSlots: clean.filledSlots,
    cleanEmptySlots: clean.emptySlots,
    cleanVariantSummary: clean.variantSummary,
    cleanCodeStartsWithSvg: clean.codeStartsWithSvg,
    cleanUrlOk: cleanOk,
    note: 'URL .html tampil 200 saat HTTP tetapi setelah hidrasi berubah jadi 404 (param nama="home.html"); URL bersih /ikon/home (yang dipakai link situs) menampilkan 70/70 slot.'
  });
} catch (e) {
  record('c', 'W4 /ikon/home.html -> nama, kata kunci, 70 slot varian', false, { error: String(e) });
}

// ---------------------------------------------------------------- (d) W6 salin kode SVG/Svelte/Templ
try {
  await gotoReady(`${BASE}/ikon/home`);
  await page.waitForSelector('#snippet-code code');
  const tabs = ['svg', 'svelte', 'templ'];
  const perTab = [];
  let allCopyOk = true;
  for (const t of tabs) {
    await page.locator(`#tab-${t}`).click();
    await page.waitForFunction((t) => document.querySelector('#snippet-code')?.getAttribute('data-format') === t, t, { timeout: 3000 }).catch(() => {});
    const shown = (await page.locator('#snippet-code code').innerText()).trim();
    const copyBtn = page.locator('button', { hasText: /Salin kode|Tersalin/ });
    await page.bringToFront();
    await copyBtn.click();
    await page.waitForFunction((t) => /Tersalin/.test(document.querySelector('.code-panel .btn.primary')?.textContent || ''), t, { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(200);
    const clip = (await readClipboard()).trim();
    const norm = (s) => s.replace(/\r\n/g, '\n').trim();
    const copyOk = norm(clip) === norm(shown) && clip.length > 0;
    let valid = false;
    if (t === 'svg') valid = clip.startsWith('<svg') && clip.includes('viewBox="0 0 24 24"') && clip.includes('</svg>');
    if (t === 'svelte') valid = /from '@caicon\/svelte\/garis'/.test(clip) && /<Home\s/.test(clip);
    if (t === 'templ') valid = clip.includes('package komponen') && clip.includes('templ Home()') && clip.includes('github.com/cecepazhar/caicon/packages/templ');
    if (!copyOk || !valid) allCopyOk = false;
    perTab.push({
      tab: t,
      copyButtonTextAfterClick: (await copyBtn.first().innerText()).replace(/\s+/g, ' ').trim(),
      shownLength: shown.length,
      clipboardLength: clip.length,
      clipboardHasCRLF: clip.includes('\r\n'),
      clipboardEqualsPanel: copyOk,
      contentValid: valid,
      head: clip.slice(0, 100).replace(/\n/g, '\\n')
    });
  }
  record('d', 'W6 salin kode SVG, Svelte, Templ (clipboard = isi panel tiap tab)', allCopyOk, { perTab });
} catch (e) {
  record('d', 'W6 salin kode SVG, Svelte, Templ (clipboard = isi panel tiap tab)', false, { error: String(e) });
}

// ---------------------------------------------------------------- (e) W6 unduh SVG + PNG 256
try {
  await gotoReady(`${BASE}/ikon/home`);
  await page.waitForSelector('#snippet-code code');
  const readSvgSnippet = async () => {
    await page.locator('#tab-svg').click();
    await page.waitForFunction(() => document.querySelector('#snippet-code')?.getAttribute('data-format') === 'svg', null, { timeout: 3000 }).catch(() => {});
    return (await page.locator('#snippet-code code').innerText()).trim();
  };
  const downloadVia = async (buttonName, destName) => {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('button', { hasText: buttonName }).first().click()]);
    const p = path.join(DL_DIR, destName);
    await dl.saveAs(p);
    return { path: p, suggested: dl.suggestedFilename(), size: fs.statSync(p).size, buf: fs.readFileSync(p) };
  };

  // 1) SVG default (garis/regular)
  const snippet1 = await readSvgSnippet();
  const svg1 = await downloadVia('Unduh SVG', 'home-garis-regular.svg');
  const svg1Text = svg1.buf.toString('utf8').trim();
  const svg1Valid = svg1Text.startsWith('<svg') && svg1Text.endsWith('</svg>');
  const svg1MatchesSnippet = svg1Text === snippet1;

  // 2) ganti ke varian Neon/Regular lalu unduh SVG lagi (target >1KB)
  await page.locator('.variants button.slot[title*="Neon / Regular"]').click();
  await page.waitForFunction(() => /data-theme="neon"/.test(document.querySelector('#snippet-code code')?.textContent || ''), null, { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(400);
  const snippet2 = await readSvgSnippet();
  const svg2 = await downloadVia('Unduh SVG', 'home-neon-regular.svg');
  const svg2Text = svg2.buf.toString('utf8').trim();
  const svg2Valid = svg2Text.startsWith('<svg') && svg2Text.includes('data-theme="neon"');
  const svg2Over1KB = svg2.size > 1024;
  const svg2MatchesSnippet = svg2Text === snippet2;

  // 3) PNG 256 (dari varian Neon/Regular yang sedang aktif)
  const png256 = await downloadVia('PNG 256', 'home-neon-regular-256.png');
  const info = pngInfo(png256.buf);
  const pngValid = info.sig && info.width === 256 && info.height === 256;
  const pngOver1KB = png256.size > 1024;

  const pass = svg1Valid && svg1MatchesSnippet && svg2Valid && svg2Over1KB && svg2MatchesSnippet && pngValid && pngOver1KB;
  record('e', 'W6 unduh SVG (event download, isi = pratinjau) dan PNG 256 sukses (>1KB, 256x256)', pass, {
    svgDefaultFile: path.relative(ROOT, svg1.path),
    svgDefaultSuggested: svg1.suggested,
    svgDefaultSizeBytes: svg1.size,
    svgDefaultValid: svg1Valid,
    svgDefaultEqualsSnippet: svg1MatchesSnippet,
    svgNeonFile: path.relative(ROOT, svg2.path),
    svgNeonSuggested: svg2.suggested,
    svgNeonSizeBytes: svg2.size,
    svgNeonValid: svg2Valid,
    svgNeonOver1KB: svg2Over1KB,
    svgNeonEqualsSnippet: svg2MatchesSnippet,
    png256File: path.relative(ROOT, png256.path),
    png256Suggested: png256.suggested,
    png256SizeBytes: png256.size,
    png256Signature: info.sig,
    png256Dimensions: `${info.width}x${info.height}`,
    png256Over1KB: pngOver1KB
  });
} catch (e) {
  record('e', 'W6 unduh SVG (event download, isi = pratinjau) dan PNG 256 sukses (>1KB, 256x256)', false, { error: String(e) });
}

// ---------------------------------------------------------------- (f) halaman statis
try {
  const pages = ['/harga', '/lisensi', '/pasang', '/changelog'];
  const rows = [];
  let allOk = true;
  for (const p of pages) {
    const r = await page.goto(`${BASE}${p}.html`, { waitUntil: 'load' });
    const status = r ? r.status() : 0;
    const h1 = (await page.locator('h1').first().innerText().catch(() => '')).trim();
    const title = await page.title();
    const has404 = /404|not found/i.test(h1) || /404/i.test(title);
    const ok = status === 200 && !!h1 && !has404;
    if (!ok) allOk = false;
    rows.push({ path: `${p}.html`, status, h1, title, ok });
  }
  const clean = [];
  for (const p of pages) {
    const r = await page.goto(`${BASE}${p}`, { waitUntil: 'load' });
    const status = r ? r.status() : 0;
    const h1 = (await page.locator('h1').first().innerText().catch(() => '')).trim();
    clean.push({ path: p, status, h1, ok: status === 200 && !!h1 });
  }
  await gotoReady(`${BASE}/`);
  const navClicks = [];
  for (const p of pages) {
    await page.locator(`nav a[href="${p}"]`).click();
    await page.waitForURL(`**${p}`);
    await page.waitForSelector('h1');
    navClicks.push({ path: p, url: page.url(), h1: (await page.locator('h1').first().innerText()).trim() });
  }
  const navOk = navClicks.every((n) => n.h1 && !/404/i.test(n.h1));
  const pass = allOk && clean.every((c) => c.ok) && navOk;
  record('f', 'halaman harga/lisensi/pasang/changelog tidak 404 (langsung .html, clean URL, klik nav)', pass, {
    htmlUrls: rows.map((r) => `${r.path} -> ${r.status} h1="${r.h1}"`),
    cleanUrls: clean.map((c) => `${c.path} -> ${c.status} h1="${c.h1}"`),
    navClicks: navClicks.map((n) => `${n.path} -> url=${n.url} h1="${n.h1}"`)
  });
} catch (e) {
  record('f', 'halaman harga/lisensi/pasang/changelog tidak 404 (langsung .html, clean URL, klik nav)', false, { error: String(e) });
}

// ---------------------------------------------------------------- (w5) W5 pengaturan + pratinjau = ekspor
try {
  await gotoReady(`${BASE}/ikon/home`);
  await page.waitForSelector('.stage-art svg');
  const previewHtml = async () => (await page.locator('.stage-art').innerHTML()).replace(/\s+/g, ' ');
  const before = await previewHtml();

  await setInput('input[aria-label="Warna utama"]', '#ff0000');
  await page.waitForTimeout(150);
  const afterColor = await previewHtml();

  await page.getByRole('button', { name: '90°', exact: true }).click();
  await page.waitForTimeout(150);
  const afterRotate = await previewHtml();

  await page.locator('[aria-label="Balik ikon"] button', { hasText: 'Balik H' }).click();
  await page.waitForTimeout(150);
  const afterFlip = await previewHtml();

  await setInput('input[aria-label="Ukuran ikon"]', '128');
  await page.waitForTimeout(150);
  const afterSize = await previewHtml();

  await page.locator('label.check', { hasText: 'Garis tidak ikut membesar' }).locator('input[type="checkbox"]').check();
  await page.waitForTimeout(150);
  const afterStroke = await previewHtml();

  await setInput('input[aria-label="Warna latar"]', '#102030');
  await page.waitForTimeout(150);
  const afterBg = await previewHtml();

  const checks = {
    colorApplied: afterColor.includes('#ff0000'),
    rotateApplied: afterRotate.includes('rotate(90 12 12)'),
    flipApplied: /scale\(-1/.test(afterFlip) && afterFlip !== afterRotate,
    sizeApplied: afterSize.includes('width="128"') && afterSize.includes('height="128"'),
    fixedStrokeChangedPreview: afterStroke !== afterSize,
    backgroundApplied: afterBg.includes('#102030')
  };

  // Ekspor SVG setelah semua pengaturan harus sama dengan snippet/pratinjau
  const snippetAfter = await (async () => {
    await page.locator('#tab-svg').click();
    await page.waitForFunction(() => document.querySelector('#snippet-code')?.getAttribute('data-format') === 'svg', null, { timeout: 3000 }).catch(() => {});
    return (await page.locator('#snippet-code code').innerText()).trim();
  })();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('button', { hasText: 'Unduh SVG' }).first().click()]);
  const outSvgPath = path.join(DL_DIR, 'home-settings-export.svg');
  await dl.saveAs(outSvgPath);
  const outSvg = fs.readFileSync(outSvgPath, 'utf8').trim();
  const exportMatchesSnippet = outSvg === snippetAfter;
  const exportHasSettings = outSvg.includes('#ff0000') && outSvg.includes('#102030') && outSvg.includes('rotate(90 12 12)') && outSvg.includes('width="128"');
  const previewRendered = await page.locator('.stage-art svg').first().isVisible();

  // PNG 256 setelah pengaturan
  const [dlp] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('button', { hasText: 'PNG 256' }).first().click()]);
  const outPngPath = path.join(DL_DIR, 'home-settings-export-256.png');
  await dlp.saveAs(outPngPath);
  const pngBuf = fs.readFileSync(outPngPath);
  const pngMeta = pngInfo(pngBuf);

  const pass = Object.values(checks).every(Boolean) && exportMatchesSnippet && exportHasSettings && previewRendered && pngMeta.sig && pngMeta.width === 256 && pngMeta.height === 256;
  record('w5', 'W5 pengaturan (warna, putar, balik, ukuran, tebal tetap, latar) -> pratinjau berubah dan ekspor sama', pass, {
    checks,
    previewRendered,
    exportEqualsSnippet: exportMatchesSnippet,
    exportHasSettings,
    exportSvgSizeBytes: outSvg.length,
    png256DimensionsAfterSettings: `${pngMeta.width}x${pngMeta.height}`,
    png256SizeBytes: pngBuf.length
  });
} catch (e) {
  record('w5', 'W5 pengaturan (warna, putar, balik, ukuran, tebal tetap, latar) -> pratinjau berubah dan ekspor sama', false, { error: String(e) });
}

// ---------------------------------------------------------------- (w7) W7 zip banyak ikon
try {
  await gotoReady(`${BASE}/`);
  await page.waitForSelector('.grid .cell');
  const checked = await actWithRetry(
    async () => {
      const a = page.locator('input[aria-label="Pilih home untuk zip"]');
      const b = page.locator('input[aria-label="Pilih menu untuk zip"]');
      if (!(await a.isChecked())) await a.check();
      if (!(await b.isChecked())) await b.check();
    },
    () => /2 ikon dipilih/.test(document.body.innerText)
  );
  const barText = (await page.locator('.selection-bar').innerText()).replace(/\s+/g, ' ').trim();
  const zipBtnText = (await page.locator('.selection-bar button.primary').innerText()).trim();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('.selection-bar button.primary').click()]);
  const zipPath = path.join(DL_DIR, 'pilihan-2.zip');
  await dl.saveAs(zipPath);
  const buf = fs.readFileSync(zipPath);
  const entries = zipEntries(buf).map((e) => ({ name: e.name, size: e.size, isSvg: e.data.toString('utf8').trim().startsWith('<svg') }));
  const names = entries.map((e) => e.name.split('/').pop()).sort();
  const pass =
    checked &&
    /2 ikon dipilih/.test(barText) &&
    /Unduh ZIP \(2 SVG\)/.test(zipBtnText) &&
    buf.length > 500 &&
    entries.length === 2 &&
    names.join(',') === 'home.svg,menu.svg' &&
    entries.every((e) => e.isSvg);
  record('w7', 'W7 pilih 2 ikon -> Unduh ZIP berisi 2 SVG sesuai pilihan', pass, {
    selectedBar: barText,
    zipButton: zipBtnText,
    suggestedFilename: dl.suggestedFilename(),
    zipSizeBytes: buf.length,
    entries: entries.map((e) => `${e.name} (${e.size} B, svg=${e.isSvg})`).join(', '),
    zipFile: path.relative(ROOT, zipPath)
  });
} catch (e) {
  record('w7', 'W7 pilih 2 ikon -> Unduh ZIP berisi 2 SVG sesuai pilihan', false, { error: String(e) });
}

await browser.close();

const summary = {
  task: 'T037',
  baseUrl: BASE,
  browser: browserPath,
  ranAt: new Date().toISOString(),
  pageErrors,
  total: results.length,
  passed: results.filter((r) => r.pass).length,
  failed: results.filter((r) => !r.pass).length,
  results
};
fs.writeFileSync(path.join(OUT_DIR, 'e2e-results.json'), JSON.stringify(summary, null, 2));
console.log(`\nRINGKASAN e2e: ${summary.passed}/${summary.total} PASS, ${summary.failed} FAIL`);
console.log(`Hasil JSON: ${path.join(OUT_DIR, 'e2e-results.json')}`);
process.exit(summary.failed ? 1 : 0);
